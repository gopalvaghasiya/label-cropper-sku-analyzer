// Passive PDF interceptor running in MAIN world on sellercentral.amazon.in
// Never blocks or modifies Amazon's own requests/downloads — only clones and forwards valid PDFs.

(() => {
    if (window.__amzEasyShipPdfInterceptorInstalled) return;
    window.__amzEasyShipPdfInterceptorInstalled = true;

    const MIN_PDF_BYTES = 1024; // Ignore tiny empty/stub responses
    const MAX_PDF_BYTES = 80 * 1024 * 1024; // 80 MB safety cap
    const recentHashes = new Map(); // Avoid duplicate capture of the same download

    function isPdfBytes(bytes) {
        if (!bytes || bytes.byteLength < 5) return false;
        // ASCII "%PDF-"
        return (
            bytes[0] === 0x25 &&
            bytes[1] === 0x50 &&
            bytes[2] === 0x44 &&
            bytes[3] === 0x46 &&
            bytes[4] === 0x2d
        );
    }

    function computeSimpleSignature(bytes) {
        const len = bytes.byteLength;
        let h = len >>> 0;
        const step = Math.max(1, Math.floor(len / 64));
        for (let i = 0; i < len; i += step) {
            h = ((h * 31) + bytes[i]) >>> 0;
        }
        return `${len}_${h.toString(16)}`;
    }

    function sanitizeFilename(name) {
        const raw = (name || '').trim().split(/[\\/]/).pop() || '';
        const cleaned = raw.replace(/[^a-zA-Z0-9._ -]/g, '_');
        if (!cleaned) return `Amazon_EasyShip_Labels_${Date.now()}.pdf`;
        return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned}.pdf`;
    }

    function emitCapturedPdf(arrayBuffer, filename, source) {
        try {
            if (!arrayBuffer || arrayBuffer.byteLength < MIN_PDF_BYTES || arrayBuffer.byteLength > MAX_PDF_BYTES) {
                return;
            }
            const bytes = new Uint8Array(arrayBuffer);
            if (!isPdfBytes(bytes)) return;

            const sig = computeSimpleSignature(bytes);
            const now = Date.now();
            const lastSeen = recentHashes.get(sig);
            if (lastSeen && now - lastSeen < 5000) {
                return; // Skip duplicate trigger within 5 seconds
            }
            recentHashes.set(sig, now);

            // Prune stale signatures
            if (recentHashes.size > 20) {
                for (const [k, t] of recentHashes.entries()) {
                    if (now - t > 15000) recentHashes.delete(k);
                }
            }

            const copy = bytes.slice(0).buffer;
            window.postMessage(
                {
                    type: 'AMZ_ES_PDF_CAPTURED',
                    filename: sanitizeFilename(filename),
                    size: copy.byteLength,
                    source,
                    buffer: copy
                },
                window.location.origin,
                [copy]
            );
        } catch (err) {
            // Silently ignore so Seller Central is never disrupted
        }
    }

    function extractFilenameFromHeaders(headers, fallbackUrl) {
        try {
            const disp = headers && headers.get ? headers.get('content-disposition') : '';
            if (disp) {
                const utfMatch = disp.match(/filename\*=UTF-8''([^;]+)/i);
                if (utfMatch && utfMatch[1]) return decodeURIComponent(utfMatch[1].replace(/['"]/g, ''));
                const asciiMatch = disp.match(/filename="?([^";]+)"?/i);
                if (asciiMatch && asciiMatch[1]) return asciiMatch[1];
            }
        } catch (_) {}

        try {
            if (fallbackUrl && /^https?:/i.test(fallbackUrl)) {
                const u = new URL(fallbackUrl);
                const last = u.pathname.split('/').pop();
                if (last && last.toLowerCase().includes('.pdf')) return decodeURIComponent(last);
            }
        } catch (_) {}

        return `Amazon_EasyShip_Labels_${new Date().toISOString().slice(0, 10)}.pdf`;
    }

    // 1. Observe fetch() PDF responses passively
    const originalFetch = window.fetch;
    if (typeof originalFetch === 'function') {
        window.fetch = async function (...args) {
            const response = await originalFetch.apply(this, args);
            try {
                const contentType = (response.headers.get('content-type') || '').toLowerCase();
                const url = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || response.url || '';
                const looksPdf = contentType.includes('application/pdf') || /\.pdf(\?|$)/i.test(url);

                if (looksPdf && response.ok && response.body) {
                    const clone = response.clone();
                    const filename = extractFilenameFromHeaders(response.headers, url);
                    clone.arrayBuffer().then((buf) => emitCapturedPdf(buf, filename, 'fetch')).catch(() => {});
                }
            } catch (_) {}
            return response;
        };
    }

    // 2. Observe XMLHttpRequest PDF responses passively
    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url, ...rest) {
        this.__amzPdfUrl = typeof url === 'string' ? url : '';
        return originalOpen.call(this, method, url, ...rest);
    };
    XMLHttpRequest.prototype.send = function (...args) {
        this.addEventListener('load', () => {
            try {
                if (this.status < 200 || this.status >= 300) return;
                const ct = (this.getResponseHeader('content-type') || '').toLowerCase();
                const looksPdf = ct.includes('application/pdf') || /\.pdf(\?|$)/i.test(this.__amzPdfUrl || '');
                if (!looksPdf) return;

                const disp = this.getResponseHeader('content-disposition') || '';
                const pseudoHeaders = { get: (k) => (k.toLowerCase() === 'content-disposition' ? disp : '') };
                const filename = extractFilenameFromHeaders(pseudoHeaders, this.__amzPdfUrl);

                if (this.responseType === 'arraybuffer' && this.response instanceof ArrayBuffer) {
                    emitCapturedPdf(this.response.slice(0), filename, 'xhr');
                } else if (this.responseType === 'blob' && this.response instanceof Blob) {
                    this.response.arrayBuffer().then((buf) => emitCapturedPdf(buf, filename, 'xhr')).catch(() => {});
                }
            } catch (_) {}
        });
        return originalSend.apply(this, args);
    };

    // 3. Observe <a download href="blob:..."> clicks (reads blob before revocation)
    const originalAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (...args) {
        try {
            const href = this.href || '';
            const downloadName = this.getAttribute('download') || '';
            if (href.startsWith('blob:') && (downloadName.toLowerCase().endsWith('.pdf') || !downloadName)) {
                originalFetch.call(window, href)
                    .then((res) => res.arrayBuffer())
                    .then((buf) => emitCapturedPdf(buf, downloadName || `Amazon_EasyShip_${Date.now()}.pdf`, 'anchor-blob'))
                    .catch(() => {});
            }
        } catch (_) {}
        return originalAnchorClick.apply(this, args);
    };

    // 4. Observe window.open('blob:...') used when Seller Central opens printable PDFs in a new tab
    const originalWindowOpen = window.open;
    if (typeof originalWindowOpen === 'function') {
        window.open = function (url, ...rest) {
            try {
                if (typeof url === 'string' && url.startsWith('blob:')) {
                    originalFetch.call(window, url)
                        .then((res) => res.arrayBuffer())
                        .then((buf) => emitCapturedPdf(buf, `Amazon_EasyShip_${Date.now()}.pdf`, 'window-open'))
                        .catch(() => {});
                }
            } catch (_) {}
            return originalWindowOpen.call(window, url, ...rest);
        };
    }
})();
