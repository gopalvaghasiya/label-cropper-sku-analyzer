// Isolated content script running on sellercentral.amazon.in
// 1. Relays passively captured PDFs from pdf-interceptor.js to background worker in safe chunks.
// 2. Runs the 1-Click Amazon India Easy Ship workflow with a LIVE step-by-step progress checklist:
//    ① Open https://sellercentral.amazon.in/orders-v3/mfn/shipped/easyship/handover-ready?page=1
//    ② Select "Ship today" radio filter
//    ③ Select All orders checkbox
//    ④ Click "Print shipping label(s)"
//    ⑤ Wait on schedulePickup (30s auto-refresh, Batch ID locked)
//    ⑥ Download Shipping Labels → GitHub Cropper (SKU report + 4x6 crop + Print Preview)

(() => {
    if (window.__amzEasyShipSellerWidgetInstalled) return;
    window.__amzEasyShipSellerWidgetInstalled = true;

    const CHUNK_RAW_BYTES = 768 * 1024;
    const WIDGET_ID = 'amz-easyship-helper-widget';
    const MINIMIZED_KEY = 'amzEasyShipWidgetMinimized';
    const FLOW_TIMEOUT_MS = 10 * 60 * 1000; // 10 min safety cap
    const POLL_INTERVAL_SEC = 30; // 30s gentle refresh on schedulePickup
    const MAX_POLLS = 20; // 20 x 30s = 10 min
    const EASY_SHIP_HANDOVER_URL = 'https://sellercentral.amazon.in/orders-v3/mfn/shipped/easyship/handover-ready?page=1';

    const STEP_DEFS = [
        { id: 'open', label: '1. Open handover-ready orders' },
        { id: 'filter', label: '2. Select "Ship today" filter' },
        { id: 'selectAll', label: '3. Select all orders checkbox' },
        { id: 'printBtn', label: '4. Click "Print shipping label(s)"' },
        { id: 'waitBatch', label: '5. Wait on schedulePickup (30s)' },
        { id: 'cropPrint', label: '6. Download → Crop → Print' }
    ];

    let lastPdfMeta = null;
    let pollTimer = null;
    let countdownTimer = null;
    let stepRunning = false;

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const log = (...args) => console.log('[AMZ EasyShip]', ...args);

    function isHandoverReadyPage() {
        return /\/orders-v3\/mfn\/shipped\/easyship\/handover-ready/i.test(window.location.pathname);
    }

    function isOrdersPage() {
        return /\/orders-v3/i.test(window.location.pathname);
    }

    function isSchedulePickupPage() {
        return /\/order-reports-and-feeds\/feeds\/schedulePickup/i.test(window.location.pathname);
    }

    function isPdfBytes(bytes) {
        return (
            bytes &&
            bytes.byteLength >= 5 &&
            bytes[0] === 0x25 &&
            bytes[1] === 0x50 &&
            bytes[2] === 0x44 &&
            bytes[3] === 0x46 &&
            bytes[4] === 0x2d
        );
    }

    function uint8ToBase64(uint8) {
        let binary = '';
        const sliceSize = 0x8000;
        for (let i = 0; i < uint8.length; i += sliceSize) {
            const sub = uint8.subarray(i, i + sliceSize);
            binary += String.fromCharCode.apply(null, sub);
        }
        return btoa(binary);
    }

    function formatBytes(bytes) {
        if (!bytes) return '0 KB';
        if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    }

    function normalizeText(str) {
        return (str || '').replace(/\s+/g, ' ').trim();
    }

    function getElementText(el) {
        if (!el) return '';
        const direct = el.innerText || el.textContent || '';
        const label = el.getAttribute ? (el.getAttribute('label') || el.getAttribute('aria-label') || '') : '';
        const val = el.value && typeof el.value === 'string' && el.tagName === 'INPUT' ? el.value : '';
        return normalizeText(direct || label || val);
    }

    function isVisible(el) {
        if (!el || !el.getBoundingClientRect) return false;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
    }

    function querySelectorAllDeep(selector, root = document) {
        const results = [];
        const stack = [root];
        while (stack.length > 0) {
            const node = stack.pop();
            if (!node) continue;
            if (node.querySelectorAll) {
                try {
                    const matched = node.querySelectorAll(selector);
                    for (const el of matched) results.push(el);
                } catch (_) {}
                const all = node.querySelectorAll('*');
                for (const el of all) {
                    if (el.shadowRoot) stack.push(el.shadowRoot);
                }
            }
        }
        return results;
    }

    function highlightElement(el, ms = 1600) {
        if (!el) return;
        try {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('amz-sc-highlight-pulse');
            setTimeout(() => el.classList.remove('amz-sc-highlight-pulse'), ms);
        } catch (_) {}
    }

    function smartClick(el) {
        if (!el) return;
        try {
            el.scrollIntoView({ behavior: 'instant', block: 'center' });
        } catch (_) {}
        try {
            el.focus && el.focus();
            ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach((evtName) => {
                el.dispatchEvent(new MouseEvent(evtName, { bubbles: true, cancelable: true, view: window }));
            });
            el.click();
        } catch (_) {
            try { el.click(); } catch (__) {}
        }
    }

    async function waitFor(fn, timeoutMs = 15000, intervalMs = 300) {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
            try {
                const val = fn();
                if (val) return val;
            } catch (_) {}
            await sleep(intervalMs);
        }
        return null;
    }

    function uploadPdfToBackground(arrayBuffer, filename, source) {
        return new Promise((resolve) => {
            try {
                const bytes = new Uint8Array(arrayBuffer);
                const port = chrome.runtime.connect({ name: 'amz-pdf-upload' });
                let settled = false;

                port.onMessage.addListener((msg) => {
                    if (msg.type === 'UPLOAD_ACK' && !settled) {
                        settled = true;
                        port.disconnect();
                        resolve(msg);
                    }
                });

                port.onDisconnect.addListener(() => {
                    if (!settled) {
                        settled = true;
                        resolve({ ok: false, error: 'Connection closed' });
                    }
                });

                port.postMessage({
                    type: 'UPLOAD_START',
                    filename,
                    size: bytes.byteLength,
                    source
                });

                for (let offset = 0; offset < bytes.byteLength; offset += CHUNK_RAW_BYTES) {
                    const chunk = bytes.subarray(offset, Math.min(bytes.byteLength, offset + CHUNK_RAW_BYTES));
                    port.postMessage({
                        type: 'UPLOAD_CHUNK',
                        data: uint8ToBase64(chunk)
                    });
                }

                port.postMessage({ type: 'UPLOAD_END' });
            } catch (err) {
                resolve({ ok: false, error: err.message });
            }
        });
    }

    // -------------------------------------------------------------------------
    // Auto-flow state + Live Checklist Helpers
    // -------------------------------------------------------------------------
    function defaultSteps() {
        return {
            open: 'pending',
            filter: 'pending',
            selectAll: 'pending',
            printBtn: 'pending',
            waitBatch: 'pending',
            cropPrint: 'pending'
        };
    }

    async function getAutoFlow() {
        const res = await chrome.storage.local.get('autoFlow');
        const flow = res.autoFlow || null;
        if (flow && flow.active && Date.now() - (flow.startedAt || 0) > FLOW_TIMEOUT_MS) {
            await clearAutoFlow();
            return null;
        }
        return flow;
    }

    async function setAutoFlow(flow) {
        if (!flow.steps) flow.steps = defaultSteps();
        await chrome.storage.local.set({ autoFlow: flow });
        syncFlowUI(flow);
    }

    async function updateStep(flow, stepId, stepState, message, uiState = 'busy') {
        flow.steps = { ...(flow.steps || defaultSteps()), [stepId]: stepState };
        flow.statusMessage = message;
        log(`[Step ${stepId}=${stepState}]`, message);
        await setAutoFlow(flow);
        setWidgetStatus(message, uiState);
    }

    async function failFlow(flow, stepId, reason) {
        stopTimers();
        stepRunning = false;
        const steps = { ...(flow && flow.steps ? flow.steps : defaultSteps()), [stepId]: 'error' };
        log(`[FAILED ${stepId}]`, reason);
        await chrome.storage.local.remove('autoFlow');
        renderStepChecklist(steps);
        expandWidget();
        setWidgetStatus(`❌ ${reason}`, 'error');
        const stopBtn = document.querySelector(`#${WIDGET_ID} #amzStopFlowBtn`);
        if (stopBtn) stopBtn.style.display = 'none';
    }

    async function clearAutoFlow() {
        stopTimers();
        stepRunning = false;
        await chrome.storage.local.remove('autoFlow');
        syncFlowUI(null);
    }

    function stopTimers() {
        if (pollTimer) {
            clearTimeout(pollTimer);
            pollTimer = null;
        }
        if (countdownTimer) {
            clearInterval(countdownTimer);
            countdownTimer = null;
        }
    }

    function expandWidget() {
        const widget = document.getElementById(WIDGET_ID);
        if (!widget) return;
        widget.classList.remove('minimized');
        const toggleBtn = widget.querySelector('#amzWidgetToggle');
        if (toggleBtn) toggleBtn.textContent = '–';
        sessionStorage.setItem(MINIMIZED_KEY, '0');
    }

    function renderStepChecklist(stepsMap) {
        const listEl = document.querySelector(`#${WIDGET_ID} #amzStepList`);
        if (!listEl) return;
        const map = stepsMap || defaultSteps();
        const iconFor = (st) => {
            if (st === 'done') return '✅';
            if (st === 'active') return '🔄';
            if (st === 'error') return '❌';
            return '○';
        };
        listEl.innerHTML = STEP_DEFS.map((s) => {
            const st = map[s.id] || 'pending';
            return `<div class="amz-step-item st-${st}"><span>${iconFor(st)}</span><span>${s.label}</span></div>`;
        }).join('');
    }

    function syncFlowUI(flow) {
        const widget = document.getElementById(WIDGET_ID);
        if (!widget) return;
        const startBtn = widget.querySelector('#amzOneClickBtn');
        const stopBtn = widget.querySelector('#amzStopFlowBtn');
        if (startBtn) startBtn.disabled = false;

        if (flow && flow.active) {
            if (stopBtn) stopBtn.style.display = 'flex';
            renderStepChecklist(flow.steps);
            if (flow.statusMessage) setWidgetStatus(flow.statusMessage, 'busy');
            expandWidget();
        } else {
            if (stopBtn) stopBtn.style.display = 'none';
            if (flow && flow.steps) renderStepChecklist(flow.steps);
        }
    }

    // -------------------------------------------------------------------------
    // SCREEN 1 FINDERS (handover-ready?page=1 — Shadow-DOM & React Safe)
    // -------------------------------------------------------------------------
    function isShipTodayChipActive() {
        const nodes = querySelectorAllDeep('span, div, button, a');
        for (const el of nodes) {
            if (el.closest && el.closest(`#${WIDGET_ID}`)) continue;
            if (!isVisible(el)) continue;
            const txt = getElementText(el);
            if (/^ship\s+today(\s*[×xX])?$/i.test(txt)) {
                const parentCls = (el.className || '') + ' ' + ((el.parentElement && el.parentElement.className) || '');
                if (/chip|tag|pill|filter|selected|active/i.test(parentCls)) {
                    return true;
                }
            }
        }
        return false;
    }

    function findShipTodayRadio() {
        // Strategy 1: Native <input type="radio"> whose label or wrapper reads "Ship today"
        const radios = querySelectorAllDeep('input[type="radio"]');
        for (const r of radios) {
            if (r.closest && r.closest(`#${WIDGET_ID}`)) continue;
            const label = r.id ? document.querySelector(`label[for="${CSS.escape(r.id)}"]`) : null;
            const parent = (r.closest && r.closest('label')) || r.parentElement;
            const grand = parent && parent.parentElement;
            const text = normalizeText(
                (label && label.textContent) ||
                (parent && parent.textContent) ||
                (grand && grand.textContent && grand.textContent.length < 40 ? grand.textContent : '')
            );
            if (/ship\s+today/i.test(text) && text.length < 40) {
                return { input: r, clickTarget: label || parent || r };
            }
        }

        // Strategy 2: kat-radio-button
        const katRadios = querySelectorAllDeep('kat-radio-button, [role="radio"]');
        for (const kr of katRadios) {
            if (kr.closest && kr.closest(`#${WIDGET_ID}`)) continue;
            const txt = getElementText(kr);
            if (/ship\s+today/i.test(txt) && txt.length < 40) {
                const checked = kr.checked || kr.hasAttribute('checked') || kr.getAttribute('aria-checked') === 'true';
                return { input: { checked, click: () => smartClick(kr) }, clickTarget: kr };
            }
        }

        // Strategy 3: Any visible label/span literally reading "Ship today" inside left sidebar
        const labels = querySelectorAllDeep('label, span');
        for (const l of labels) {
            if (l.closest && l.closest(`#${WIDGET_ID}`)) continue;
            if (!isVisible(l)) continue;
            const txt = getElementText(l);
            if (/^ship\s+today$/i.test(txt)) {
                const parent = l.parentElement;
                const radio =
                    l.querySelector('input[type="radio"]') ||
                    (parent && parent.querySelector('input[type="radio"]'));
                return { input: radio || null, clickTarget: radio ? (l.tagName === 'LABEL' ? l : radio) : l };
            }
        }

        return null;
    }

    function getOrderCountOnPage() {
        const bodyText = document.body ? document.body.innerText : '';
        const m = bodyText.match(/\b(\d+)\s+orders?\b/i);
        return m ? parseInt(m[1], 10) : null;
    }

    function findSelectAllCheckbox() {
        // Strategy 1: Header checkbox inside table thead (next to "Order date")
        const theadChecks = querySelectorAllDeep('table thead input[type="checkbox"], table thead kat-checkbox');
        for (const cb of theadChecks) {
            if (cb.closest && cb.closest(`#${WIDGET_ID}`)) continue;
            return cb;
        }

        // Strategy 2: Checkbox inside row containing "Order date" header
        const headers = querySelectorAllDeep('th, [role="columnheader"]');
        for (const h of headers) {
            const txt = getElementText(h);
            if (/order\s*date/i.test(txt)) {
                const row = h.closest('tr, [role="row"]') || h.parentElement;
                const cb = row && querySelectorAllDeep('input[type="checkbox"], kat-checkbox', row)[0];
                if (cb && !(cb.closest && cb.closest(`#${WIDGET_ID}`))) return cb;
            }
        }

        // Strategy 3: First visible checkbox in page header row above order rows
        const orderRowCb = querySelectorAllDeep('table tbody input[type="checkbox"]')[0];
        if (orderRowCb) {
            const table = orderRowCb.closest('table');
            if (table) {
                const allCbs = querySelectorAllDeep('input[type="checkbox"]', table);
                if (allCbs.length > 1) return allCbs[0];
            }
        }
        return null;
    }

    function countCheckedOrderRows() {
        const tbodyChecked = querySelectorAllDeep('table tbody input[type="checkbox"]:checked').length;
        if (tbodyChecked > 0) return tbodyChecked;
        const bodyText = document.body ? document.body.innerText : '';
        const m = bodyText.match(/action\s+on\s+(\d+)\s+selected/i);
        return m ? parseInt(m[1], 10) : 0;
    }

    function findBulkPrintShippingLabelButton() {
        const candidates = querySelectorAllDeep('button, a, input[type="button"], input[type="submit"], kat-button, [role="button"]');
        for (const el of candidates) {
            if (el.closest && el.closest(`#${WIDGET_ID}`)) continue;
            if (!isVisible(el)) continue;
            const txt = getElementText(el);
            // Match bulk "Print shipping label(s)" button (NOT "Print packing slip")
            if (/print\s+shipping\s+label/i.test(txt) && txt.length < 50) {
                const disabled = el.disabled || el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('disabled');
                if (!disabled) return { el, labelText: txt };
            }
        }
        return null;
    }

    function getCurrentPageSize(orderCount) {
        const selects = querySelectorAllDeep('select');
        for (const sel of selects) {
            if (sel.closest && sel.closest(`#${WIDGET_ID}`)) continue;
            const optsText = Array.from(sel.options || []).map((o) => o.text || o.value).join(' ');
            if (/results?\s+per\s+page/i.test(optsText) || (/\b15\b/.test(optsText) && /\b50\b|\b100\b/.test(optsText))) {
                const curVal = sel.value || '';
                const numMatch = curVal.match(/\d+/) || (sel.options[sel.selectedIndex] && sel.options[sel.selectedIndex].text.match(/\d+/));
                return { type: 'select', el: sel, current: numMatch ? parseInt(numMatch[0], 10) : 15 };
            }
        }
        const buttons = querySelectorAllDeep('button, [role="button"], kat-dropdown, span');
        for (const el of buttons) {
            if (el.closest && el.closest(`#${WIDGET_ID}`)) continue;
            if (!isVisible(el)) continue;
            const txt = getElementText(el);
            const m = txt.match(/results?\s+per\s+page\s+(\d+)/i);
            if (m && txt.length < 40) {
                return { type: 'custom', el, current: parseInt(m[1], 10) };
            }
        }
        return null;
    }

    async function ensureMaxResultsPerPage(orderCount, flow) {
        if (!orderCount || orderCount <= 15 || flow.pageSizeAdjusted) return false;
        const dd = getCurrentPageSize(orderCount);
        if (!dd || dd.current >= orderCount || dd.current >= 100) return false;

        log(`Order count ${orderCount} > page size ${dd.current} — expanding results per page...`);
        await updateStep(flow, 'filter', 'active', `2/6: Found ${orderCount} orders — switching to max per page...`);

        if (dd.type === 'select') {
            const options = Array.from(dd.el.options || []).map((o) => {
                const num = (o.value + ' ' + o.text).match(/\b(100|50|30|25|15)\b/);
                return { option: o, size: num ? parseInt(num[1], 10) : 0 };
            }).filter((x) => x.size > dd.current);
            if (options.length === 0) return false;
            options.sort((a, b) => b.size - a.size);
            const best = options[0];

            flow.pageSizeAdjusted = true;
            flow.maxPageSize = best.size;
            await setAutoFlow(flow);

            highlightElement(dd.el, 1000);
            const nativeSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
            if (nativeSetter && nativeSetter.set) {
                nativeSetter.set.call(dd.el, best.option.value);
            } else {
                dd.el.value = best.option.value;
            }
            dd.el.dispatchEvent(new Event('input', { bubbles: true }));
            dd.el.dispatchEvent(new Event('change', { bubbles: true }));

            await sleep(2800);
            await waitFor(() => !isPageStillLoadingSpinner(), 12000, 300);
            log(`Switched results per page to ${best.size}`);
            return true;
        }

        // Custom dropdown button ("results per page 15")
        flow.pageSizeAdjusted = true;
        await setAutoFlow(flow);
        highlightElement(dd.el, 900);
        smartClick(dd.el);
        await sleep(500);

        const menuOptions = querySelectorAllDeep('[role="option"], [role="menuitem"], li, a, button, kat-option');
        let bestOpt = null;
        for (const opt of menuOptions) {
            if (opt.closest && opt.closest(`#${WIDGET_ID}`)) continue;
            if (!isVisible(opt)) continue;
            const txt = getElementText(opt);
            const m = txt.match(/^(?:results?\s+per\s+page\s+)?(100|50|30|25)$/i);
            if (!m) continue;
            const size = parseInt(m[1], 10);
            if (size > dd.current && (!bestOpt || size > bestOpt.size)) {
                bestOpt = { el: opt, size };
            }
        }
        if (bestOpt) {
            flow.maxPageSize = bestOpt.size;
            await setAutoFlow(flow);
            smartClick(bestOpt.el);
            await sleep(2800);
            await waitFor(() => !isPageStillLoadingSpinner(), 12000, 300);
            log(`Switched custom results per page to ${bestOpt.size}`);
            return true;
        }
        return false;
    }

    const ORDER_ID_REGEX = /\b(\d{3}-\d{7}-\d{7})\b/;

    function getOrderRowsWithCheckboxes() {
        const rows = querySelectorAllDeep('table tbody tr');
        const found = [];
        for (const row of rows) {
            if (row.closest && row.closest(`#${WIDGET_ID}`)) continue;
            const text = getElementText(row);
            const idMatch = text.match(ORDER_ID_REGEX);
            if (!idMatch) continue;
            const checkbox = querySelectorAllDeep('input[type="checkbox"], kat-checkbox', row)[0];
            if (!checkbox) continue;
            found.push({ row, orderId: idMatch[1], checkbox });
        }
        return found;
    }

    function markRowPrintedBadge(row, orderId, isPrinted) {
        try {
            const existing = row.querySelector('.amz-printed-badge');
            if (!isPrinted) {
                if (existing) existing.remove();
                return;
            }
            if (existing) return;
            const badge = document.createElement('span');
            badge.className = 'amz-printed-badge';
            badge.textContent = '✅ Printed';
            badge.title = `Order ${orderId} already printed earlier`;
            badge.style.cssText = 'display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;background:rgba(22,163,74,0.16);border:1px solid rgba(22,163,74,0.45);color:#15803d;font-size:10px;font-weight:700;vertical-align:middle;';
            const link = Array.from(row.querySelectorAll('a')).find((a) => ORDER_ID_REGEX.test(a.textContent || ''));
            if (link && link.parentElement) {
                link.parentElement.appendChild(badge);
            }
        } catch (_) {}
    }

    async function getOnlyNewOrdersSetting() {
        try {
            const res = await chrome.storage.sync.get({ onlyNewOrders: true });
            return Boolean(res.onlyNewOrders);
        } catch (_) {
            return true;
        }
    }

    async function getPrintedOrdersMap() {
        try {
            const res = await chrome.storage.local.get('printedOrders');
            return res.printedOrders || {};
        } catch (_) {
            return {};
        }
    }

    function isCheckboxChecked(cb) {
        if (!cb) return false;
        return Boolean(cb.checked || cb.hasAttribute && cb.hasAttribute('checked') && cb.tagName === 'KAT-CHECKBOX' || cb.getAttribute && cb.getAttribute('aria-checked') === 'true');
    }

    function isPageStillLoadingSpinner() {
        const text = (document.body && document.body.innerText) || '';
        return /loading orders/i.test(text);
    }

    async function runStep1OrdersPage(flow) {
        if (stepRunning) return;
        stepRunning = true;

        try {
            if (!isHandoverReadyPage()) {
                await updateStep(flow, 'open', 'active', '1/6: Opening Easy Ship handover-ready page...');
                window.location.href = EASY_SHIP_HANDOVER_URL;
                return;
            }

            flow.steps = { ...(flow.steps || defaultSteps()), open: 'done', filter: 'active' };
            await updateStep(flow, 'filter', 'active', '2/6: Waiting for "Ship today" filter on page...');

            // Wait up to 20s for React SPA on handover-ready?page=1 to finish rendering
            const shipToday = await waitFor(() => {
                if (isPageStillLoadingSpinner()) return null;
                return findShipTodayRadio();
            }, 20000, 400);

            if (!shipToday) {
                await failFlow(flow, 'filter', 'Could not find "Ship today" radio after 20s. Check if page finished loading / logged in.');
                return;
            }

            const alreadySelected = (shipToday.input && shipToday.input.checked) || isShipTodayChipActive();
            if (!alreadySelected) {
                await updateStep(flow, 'filter', 'active', '2/6: Clicking "Ship today" filter...');
                highlightElement(shipToday.clickTarget, 1200);
                smartClick(shipToday.clickTarget);
                if (shipToday.input && !shipToday.input.checked) {
                    await sleep(250);
                    smartClick(shipToday.input);
                }
                // Wait for Amazon table to filter & update
                await sleep(3000);
                await waitFor(() => !isPageStillLoadingSpinner(), 10000, 300);
            } else {
                await updateStep(flow, 'filter', 'done', '2/6: "Ship today" already selected.');
                await sleep(500);
            }

            flow.steps.filter = 'done';

            const orderCount = getOrderCountOnPage();
            log('Detected order count:', orderCount);
            if (orderCount === 0) {
                await clearAutoFlow();
                renderStepChecklist({ ...flow.steps, filter: 'done' });
                setWidgetStatus('ℹ️ 0 orders found for "Ship today". Nothing to print.', 'ready');
                return;
            }

            // If >15 orders, automatically bump "results per page" to highest option (e.g. 100 / 50 / 25)!
            if (orderCount > 15 && !flow.pageSizeAdjusted) {
                await ensureMaxResultsPerPage(orderCount, flow);
            }

            // Step 3: Select ONLY New Orders (if enabled) OR Select All
            const onlyNewOrders = await getOnlyNewOrdersSetting();
            let selectedOrderIds = [];

            if (onlyNewOrders) {
                await updateStep(flow, 'selectAll', 'active', '3/6: Checking Order IDs for new vs already-printed...');
                const orderRows = await waitFor(() => {
                    const r = getOrderRowsWithCheckboxes();
                    return r.length > 0 ? r : null;
                }, 12000, 350);

                if (!orderRows || orderRows.length === 0) {
                    await failFlow(flow, 'selectAll', 'Could not detect order rows on handover-ready table.');
                    return;
                }

                const printedMap = await getPrintedOrdersMap();
                let skippedCount = 0;

                for (const item of orderRows) {
                    const alreadyPrinted = Boolean(printedMap[item.orderId]);
                    markRowPrintedBadge(item.row, item.orderId, alreadyPrinted);

                    if (alreadyPrinted) {
                        skippedCount += 1;
                        if (isCheckboxChecked(item.checkbox)) {
                            smartClick(item.checkbox);
                            await sleep(120);
                        }
                    } else {
                        selectedOrderIds.push(item.orderId);
                        if (!isCheckboxChecked(item.checkbox)) {
                            smartClick(item.checkbox);
                            await sleep(150);
                        }
                    }
                }

                await sleep(500);
                // Retry once for any new order checkbox that React ignored
                for (const item of orderRows) {
                    if (selectedOrderIds.includes(item.orderId) && !isCheckboxChecked(item.checkbox)) {
                        const parentLabel = item.checkbox.closest && item.checkbox.closest('label');
                        smartClick(parentLabel || item.checkbox);
                        await sleep(150);
                    }
                }

                if (selectedOrderIds.length === 0) {
                    await clearAutoFlow();
                    renderStepChecklist({ ...flow.steps, filter: 'done', selectAll: 'done' });
                    setWidgetStatus(`✅ All ${skippedCount} order(s) already printed! No new orders.`, 'ready');
                    return;
                }

                flow.steps.selectAll = 'done';
                flow.orderCount = selectedOrderIds.length;
                log(`Selected ${selectedOrderIds.length} new order(s), skipped ${skippedCount} printed.`);
                await updateStep(
                    flow,
                    'selectAll',
                    'done',
                    `3/6: Selected ${selectedOrderIds.length} new order(s) (skipped ${skippedCount} already printed)`
                );
            } else {
                const maxShown = flow.maxPageSize || 15;
                const countNote = orderCount && orderCount > 100
                    ? `${orderCount} total (first ${Math.min(100, maxShown)} on page 1)`
                    : `${orderCount || '?'} orders`;
                await updateStep(flow, 'selectAll', 'active', `3/6: Finding Select-All checkbox (${countNote})...`);
                const selectAll = await waitFor(() => findSelectAllCheckbox(), 12000, 350);
                if (!selectAll) {
                    await failFlow(flow, 'selectAll', 'Select-All checkbox not found on orders table.');
                    return;
                }

                if (!selectAll.checked && countCheckedOrderRows() === 0) {
                    highlightElement(selectAll, 1200);
                    smartClick(selectAll);
                    await sleep(1000);

                    // Retry once if React ignored the first synthetic click
                    if (countCheckedOrderRows() === 0) {
                        log('Retrying Select-All click...');
                        const parentLabel = selectAll.closest && selectAll.closest('label');
                        smartClick(parentLabel || selectAll);
                        await sleep(1000);
                    }
                }

                selectedOrderIds = getOrderRowsWithCheckboxes()
                    .filter((item) => isCheckboxChecked(item.checkbox))
                    .map((item) => item.orderId);

                const selectedCount = countCheckedOrderRows();
                if (selectedCount === 0 && !findBulkPrintShippingLabelButton()) {
                    await failFlow(flow, 'selectAll', 'Clicked Select-All but no orders got selected. Please tick once manually.');
                    return;
                }
                flow.steps.selectAll = 'done';
                flow.orderCount = selectedCount || orderCount || 0;
            }

            // Save pending Order IDs so background worker ONLY marks them printed after PDF download succeeds!
            await chrome.storage.local.set({ pendingOrderIds: selectedOrderIds });

            // Step 4: Click "Print shipping label(s)"
            await updateStep(flow, 'printBtn', 'active', `4/6: Finding "Print shipping label(s)" (${flow.orderCount} selected)...`);
            const printBtnMatch = await waitFor(() => findBulkPrintShippingLabelButton(), 12000, 300);
            if (!printBtnMatch) {
                await failFlow(flow, 'printBtn', '"Print shipping label(s)" button not found or disabled.');
                return;
            }

            // Save state BEFORE clicking because Amazon redirects/opens schedulePickup!
            flow.steps.printBtn = 'done';
            flow.steps.waitBatch = 'active';
            flow.stage = 'STEP2_WAIT_AND_DOWNLOAD';
            flow.submittedAt = Date.now();
            flow.targetBatchId = null;
            flow.pollCount = 0;
            flow.statusMessage = '5/6: Submitted! Waiting for schedulePickup page...';
            await setAutoFlow(flow);

            highlightElement(printBtnMatch.el, 1500);
            await sleep(400);
            smartClick(printBtnMatch.el);
            log('Clicked Print shipping label(s):', printBtnMatch.labelText);

            // In case schedulePickup opens in a new tab instead of redirecting this tab
            setTimeout(async () => {
                const current = await getAutoFlow();
                if (current && current.active && current.stage === 'STEP2_WAIT_AND_DOWNLOAD' && isOrdersPage()) {
                    setWidgetStatus('5/6: Submitted! Watching Schedule Pickup tab...', 'busy');
                }
            }, 4000);
        } catch (err) {
            await failFlow(flow, 'filter', `Unexpected error: ${err.message}`);
        } finally {
            stepRunning = false;
        }
    }

    // -------------------------------------------------------------------------
    // SCREEN 2 FINDERS (/order-reports-and-feeds/feeds/schedulePickup)
    // -------------------------------------------------------------------------
    function findDownloadLinkInContainer(container) {
        if (!container) return null;
        const els = querySelectorAllDeep('a, button, kat-link, kat-button, [role="link"], [role="button"]', container);
        for (const el of els) {
            if (el.closest && el.closest(`#${WIDGET_ID}`)) continue;
            const txt = getElementText(el);
            if (/download\s+shipping\s+labels?/i.test(txt) && txt.length < 60) {
                return el;
            }
        }
        return null;
    }

    function extractBatchIdFromText(text) {
        const m = (text || '').match(/\b(\d{8,14})\b/);
        return m ? m[1] : '';
    }

    function extractRowInfo(rowEl) {
        const text = getElementText(rowEl);
        if (!text) return null;
        if (/date\s*&\s*time/i.test(text) && /batch\s*id/i.test(text) && /actions/i.test(text)) {
            return null;
        }
        const hasStatus = /status:\s*/i.test(text) || /request\s+submitted|in\s+progress|processing/i.test(text);
        const downloadLink = findDownloadLinkInContainer(rowEl);
        const batchId = extractBatchIdFromText(text);
        if (!hasStatus && !downloadLink && !batchId) return null;

        const isDone = /status:\s*done/i.test(text) || Boolean(downloadLink);
        const isPending = /request\s+submitted|in\s+progress|processing|pending/i.test(text);

        return {
            dateText: text,
            batchId: batchId || 'unknown',
            statusText: text,
            downloadLink,
            isDone,
            isPending,
            row: rowEl,
            top: rowEl.getBoundingClientRect ? rowEl.getBoundingClientRect().top : 0
        };
    }

    function parseHistoryRows() {
        const seenRows = new Set();
        const collected = [];

        const pushRow = (info) => {
            if (!info || !info.row || seenRows.has(info.row)) return;
            if (info.batchId !== 'unknown' && collected.some((c) => c.batchId === info.batchId)) return;
            seenRows.add(info.row);
            collected.push(info);
        };

        // Strategy 1: Standard HTML tables (with or without <tbody>)
        const tables = querySelectorAllDeep('table');
        for (const t of tables) {
            if (t.closest && t.closest(`#${WIDGET_ID}`)) continue;
            const tableText = getElementText(t);
            if (!(/batch\s*id/i.test(tableText) || /status:\s*/i.test(tableText) || /download\s+shipping\s+labels?/i.test(tableText))) {
                continue;
            }
            const trs = querySelectorAllDeep('tr', t);
            for (const tr of trs) {
                const info = extractRowInfo(tr);
                if (info && (info.batchId !== 'unknown' || info.downloadLink)) pushRow(info);
            }
        }
        if (collected.length > 0) return collected.sort((a, b) => a.top - b.top);

        // Strategy 2: ARIA / kat-table rows
        const roleRows = querySelectorAllDeep('[role="row"], kat-table-row');
        for (const rr of roleRows) {
            if (rr.closest && rr.closest(`#${WIDGET_ID}`)) continue;
            const info = extractRowInfo(rr);
            if (info && (info.batchId !== 'unknown' || info.downloadLink)) pushRow(info);
        }
        if (collected.length > 0) return collected.sort((a, b) => a.top - b.top);

        // Strategy 3: Climb from "Status:" or "Download Shipping Labels" nodes
        const anchors = querySelectorAllDeep('a, button, kat-link, kat-button, [role="link"], div, span, p, td');
        for (const el of anchors) {
            if (el.closest && el.closest(`#${WIDGET_ID}`)) continue;
            const txt = getElementText(el);
            const isStatusNode = /^status:\s*(done|request\s+submitted|in\s+progress|processing|pending)/i.test(txt) && txt.length < 220;
            const isDownloadNode = /^download\s+shipping\s+labels?$/i.test(txt);
            if (!isStatusNode && !isDownloadNode) continue;

            let cur = el;
            let rowCandidate = null;
            for (let depth = 0; depth < 7 && cur && cur.parentElement; depth++) {
                const p = cur.parentElement;
                const pText = getElementText(p);
                if (pText.length > 900) break;
                if (extractBatchIdFromText(pText) && /status:/i.test(pText)) {
                    rowCandidate = p;
                    if (findDownloadLinkInContainer(p)) break;
                }
                cur = p;
            }
            if (rowCandidate) pushRow(extractRowInfo(rowCandidate));
        }

        return collected.sort((a, b) => a.top - b.top);
    }

    function findSchedulePickupRefreshButton() {
        const candidates = querySelectorAllDeep('button, input[type="button"], input[type="submit"], a, kat-button, [role="button"]');
        for (const el of candidates) {
            if (el.closest && el.closest(`#${WIDGET_ID}`)) continue;
            if (!isVisible(el)) continue;
            const txt = normalizeText(el.value || el.getAttribute('label') || el.innerText || el.textContent);
            if (/^refresh$/i.test(txt)) return el;
        }
        return null;
    }

    function extractLinkHref(linkEl) {
        if (!linkEl) return '';
        let href = linkEl.getAttribute && linkEl.getAttribute('href');
        if (!href && linkEl.href) href = linkEl.href;
        if (!href && linkEl.shadowRoot) {
            const innerA = linkEl.shadowRoot.querySelector('a[href]');
            if (innerA) href = innerA.getAttribute('href') || innerA.href || '';
        }
        return href || '';
    }

    async function captureAndSendDownloadLink(linkEl, batchId, skipNativeClickFallback = false) {
        const filename = batchId && batchId !== 'unknown'
            ? `Amazon_EasyShip_Batch_${batchId}.pdf`
            : `Amazon_EasyShip_Labels_${new Date().toISOString().slice(0, 10)}.pdf`;

        const doneSteps = {
            open: 'done', filter: 'done', selectAll: 'done', printBtn: 'done', waitBatch: 'done', cropPrint: 'active'
        };
        renderStepChecklist(doneSteps);
        setWidgetStatus(`6/6: Downloading Batch #${batchId || 'latest'} → opening Cropper...`, 'busy');
        highlightElement(linkEl, 2000);

        const href = extractLinkHref(linkEl);
        if (href && /^https?:|^\/|^blob:/i.test(href)) {
            try {
                const fullUrl = new URL(href, window.location.href).href;
                const res = await fetch(fullUrl, { credentials: 'include' });
                if (res.ok) {
                    const buf = await res.arrayBuffer();
                    const bytes = new Uint8Array(buf);
                    if (isPdfBytes(bytes)) {
                        const uploadRes = await uploadPdfToBackground(buf, filename, 'schedule-pickup-fetch');
                        if (uploadRes && uploadRes.ok) {
                            lastPdfMeta = {
                                filename: uploadRes.filename,
                                size: uploadRes.size,
                                capturedAt: Date.now()
                            };
                            updateCapturedUI(lastPdfMeta);
                            renderStepChecklist({ ...doneSteps, cropPrint: 'done' });
                            setWidgetStatus(
                                uploadRes.autoSent
                                    ? `✅ Done! Batch #${batchId || 'latest'} sent to Cropper & Print.`
                                    : '✅ PDF captured! Click Re-send to Cropper.',
                                'ready'
                            );
                            return true;
                        }
                    }
                }
            } catch (_) {}
        }

        if (!skipNativeClickFallback) {
            const innerLink = linkEl.shadowRoot ? linkEl.shadowRoot.querySelector('a, button') : null;
            smartClick(innerLink || linkEl);
        }
        setWidgetStatus(`6/6: Triggered download for Batch #${batchId || 'latest'} — capturing PDF...`, 'busy');
        return true;
    }

    function scheduleNextRefresh(flow) {
        stopTimers();
        let remaining = POLL_INTERVAL_SEC;

        const updateCountdown = () => {
            const label = flow.targetBatchId && flow.targetBatchId !== 'unknown'
                ? `Batch #${flow.targetBatchId}`
                : 'Waiting for new batch';
            setWidgetStatus(
                `5/6: ${label} • Refresh in ${remaining}s (${(flow.pollCount || 0) + 1}/${MAX_POLLS})`,
                'busy'
            );
        };
        updateCountdown();

        countdownTimer = setInterval(() => {
            remaining -= 1;
            if (remaining > 0) updateCountdown();
        }, 1000);

        pollTimer = setTimeout(async () => {
            stopTimers();
            const activeFlow = await getAutoFlow();
            if (!activeFlow || !activeFlow.active) return;

            const nextPoll = (activeFlow.pollCount || 0) + 1;
            if (nextPoll >= MAX_POLLS) {
                await failFlow(activeFlow, 'waitBatch', 'Timed out waiting 10 min for Amazon batch.');
                return;
            }

            await updateStep(activeFlow, 'waitBatch', 'active', `5/6: Refreshing batch status (#${nextPoll})...`);
            activeFlow.pollCount = nextPoll;
            await setAutoFlow(activeFlow);

            const refreshBtn = findSchedulePickupRefreshButton();
            if (refreshBtn) {
                highlightElement(refreshBtn, 900);
                smartClick(refreshBtn);
                setTimeout(() => checkSchedulePickupAndLoop(), 3000);
            } else {
                window.location.reload();
            }
        }, POLL_INTERVAL_SEC * 1000);
    }

    function parseAmazonIndianTimestamp(text) {
        const m = (text || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)/i);
        if (!m) return null;
        let [, dd, mm, yy, hh, min, sec, ampm] = m;
        const year = yy.length === 2 ? 2000 + parseInt(yy, 10) : parseInt(yy, 10);
        let hour = parseInt(hh, 10);
        const meridiem = ampm.toLowerCase();
        if (meridiem === 'pm' && hour < 12) hour += 12;
        if (meridiem === 'am' && hour === 12) hour = 0;
        return new Date(year, parseInt(mm, 10) - 1, parseInt(dd, 10), hour, parseInt(min, 10), parseInt(sec || '0', 10)).getTime();
    }

    async function checkSchedulePickupAndLoop() {
        const flow = await getAutoFlow();
        if (!flow || !flow.active || flow.stage !== 'STEP2_WAIT_AND_DOWNLOAD') return;

        flow.steps = {
            ...(flow.steps || defaultSteps()),
            open: 'done',
            filter: 'done',
            selectAll: 'done',
            printBtn: 'done',
            waitBatch: 'active'
        };
        await setAutoFlow(flow);

        await waitFor(() => parseHistoryRows().length > 0, 8000, 400);
        const rows = parseHistoryRows();
        log('schedulePickup rows detected:', rows.length, rows[0] && rows[0].batchId);

        if (rows.length === 0) {
            scheduleNextRefresh(flow);
            return;
        }

        const topRow = rows[0];
        let targetBatchId = flow.targetBatchId;

        if (!targetBatchId) {
            if (flow.submittedAt && !topRow.isPending && topRow.downloadLink) {
                const rowTs = parseAmazonIndianTimestamp(topRow.dateText);
                const looksTooOld = rowTs !== null && rowTs < flow.submittedAt - 120000;
                if (looksTooOld) {
                    setWidgetStatus('5/6: Waiting for newly submitted batch to appear...', 'busy');
                    scheduleNextRefresh(flow);
                    return;
                }
            }
            targetBatchId = topRow.batchId;
            flow.targetBatchId = targetBatchId;
            await setAutoFlow(flow);
        }

        const targetRow = rows.find((r) => r.batchId === targetBatchId) || topRow;

        if (targetRow.downloadLink) {
            await clearAutoFlow();
            await captureAndSendDownloadLink(targetRow.downloadLink, targetRow.batchId);
            return;
        }

        scheduleNextRefresh({
            ...flow,
            targetBatchId: targetRow.batchId
        });
    }

    async function startOneClickFlow() {
        buildWidget();
        expandWidget();
        stopTimers();
        stepRunning = false;

        const baseFlow = {
            active: true,
            stage: 'STEP1_FILTER_SELECT_PRINT',
            startedAt: Date.now(),
            submittedAt: null,
            targetBatchId: null,
            pollCount: 0,
            orderCount: 0,
            steps: {
                open: isHandoverReadyPage() ? 'done' : 'active',
                filter: 'pending',
                selectAll: 'pending',
                printBtn: 'pending',
                waitBatch: 'pending',
                cropPrint: 'pending'
            },
            statusMessage: isHandoverReadyPage()
                ? '1/6: Already on handover-ready page. Starting Step 2...'
                : '1/6: Opening handover-ready?page=1...'
        };

        await chrome.storage.local.remove('pendingOrderIds');
        await setAutoFlow(baseFlow);

        if (isHandoverReadyPage()) {
            await runStep1OrdersPage(baseFlow);
            return;
        }

        window.location.href = EASY_SHIP_HANDOVER_URL;
    }

    // Passive manual Download click capture on schedulePickup
    document.addEventListener('click', (event) => {
        if (!isSchedulePickupPage()) return;
        const path = event.composedPath ? event.composedPath() : [event.target];
        const linkEl = path.find((el) => {
            if (!el || !el.tagName || (el.closest && el.closest(`#${WIDGET_ID}`))) return false;
            return /^download\s+shipping\s+labels?$/i.test(getElementText(el));
        });
        if (!linkEl) return;

        clearAutoFlow();
        const rows = parseHistoryRows();
        const matched = rows.find((r) => r.row && r.row.contains && r.row.contains(linkEl));
        captureAndSendDownloadLink(linkEl, matched ? matched.batchId : '', true);
    }, true);

    // Passive PDF capture from MAIN-world pdf-interceptor.js
    window.addEventListener('message', async (event) => {
        if (event.source !== window || event.origin !== window.location.origin) return;
        const data = event.data;
        if (!data || data.type !== 'AMZ_ES_PDF_CAPTURED' || !(data.buffer instanceof ArrayBuffer)) return;

        await clearAutoFlow();
        setWidgetStatus('6/6: Capturing Amazon label PDF...', 'busy');
        const res = await uploadPdfToBackground(data.buffer, data.filename, data.source);

        if (res && res.ok) {
            lastPdfMeta = {
                filename: res.filename,
                size: res.size,
                capturedAt: Date.now()
            };
            updateCapturedUI(lastPdfMeta);
            renderStepChecklist({
                open: 'done', filter: 'done', selectAll: 'done', printBtn: 'done', waitBatch: 'done', cropPrint: 'done'
            });
            setWidgetStatus(
                res.autoSent ? '✅ Sent to GitHub Cropper! Opening Print...' : '✅ PDF ready! Click Re-send to Cropper.',
                'ready'
            );
        }
    });

    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
        if (msg.type === 'AMZ_PDF_STATUS_UPDATE' && msg.meta) {
            lastPdfMeta = msg.meta;
            updateCapturedUI(lastPdfMeta);
            setWidgetStatus('✅ PDF captured! Ready to crop & print.', 'ready');
            sendResponse({ ok: true });
            return;
        }
        if (msg.type === 'AMZ_START_AUTO_FLOW') {
            buildWidget();
            expandWidget();
            sendResponse({ ok: true });
            getAutoFlow().then((flow) => {
                if (!flow) return;
                syncFlowUI(flow);
                if (isHandoverReadyPage()) runStep1OrdersPage(flow);
                else if (isSchedulePickupPage()) checkSchedulePickupAndLoop();
                else window.location.href = EASY_SHIP_HANDOVER_URL;
            });
            return;
        }
        if (msg.type === 'AMZ_STOP_AUTO_FLOW') {
            stopTimers();
            stepRunning = false;
            syncFlowUI(null);
            setWidgetStatus('Auto-flow stopped.', 'idle');
            sendResponse({ ok: true });
            return;
        }
    });

    // -------------------------------------------------------------------------
    // Floating Widget UI (with Live 6-Step Progress Checklist!)
    // -------------------------------------------------------------------------
    function injectStyles() {
        if (document.getElementById(`${WIDGET_ID}-style`)) return;
        const style = document.createElement('style');
        style.id = `${WIDGET_ID}-style`;
        style.textContent = `
            #${WIDGET_ID} {
                position: fixed;
                right: 18px;
                bottom: 18px;
                z-index: 2147483640;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                color: #f8fafc;
                width: 315px;
                background: rgba(15, 23, 42, 0.96);
                border: 1px solid rgba(251, 146, 60, 0.55);
                border-radius: 14px;
                box-shadow: 0 14px 35px rgba(0, 0, 0, 0.5);
                backdrop-filter: blur(10px);
                overflow: hidden;
            }
            #${WIDGET_ID}.minimized { width: auto; border-radius: 999px; }
            #${WIDGET_ID} .amz-w-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 10px 12px;
                background: linear-gradient(135deg, rgba(249, 115, 22, 0.3), rgba(234, 88, 12, 0.12));
                border-bottom: 1px solid rgba(255, 255, 255, 0.08);
                cursor: pointer;
                user-select: none;
            }
            #${WIDGET_ID}.minimized .amz-w-header { border-bottom: none; padding: 9px 14px; }
            #${WIDGET_ID} .amz-w-title { display: flex; align-items: center; gap: 7px; font-size: 12.5px; font-weight: 700; }
            #${WIDGET_ID} .amz-w-dot { width: 8px; height: 8px; border-radius: 50%; background: #94a3b8; flex-shrink: 0; }
            #${WIDGET_ID} .amz-w-dot.ready { background: #22c55e; box-shadow: 0 0 8px rgba(34,197,94,0.8); }
            #${WIDGET_ID} .amz-w-dot.busy { background: #f59e0b; box-shadow: 0 0 8px rgba(245,158,11,0.85); }
            #${WIDGET_ID} .amz-w-dot.error { background: #ef4444; box-shadow: 0 0 8px rgba(239,68,68,0.85); }
            #${WIDGET_ID} .amz-w-toggle { background: transparent; border: none; color: #cbd5e1; font-size: 15px; line-height: 1; cursor: pointer; padding: 2px 6px; border-radius: 6px; }
            #${WIDGET_ID} .amz-w-toggle:hover { background: rgba(255,255,255,0.12); color: #fff; }
            #${WIDGET_ID} .amz-w-body { padding: 11px 12px; display: flex; flex-direction: column; gap: 8px; }
            #${WIDGET_ID}.minimized .amz-w-body { display: none; }
            #${WIDGET_ID} .amz-step-list {
                display: flex;
                flex-direction: column;
                gap: 4px;
                background: rgba(2, 6, 23, 0.55);
                border: 1px solid rgba(148, 163, 184, 0.16);
                border-radius: 8px;
                padding: 8px 9px;
                font-size: 11px;
            }
            #${WIDGET_ID} .amz-step-item { display: flex; align-items: center; gap: 7px; color: #94a3b8; line-height: 1.3; }
            #${WIDGET_ID} .amz-step-item.st-active { color: #fde68a; font-weight: 600; }
            #${WIDGET_ID} .amz-step-item.st-done { color: #86efac; }
            #${WIDGET_ID} .amz-step-item.st-error { color: #fca5a5; font-weight: 600; }
            #${WIDGET_ID} .amz-w-status {
                font-size: 11.5px;
                color: #e2e8f0;
                line-height: 1.4;
                background: rgba(30, 41, 59, 0.8);
                border: 1px solid rgba(148, 163, 184, 0.18);
                border-radius: 8px;
                padding: 7px 9px;
            }
            #${WIDGET_ID} .amz-w-status.is-error {
                background: rgba(127, 29, 29, 0.4);
                border-color: rgba(239, 68, 68, 0.5);
                color: #fecaca;
            }
            #${WIDGET_ID} .amz-w-file {
                font-size: 11px;
                color: #86efac;
                background: rgba(22, 163, 74, 0.14);
                border: 1px solid rgba(34, 197, 94, 0.3);
                border-radius: 8px;
                padding: 6px 8px;
                word-break: break-all;
                display: none;
            }
            #${WIDGET_ID} .amz-w-btn {
                width: 100%;
                border: none;
                border-radius: 9px;
                padding: 9px 11px;
                font-size: 12.5px;
                font-weight: 600;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                transition: transform 0.12s ease, opacity 0.15s ease, background 0.15s ease;
            }
            #${WIDGET_ID} .amz-w-btn:active { transform: scale(0.98); }
            #${WIDGET_ID} .amz-w-btn:disabled { opacity: 0.45; cursor: not-allowed; }
            #${WIDGET_ID} .amz-w-btn-primary { background: linear-gradient(135deg, #f97316, #ea580c); color: #fff; box-shadow: 0 4px 12px rgba(249,115,22,0.35); }
            #${WIDGET_ID} .amz-w-btn-primary:hover:not(:disabled) { background: linear-gradient(135deg, #fb923c, #f97316); }
            #${WIDGET_ID} .amz-w-btn-danger { background: rgba(239, 68, 68, 0.22); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.45); display: none; }
            #${WIDGET_ID} .amz-w-btn-secondary { background: rgba(255, 255, 255, 0.08); color: #f1f5f9; border: 1px solid rgba(255, 255, 255, 0.14); font-size: 11.5px; padding: 8px 10px; }
            .amz-sc-highlight-pulse {
                outline: 3px solid #f97316 !important;
                outline-offset: 3px !important;
                box-shadow: 0 0 0 6px rgba(249, 115, 22, 0.35) !important;
            }
        `;
        document.head.appendChild(style);
    }

    function setWidgetStatus(text, state = 'idle') {
        const el = document.querySelector(`#${WIDGET_ID} .amz-w-status`);
        const dot = document.querySelector(`#${WIDGET_ID} .amz-w-dot`);
        if (el) {
            el.textContent = text;
            el.classList.toggle('is-error', state === 'error');
        }
        if (dot) {
            dot.classList.remove('ready', 'busy', 'error');
            if (state === 'ready' || state === 'busy' || state === 'error') dot.classList.add(state);
        }
    }

    function updateCapturedUI(meta) {
        const fileEl = document.querySelector(`#${WIDGET_ID} .amz-w-file`);
        const sendBtn = document.querySelector(`#${WIDGET_ID} #amzSendCropBtn`);
        if (!fileEl || !sendBtn) return;

        if (meta && meta.filename) {
            fileEl.style.display = 'block';
            fileEl.textContent = `📄 ${meta.filename} (${formatBytes(meta.size)})`;
            sendBtn.disabled = false;
        } else {
            fileEl.style.display = 'none';
            fileEl.textContent = '';
            sendBtn.disabled = true;
        }
    }

    function buildWidget() {
        if (!document.body || document.getElementById(WIDGET_ID)) return;
        injectStyles();

        const isMin = sessionStorage.getItem(MINIMIZED_KEY) === '1';
        const widget = document.createElement('div');
        widget.id = WIDGET_ID;
        if (isMin) widget.classList.add('minimized');

        const isPickup = isSchedulePickupPage();

        widget.innerHTML = `
            <div class="amz-w-header" id="amzWidgetHeader">
                <div class="amz-w-title">
                    <span class="amz-w-dot"></span>
                    <span>Easy Ship Label Helper</span>
                </div>
                <button class="amz-w-toggle" id="amzWidgetToggle" title="Minimize / Expand">${isMin ? '+' : '–'}</button>
            </div>
            <div class="amz-w-body">
                <div class="amz-step-list" id="amzStepList"></div>
                <div class="amz-w-status">Ready — click button to start from Step 1.</div>
                <div class="amz-w-file"></div>
                <button class="amz-w-btn amz-w-btn-primary" id="amzOneClickBtn">
                    🚀 1-Click: Today’s Labels → Print
                </button>
                <button class="amz-w-btn amz-w-btn-danger" id="amzStopFlowBtn">
                    ■ Stop Auto-Flow
                </button>
                ${
                    isPickup
                        ? `<button class="amz-w-btn amz-w-btn-secondary" id="amzDownloadLatestReadyBtn">
                               📥 Download Latest Ready Batch
                           </button>`
                        : ''
                }
                <button class="amz-w-btn amz-w-btn-secondary" id="amzSendCropBtn" disabled>
                    ⚡ Re-send Captured PDF to Cropper
                </button>
            </div>
        `;
        document.body.appendChild(widget);
        renderStepChecklist(defaultSteps());

        const toggleBtn = widget.querySelector('#amzWidgetToggle');
        const header = widget.querySelector('#amzWidgetHeader');
        header.addEventListener('click', () => {
            widget.classList.toggle('minimized');
            const min = widget.classList.contains('minimized');
            toggleBtn.textContent = min ? '+' : '–';
            sessionStorage.setItem(MINIMIZED_KEY, min ? '1' : '0');
        });

        widget.querySelector('#amzOneClickBtn').addEventListener('click', () => startOneClickFlow());

        widget.querySelector('#amzStopFlowBtn').addEventListener('click', async () => {
            await clearAutoFlow();
            chrome.runtime.sendMessage({ type: 'STOP_AUTO_FLOW' });
            renderStepChecklist(defaultSteps());
            setWidgetStatus('Auto-flow stopped by user.', 'idle');
        });

        const latestBtn = widget.querySelector('#amzDownloadLatestReadyBtn');
        if (latestBtn) {
            latestBtn.addEventListener('click', async () => {
                const rows = parseHistoryRows();
                const readyRow = rows.find((r) => Boolean(r.downloadLink));
                if (!readyRow) {
                    setWidgetStatus('No "Download Shipping Labels" link found on page.', 'idle');
                    return;
                }
                await captureAndSendDownloadLink(readyRow.downloadLink, readyRow.batchId);
            });
        }

        widget.querySelector('#amzSendCropBtn').addEventListener('click', () => {
            setWidgetStatus('Opening GitHub Cropper & Print Preview...', 'busy');
            chrome.runtime.sendMessage({ type: 'SEND_LATEST_TO_CROPPER' }, (res) => {
                if (res && res.ok) setWidgetStatus('✅ Sent to Cropper tab!', 'ready');
                else setWidgetStatus((res && res.error) || 'No captured PDF yet.', 'idle');
            });
        });

        // Hydrate status + resume active 1-click flow across page loads/redirects!
        chrome.runtime.sendMessage({ type: 'GET_STATUS' }, async (res) => {
            if (res && res.ok && res.latestPdf) {
                lastPdfMeta = res.latestPdf;
                updateCapturedUI(lastPdfMeta);
            }
            const flow = await getAutoFlow();
            if (flow && flow.active) {
                syncFlowUI(flow);
                if (flow.stage === 'STEP1_FILTER_SELECT_PRINT') {
                    if (isHandoverReadyPage()) {
                        await sleep(1000);
                        runStep1OrdersPage(flow);
                    } else if (isOrdersPage()) {
                        await updateStep(flow, 'open', 'active', '1/6: Redirecting to handover-ready?page=1...');
                        window.location.href = EASY_SHIP_HANDOVER_URL;
                    }
                } else if (flow.stage === 'STEP2_WAIT_AND_DOWNLOAD' && isSchedulePickupPage()) {
                    checkSchedulePickupAndLoop();
                }
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', buildWidget);
    } else {
        buildWidget();
    }
})();
