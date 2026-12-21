// Bridge content script running on the Label Cropper web app
// Works BOTH with the updated app.js receiver hook AND the already-published GitHub Pages version
// (via automatic DataTransfer fallback into #fileInput — full SKU report + invoice removal + crop + print!)

(() => {
    if (window.__amzCropperBridgeInstalled) return;
    window.__amzCropperBridgeInstalled = true;

    let pageReady = false;
    let pageHasNativeReceiver = false;
    let queuedPayload = null;
    let inFlight = false;
    let ackTimer = null;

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

    function waitForElement(selector, timeoutMs = 8000) {
        return new Promise((resolve) => {
            const existing = document.querySelector(selector);
            if (existing) {
                resolve(existing);
                return;
            }
            const observer = new MutationObserver(() => {
                const el = document.querySelector(selector);
                if (el) {
                    observer.disconnect();
                    resolve(el);
                }
            });
            observer.observe(document.documentElement, { childList: true, subtree: true });
            setTimeout(() => {
                observer.disconnect();
                resolve(document.querySelector(selector));
            }, timeoutMs);
        });
    }

    function waitForCondition(fn, timeoutMs = 60000, intervalMs = 300) {
        return new Promise((resolve) => {
            const start = Date.now();
            const timer = setInterval(() => {
                if (fn()) {
                    clearInterval(timer);
                    resolve(true);
                } else if (Date.now() - start > timeoutMs) {
                    clearInterval(timer);
                    resolve(false);
                }
            }, intervalMs);
        });
    }

    async function injectViaFileInputFallback(payload) {
        try {
            // Switch to Amazon tab so user gets SKU-wise report + invoice removal + 4x6 thermal crop
            const amazonTabBtn = document.getElementById('tabBtnAmazon');
            if (amazonTabBtn && !amazonTabBtn.classList.contains('active')) {
                amazonTabBtn.click();
            }

            const fileInput = await waitForElement('#fileInput', 8000);
            if (!fileInput) {
                console.warn('[AMZ Bridge] #fileInput not found on cropper page.');
                return;
            }

            const file = new File([payload.buffer], payload.filename, { type: 'application/pdf' });
            const dt = new DataTransfer();
            dt.items.add(file);
            fileInput.files = dt.files;
            fileInput.dispatchEvent(new Event('change', { bubbles: true }));

            // Wait until PDF parsing & cropping finishes (printBtn becomes enabled!)
            const printBtn = await waitForElement('#printBtn', 8000);
            if (!printBtn) return;

            const ready = await waitForCondition(() => !printBtn.disabled, 90000, 350);
            if (!ready) return;

            // Apply custom crop height if user chose something other than 100%
            const slider = document.getElementById('cropHeightSlider');
            const heightVal = document.getElementById('heightVal');
            if (slider && payload.cropPercent && payload.cropPercent !== 100) {
                slider.value = String(payload.cropPercent);
                if (heightVal) heightVal.textContent = `${payload.cropPercent}%`;
                slider.dispatchEvent(new Event('change', { bubbles: true }));
                await new Promise((r) => setTimeout(r, 1200));
            }

            if (payload.autoPrint) {
                setTimeout(() => {
                    if (!printBtn.disabled) printBtn.click();
                }, 400);
            }
        } catch (err) {
            console.error('[AMZ Bridge] File input fallback failed:', err);
        }
    }

    function deliverToPage(payload) {
        if (!payload) return;

        // Keep a copy in case the live GitHub Pages site doesn't have the new message listener yet
        const fallbackCopy = {
            filename: payload.filename,
            autoPrint: payload.autoPrint,
            cropPercent: payload.cropPercent,
            buffer: payload.buffer.slice(0)
        };

        if (pageHasNativeReceiver) {
            const buffer = payload.buffer;
            window.postMessage(
                {
                    type: 'AMZ_EXTENSION_LOAD_PDF',
                    filename: payload.filename,
                    autoPrint: payload.autoPrint,
                    cropPercent: payload.cropPercent,
                    buffer
                },
                window.location.origin,
                [buffer]
            );
            return;
        }

        // Send via postMessage first; if no AMZ_CROPPER_ACK within 700ms, inject directly via #fileInput!
        let acked = false;
        const onAck = (event) => {
            if (event.source !== window || event.origin !== window.location.origin) return;
            if (event.data && event.data.type === 'AMZ_CROPPER_ACK') {
                acked = true;
                pageHasNativeReceiver = true;
                window.removeEventListener('message', onAck);
                if (ackTimer) {
                    clearTimeout(ackTimer);
                    ackTimer = null;
                }
            }
        };
        window.addEventListener('message', onAck);

        const buffer = payload.buffer;
        window.postMessage(
            {
                type: 'AMZ_EXTENSION_LOAD_PDF',
                filename: payload.filename,
                autoPrint: payload.autoPrint,
                cropPercent: payload.cropPercent,
                buffer
            },
            window.location.origin,
            [buffer]
        );

        ackTimer = setTimeout(() => {
            window.removeEventListener('message', onAck);
            if (!acked) {
                injectViaFileInputFallback(fallbackCopy);
            }
        }, 700);
    }

    function announceConnected() {
        window.postMessage(
            {
                type: 'AMZ_EXTENSION_CONNECTED',
                version: '1.1.0'
            },
            window.location.origin
        );
    }

    function requestPendingPdf() {
        if (inFlight) return;
        inFlight = true;

        try {
            const port = chrome.runtime.connect({ name: 'amz-pdf-download' });
            let meta = null;
            let chunks = [];
            let receivedBytes = 0;

            port.onMessage.addListener((msg) => {
                if (msg.type === 'NO_PENDING_PDF' || msg.type === 'PDF_DOWNLOAD_ERROR') {
                    inFlight = false;
                    port.disconnect();
                    return;
                }

                if (msg.type === 'PDF_DOWNLOAD_START') {
                    meta = {
                        filename: msg.filename,
                        size: msg.size,
                        autoPrint: Boolean(msg.autoPrint),
                        cropPercent: Number(msg.cropPercent) || 100
                    };
                    chunks = [];
                    receivedBytes = 0;
                } else if (msg.type === 'PDF_DOWNLOAD_CHUNK') {
                    const bytes = base64ToUint8(msg.data);
                    chunks.push(bytes);
                    receivedBytes += bytes.byteLength;
                } else if (msg.type === 'PDF_DOWNLOAD_END') {
                    const combined = concatUint8Arrays(chunks, receivedBytes);
                    chunks = [];
                    inFlight = false;
                    port.disconnect();

                    const payload = {
                        filename: meta ? meta.filename : `Amazon_EasyShip_${Date.now()}.pdf`,
                        autoPrint: meta ? meta.autoPrint : true,
                        cropPercent: meta ? meta.cropPercent : 100,
                        buffer: combined.buffer
                    };

                    if (pageReady) {
                        deliverToPage(payload);
                    } else {
                        queuedPayload = payload;
                    }
                }
            });

            port.onDisconnect.addListener(() => {
                inFlight = false;
            });

            port.postMessage({ type: 'REQUEST_PENDING_PDF' });
        } catch (_) {
            inFlight = false;
        }
    }

    // Wait for page handshake
    window.addEventListener('message', (event) => {
        if (event.source !== window || event.origin !== window.location.origin) return;
        const data = event.data;
        if (!data || data.type !== 'AMZ_CROPPER_READY') return;

        pageReady = true;
        pageHasNativeReceiver = true;
        announceConnected();

        if (queuedPayload) {
            const p = queuedPayload;
            queuedPayload = null;
            deliverToPage(p);
        } else {
            requestPendingPdf();
        }
    });

    // Listen for push notifications when this tab is already open
    chrome.runtime.onMessage.addListener((msg) => {
        if (msg.type === 'DELIVER_PENDING_PDF') {
            requestPendingPdf();
        }
    });

    // Initial check (also works on already-published GitHub Pages without AMZ_CROPPER_READY)
    announceConnected();
    setTimeout(() => {
        if (!pageReady) {
            pageReady = true;
        }
        requestPendingPdf();
    }, 650);
})();
