// Background Service Worker for Amazon Easy Ship Auto Label Crop & Print
importScripts('idb-helper.js');

const DEFAULT_SETTINGS = {
    cropperUrl: 'https://gopalvaghasiya.github.io/label-cropper-sku-analyzer/#amazon',
    autoSend: true,
    autoPrint: true,
    cropPercent: 100,
    onlyNewOrders: true
};

const PRINTED_ORDERS_TTL_MS = 14 * 24 * 60 * 60 * 1000; // Keep printed Order IDs for 14 days

async function pruneAndGetPrintedOrders() {
    const store = await chrome.storage.local.get('printedOrders');
    const raw = store.printedOrders || {};
    const now = Date.now();
    const cleaned = {};
    let changed = false;
    for (const [id, ts] of Object.entries(raw)) {
        if (typeof ts === 'number' && now - ts < PRINTED_ORDERS_TTL_MS) {
            cleaned[id] = ts;
        } else {
            changed = true;
        }
    }
    if (changed) {
        await chrome.storage.local.set({ printedOrders: cleaned });
    }
    return cleaned;
}

async function markPendingOrdersAsPrinted() {
    const store = await chrome.storage.local.get(['pendingOrderIds', 'printedOrders']);
    const pending = Array.isArray(store.pendingOrderIds) ? store.pendingOrderIds : [];
    if (pending.length === 0) return 0;

    const existing = await pruneAndGetPrintedOrders();
    const now = Date.now();
    for (const id of pending) {
        if (/^\d{3}-\d{7}-\d{7}$/.test(id)) {
            existing[id] = now;
        }
    }
    await chrome.storage.local.set({ printedOrders: existing });
    await chrome.storage.local.remove('pendingOrderIds');
    return pending.length;
}

const CHUNK_RAW_BYTES = 768 * 1024; // 768 KB binary (~1 MB base64) per port message
const EASY_SHIP_ORDERS_URL = 'https://sellercentral.amazon.in/orders-v3/mfn/shipped/easyship/handover-ready?page=1';
const SCHEDULE_PICKUP_URL = 'https://sellercentral.amazon.in/order-reports-and-feeds/feeds/schedulePickup';

let pendingTransfer = null; // { filename, size, capturedAt, autoPrint, cropPercent }
const activeUploads = new Map(); // port-scoped chunk collectors

function uint8ToBase64(uint8) {
    let binary = '';
    const sliceSize = 0x8000;
    for (let i = 0; i < uint8.length; i += sliceSize) {
        const sub = uint8.subarray(i, i + sliceSize);
        binary += String.fromCharCode.apply(null, sub);
    }
    return btoa(binary);
}

function base64ToUint8(base64) {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

function concatUint8Arrays(chunks, totalBytes) {
    const out = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
        out.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return out;
}

function isPdfHeader(bytes) {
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

async function getSettings() {
    const stored = await chrome.storage.sync.get(DEFAULT_SETTINGS);
    return {
        cropperUrl: (stored.cropperUrl || DEFAULT_SETTINGS.cropperUrl).trim(),
        autoSend: typeof stored.autoSend === 'boolean' ? stored.autoSend : DEFAULT_SETTINGS.autoSend,
        autoPrint: typeof stored.autoPrint === 'boolean' ? stored.autoPrint : DEFAULT_SETTINGS.autoPrint,
        cropPercent: Number.isFinite(Number(stored.cropPercent))
            ? Math.min(100, Math.max(30, parseInt(stored.cropPercent, 10)))
            : DEFAULT_SETTINGS.cropPercent,
        onlyNewOrders: typeof stored.onlyNewOrders === 'boolean' ? stored.onlyNewOrders : DEFAULT_SETTINGS.onlyNewOrders
    };
}

async function setBadge(text, color = '#f97316') {
    try {
        await chrome.action.setBadgeText({ text: text || '' });
        if (text) {
            await chrome.action.setBadgeBackgroundColor({ color });
        }
    } catch (_) {}
}

function getBaseUrlWithoutHash(url) {
    try {
        const u = new URL(url);
        return `${u.origin}${u.pathname}`.replace(/\/+$/, '');
    } catch (_) {
        return '';
    }
}

async function ensureCropperTab(cropperUrl) {
    const targetBase = getBaseUrlWithoutHash(cropperUrl);
    const allTabs = await chrome.tabs.query({});
    const existing = allTabs.find((tab) => tab.url && getBaseUrlWithoutHash(tab.url) === targetBase);

    if (existing && existing.id) {
        await chrome.tabs.update(existing.id, { active: true });
        if (existing.windowId) {
            await chrome.windows.update(existing.windowId, { focused: true }).catch(() => {});
        }
        // Notify bridge immediately if already loaded
        chrome.tabs.sendMessage(existing.id, { type: 'DELIVER_PENDING_PDF' }).catch(() => {});
        return existing;
    }

    const withHash = cropperUrl.includes('#') ? cropperUrl : `${cropperUrl}#amazon`;
    return await chrome.tabs.create({ url: withHash, active: true });
}

async function storeAndMaybeSendPdf(bytes, filename, source) {
    if (!isPdfHeader(bytes) || bytes.byteLength < 1024) {
        return { ok: false, reason: 'not-a-pdf' };
    }

    const record = {
        filename: filename || `Amazon_EasyShip_Labels_${Date.now()}.pdf`,
        size: bytes.byteLength,
        source: source || 'unknown',
        capturedAt: Date.now(),
        bytes: bytes.buffer
    };

    await saveLatestPdf(record);
    await markPendingOrdersAsPrinted();
    await setBadge('PDF', '#16a34a');
    // Immediately stop any active auto-refresh flow once a label PDF is captured
    await chrome.storage.local.remove('autoFlow');

    // Update seller central floating widget if open
    const scTabs = await chrome.tabs.query({ url: 'https://sellercentral.amazon.in/*' });
    for (const t of scTabs) {
        chrome.tabs.sendMessage(t.id, { type: 'AMZ_STOP_AUTO_FLOW' }).catch(() => {});
        chrome.tabs.sendMessage(t.id, {
            type: 'AMZ_PDF_STATUS_UPDATE',
            meta: { filename: record.filename, size: record.size, capturedAt: record.capturedAt }
        }).catch(() => {});
    }

    const settings = await getSettings();
    if (settings.autoSend) {
        await triggerSendLatestToCropper();
    }

    return { ok: true, filename: record.filename, size: record.size, autoSent: settings.autoSend };
}

async function triggerSendLatestToCropper() {
    const record = await getLatestPdf();
    if (!record || !record.bytes) {
        return { ok: false, error: 'No captured Amazon label PDF found yet.' };
    }

    const settings = await getSettings();
    pendingTransfer = {
        filename: record.filename,
        size: record.size,
        capturedAt: record.capturedAt,
        autoPrint: settings.autoPrint,
        cropPercent: settings.cropPercent
    };

    await chrome.storage.local.set({ pendingTransfer });
    await ensureCropperTab(settings.cropperUrl);
    return { ok: true, filename: record.filename, size: record.size };
}

async function streamPdfToPort(port, record, meta) {
    const bytes = new Uint8Array(record.bytes);
    const totalChunks = Math.ceil(bytes.byteLength / CHUNK_RAW_BYTES);

    port.postMessage({
        type: 'PDF_DOWNLOAD_START',
        filename: record.filename,
        size: bytes.byteLength,
        totalChunks,
        autoPrint: meta.autoPrint,
        cropPercent: meta.cropPercent
    });

    for (let idx = 0; idx < totalChunks; idx++) {
        const start = idx * CHUNK_RAW_BYTES;
        const end = Math.min(bytes.byteLength, start + CHUNK_RAW_BYTES);
        const chunkBase64 = uint8ToBase64(bytes.subarray(start, end));
        port.postMessage({
            type: 'PDF_DOWNLOAD_CHUNK',
            index: idx,
            data: chunkBase64
        });
    }

    port.postMessage({ type: 'PDF_DOWNLOAD_END' });
}

// Port communication for large binary transfers (Seller Central -> BG and BG -> Cropper)
chrome.runtime.onConnect.addListener((port) => {
    if (port.name === 'amz-pdf-upload') {
        const uploadState = { filename: '', size: 0, source: 'content', chunks: [], receivedBytes: 0 };
        activeUploads.set(port, uploadState);

        port.onMessage.addListener(async (msg) => {
            try {
                if (msg.type === 'UPLOAD_START') {
                    uploadState.filename = msg.filename || `Amazon_EasyShip_${Date.now()}.pdf`;
                    uploadState.size = msg.size || 0;
                    uploadState.source = msg.source || 'content';
                    uploadState.chunks = [];
                    uploadState.receivedBytes = 0;
                } else if (msg.type === 'UPLOAD_CHUNK') {
                    const chunk = base64ToUint8(msg.data);
                    uploadState.chunks.push(chunk);
                    uploadState.receivedBytes += chunk.byteLength;
                } else if (msg.type === 'UPLOAD_END') {
                    const combined = concatUint8Arrays(uploadState.chunks, uploadState.receivedBytes);
                    uploadState.chunks = [];
                    const result = await storeAndMaybeSendPdf(combined, uploadState.filename, uploadState.source);
                    port.postMessage({ type: 'UPLOAD_ACK', ...result });
                }
            } catch (err) {
                port.postMessage({ type: 'UPLOAD_ACK', ok: false, error: err.message });
            }
        });

        port.onDisconnect.addListener(() => {
            activeUploads.delete(port);
        });
    }

    if (port.name === 'amz-pdf-download') {
        port.onMessage.addListener(async (msg) => {
            if (msg.type !== 'REQUEST_PENDING_PDF') return;

            try {
                const stored = await chrome.storage.local.get('pendingTransfer');
                const meta = pendingTransfer || stored.pendingTransfer;
                if (!meta) {
                    port.postMessage({ type: 'NO_PENDING_PDF' });
                    return;
                }

                const record = await getLatestPdf();
                if (!record || !record.bytes) {
                    pendingTransfer = null;
                    await chrome.storage.local.remove('pendingTransfer');
                    port.postMessage({ type: 'NO_PENDING_PDF' });
                    return;
                }

                await streamPdfToPort(port, record, meta);
                // Clear pending flag once handed off to the Cropper tab
                pendingTransfer = null;
                await chrome.storage.local.remove('pendingTransfer');
            } catch (err) {
                port.postMessage({ type: 'PDF_DOWNLOAD_ERROR', error: err.message });
            }
        });
    }
});

// Fallback: Catch direct Amazon HTTPS PDF downloads via chrome.downloads
chrome.downloads.onChanged.addListener(async (delta) => {
    if (!delta.state || delta.state.current !== 'complete') return;

    try {
        const items = await chrome.downloads.search({ id: delta.id });
        const item = items && items[0];
        if (!item) return;

        const targetUrl = item.finalUrl || item.url || '';
        const refUrl = item.referrer || '';
        const filename = (item.filename || '').split(/[\\/]/).pop() || '';
        const isPdf = (item.mime || '').toLowerCase().includes('pdf') || filename.toLowerCase().endsWith('.pdf');
        const isFromAmazon =
            /amazon\.in/i.test(targetUrl) ||
            /sellercentral\.amazon\.in/i.test(refUrl) ||
            /shipping.?label|schedulepickup|easy.?ship/i.test(filename);

        if (!isPdf || !isFromAmazon) return;

        // Skip if we already captured a PDF from page interceptor in the last 6 seconds
        const existing = await getLatestPdf();
        if (existing && Date.now() - existing.capturedAt < 6000) return;

        if (/^https?:/i.test(targetUrl)) {
            const res = await fetch(targetUrl, { credentials: 'include' });
            if (res.ok) {
                const buf = await res.arrayBuffer();
                await storeAndMaybeSendPdf(new Uint8Array(buf), filename, 'downloads-api');
            }
        }
    } catch (_) {
        // Ignore network/CORS failures silently; user can still upload manually or via interceptor
    }
});

// Standard one-shot message handlers (Popup + Content Scripts)
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    (async () => {
        try {
            if (msg.type === 'START_AUTO_FLOW') {
                // Always clear any previous/stale flow & timers first so clicking always starts FRESH from Step 1!
                const scTabs = await chrome.tabs.query({ url: 'https://sellercentral.amazon.in/*' });
                for (const t of scTabs) {
                    chrome.tabs.sendMessage(t.id, { type: 'AMZ_STOP_AUTO_FLOW' }).catch(() => {});
                }

                const autoFlow = {
                    active: true,
                    stage: 'STEP1_FILTER_SELECT_PRINT',
                    startedAt: Date.now(),
                    submittedAt: null,
                    targetBatchId: null,
                    pollCount: 0,
                    orderCount: 0,
                    steps: {
                        open: 'active',
                        filter: 'pending',
                        selectAll: 'pending',
                        printBtn: 'pending',
                        waitBatch: 'pending',
                        cropPrint: 'pending'
                    },
                    statusMessage: '1/6: Opening Easy Ship handover-ready?page=1...'
                };
                await chrome.storage.local.remove('pendingOrderIds');
                await chrome.storage.local.set({ autoFlow });

                // Focus an existing handover-ready tab if open, otherwise navigate/open the exact Easy Ship handover-ready URL
                const handoverTab = scTabs.find((t) => t.url && /\/orders-v3\/mfn\/shipped\/easyship\/handover-ready/i.test(t.url));
                const anyScTab = handoverTab || scTabs[0];

                if (handoverTab && handoverTab.id) {
                    await chrome.tabs.update(handoverTab.id, { active: true });
                    if (handoverTab.windowId) {
                        await chrome.windows.update(handoverTab.windowId, { focused: true }).catch(() => {});
                    }
                    // Ping the live content script; if orphaned (e.g. after extension reload), auto-reload the tab!
                    let delivered = false;
                    try {
                        const ack = await chrome.tabs.sendMessage(handoverTab.id, { type: 'AMZ_START_AUTO_FLOW' });
                        delivered = Boolean(ack && ack.ok);
                    } catch (_) {
                        delivered = false;
                    }
                    if (!delivered) {
                        await chrome.tabs.reload(handoverTab.id);
                    }
                } else if (anyScTab && anyScTab.id) {
                    await chrome.tabs.update(anyScTab.id, { url: EASY_SHIP_ORDERS_URL, active: true });
                    if (anyScTab.windowId) {
                        await chrome.windows.update(anyScTab.windowId, { focused: true }).catch(() => {});
                    }
                } else {
                    await chrome.tabs.create({ url: EASY_SHIP_ORDERS_URL, active: true });
                }

                sendResponse({ ok: true, autoFlow });
                return;
            }

            if (msg.type === 'STOP_AUTO_FLOW') {
                await chrome.storage.local.remove('autoFlow');
                const scTabs = await chrome.tabs.query({ url: 'https://sellercentral.amazon.in/*' });
                for (const t of scTabs) {
                    chrome.tabs.sendMessage(t.id, { type: 'AMZ_STOP_AUTO_FLOW' }).catch(() => {});
                }
                sendResponse({ ok: true });
                return;
            }

            if (msg.type === 'GET_STATUS') {
                const [settings, latest, flowStore, printedOrders] = await Promise.all([
                    getSettings(),
                    getLatestPdf(),
                    chrome.storage.local.get('autoFlow'),
                    pruneAndGetPrintedOrders()
                ]);
                let activeFlow = flowStore.autoFlow || null;
                if (activeFlow && activeFlow.active && Date.now() - (activeFlow.startedAt || 0) > 10 * 60 * 1000) {
                    await chrome.storage.local.remove('autoFlow');
                    activeFlow = null;
                }
                sendResponse({
                    ok: true,
                    settings,
                    autoFlow: activeFlow,
                    printedCount: Object.keys(printedOrders).length,
                    latestPdf: latest
                        ? {
                              filename: latest.filename,
                              size: latest.size,
                              source: latest.source,
                              capturedAt: latest.capturedAt
                          }
                        : null
                });
                return;
            }

            if (msg.type === 'SAVE_SETTINGS') {
                const next = {
                    cropperUrl: (msg.settings.cropperUrl || DEFAULT_SETTINGS.cropperUrl).trim(),
                    autoSend: Boolean(msg.settings.autoSend),
                    autoPrint: Boolean(msg.settings.autoPrint),
                    cropPercent: Math.min(100, Math.max(30, parseInt(msg.settings.cropPercent, 10) || 100)),
                    onlyNewOrders: typeof msg.settings.onlyNewOrders === 'boolean' ? msg.settings.onlyNewOrders : DEFAULT_SETTINGS.onlyNewOrders
                };
                await chrome.storage.sync.set(next);
                sendResponse({ ok: true, settings: next });
                return;
            }

            if (msg.type === 'CLEAR_PRINTED_ORDERS') {
                await chrome.storage.local.remove(['printedOrders', 'pendingOrderIds']);
                sendResponse({ ok: true, printedCount: 0 });
                return;
            }

            if (msg.type === 'SEND_LATEST_TO_CROPPER') {
                const res = await triggerSendLatestToCropper();
                sendResponse(res);
                return;
            }

            if (msg.type === 'CLEAR_CAPTURED') {
                await clearLatestPdf();
                pendingTransfer = null;
                await chrome.storage.local.remove('pendingTransfer');
                await setBadge('');
                sendResponse({ ok: true });
                return;
            }

            if (msg.type === 'OPEN_EASY_SHIP_ORDERS') {
                await chrome.tabs.create({ url: EASY_SHIP_ORDERS_URL, active: true });
                sendResponse({ ok: true });
                return;
            }

            if (msg.type === 'OPEN_CROPPER_APP') {
                const settings = await getSettings();
                await ensureCropperTab(settings.cropperUrl);
                sendResponse({ ok: true });
                return;
            }

            sendResponse({ ok: false, error: 'Unknown message type' });
        } catch (err) {
            sendResponse({ ok: false, error: err.message });
        }
    })();
    return true;
});

chrome.runtime.onInstalled.addListener(async () => {
    const existing = await chrome.storage.sync.get(null);
    const toSet = {};
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
        if (existing[k] === undefined) toSet[k] = v;
    }
    if (Object.keys(toSet).length > 0) {
        await chrome.storage.sync.set(toSet);
    }
});
