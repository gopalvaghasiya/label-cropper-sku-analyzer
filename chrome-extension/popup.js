const PRESET_LIVE = 'https://gopalvaghasiya.github.io/label-cropper-sku-analyzer/#amazon';
const PRESET_LOCAL = 'http://localhost/Amzone_SKUwise_Report_And_Crop/#amazon';

const statusPill = document.getElementById('statusPill');
const pdfInfo = document.getElementById('pdfInfo');
const liveFlowMsg = document.getElementById('liveFlowMsg');
const oneClickBtn = document.getElementById('oneClickBtn');
const stopFlowBtn = document.getElementById('stopFlowBtn');
const sendBtn = document.getElementById('sendBtn');
const openOrdersBtn = document.getElementById('openOrdersBtn');
const openCropperBtn = document.getElementById('openCropperBtn');
const clearBtn = document.getElementById('clearBtn');

const onlyNewOrdersToggle = document.getElementById('onlyNewOrdersToggle');
const printedCountLabel = document.getElementById('printedCountLabel');
const clearPrintedBtn = document.getElementById('clearPrintedBtn');
const autoSendToggle = document.getElementById('autoSendToggle');
const autoPrintToggle = document.getElementById('autoPrintToggle');
const cropPercentSlider = document.getElementById('cropPercentSlider');
const cropValLabel = document.getElementById('cropValLabel');
const targetPreset = document.getElementById('targetPreset');
const customUrlInput = document.getElementById('customUrlInput');
const savedToast = document.getElementById('savedToast');

let toastTimer = null;

function formatBytes(bytes) {
    if (!bytes) return '0 KB';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTime(ts) {
    try {
        return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (_) {
        return '';
    }
}

function showSavedToast(msg = 'Settings saved ✓') {
    savedToast.textContent = msg;
    savedToast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => savedToast.classList.remove('show'), 1800);
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
}

function renderPdfStatus(latestPdf) {
    if (latestPdf && latestPdf.filename) {
        pdfInfo.classList.add('has-file');
        pdfInfo.innerHTML = `
            <div class="file-name">📄 ${escapeHtml(latestPdf.filename)}</div>
            <div class="file-meta">${formatBytes(latestPdf.size)} • Captured at ${formatTime(latestPdf.capturedAt)}</div>
        `;
        sendBtn.disabled = false;
        clearBtn.style.display = 'flex';
        statusPill.textContent = 'PDF Ready';
        statusPill.classList.add('ready');
    } else {
        pdfInfo.classList.remove('has-file');
        pdfInfo.innerHTML = `<div class="empty-msg">No PDF captured yet. Open Amazon Easy Ship Orders and download/print labels.</div>`;
        sendBtn.disabled = true;
        clearBtn.style.display = 'none';
        statusPill.textContent = 'Waiting';
        statusPill.classList.remove('ready');
    }
}

function renderSettings(settings) {
    if (onlyNewOrdersToggle) onlyNewOrdersToggle.checked = settings.onlyNewOrders !== false;
    autoSendToggle.checked = Boolean(settings.autoSend);
    autoPrintToggle.checked = Boolean(settings.autoPrint);
    cropPercentSlider.value = settings.cropPercent || 100;
    cropValLabel.textContent = `${cropPercentSlider.value}%`;

    const url = settings.cropperUrl || PRESET_LIVE;
    if (url === PRESET_LIVE) {
        targetPreset.value = PRESET_LIVE;
        customUrlInput.style.display = 'none';
    } else if (url === PRESET_LOCAL) {
        targetPreset.value = PRESET_LOCAL;
        customUrlInput.style.display = 'none';
    } else {
        targetPreset.value = 'custom';
        customUrlInput.style.display = 'block';
        customUrlInput.value = url;
    }
}

function saveSettings() {
    const cropperUrl =
        targetPreset.value === 'custom'
            ? (customUrlInput.value.trim() || PRESET_LIVE)
            : targetPreset.value;

    const settings = {
        cropperUrl,
        autoSend: autoSendToggle.checked,
        autoPrint: autoPrintToggle.checked,
        cropPercent: parseInt(cropPercentSlider.value, 10) || 100,
        onlyNewOrders: onlyNewOrdersToggle ? onlyNewOrdersToggle.checked : true
    };

    chrome.runtime.sendMessage({ type: 'SAVE_SETTINGS', settings }, (res) => {
        if (res && res.ok) showSavedToast();
    });
}

function renderFlowStatus(autoFlow) {
    // Always keep button clickable so user can start/restart cleanly from Step 1 anytime!
    oneClickBtn.disabled = false;
    if (autoFlow && autoFlow.active) {
        oneClickBtn.innerHTML = '<span>↻</span> Restart from Step 1 (Today’s Labels)';
        stopFlowBtn.style.display = 'flex';
        statusPill.textContent = 'Running';
        statusPill.classList.add('ready');
        if (liveFlowMsg) {
            liveFlowMsg.style.display = 'block';
            liveFlowMsg.textContent = `🔄 ${autoFlow.statusMessage || 'Running workflow...'}`;
        }
    } else {
        oneClickBtn.innerHTML = '<span>🚀</span> 1-Click: Today’s Labels → Print';
        stopFlowBtn.style.display = 'none';
        if (liveFlowMsg) liveFlowMsg.style.display = 'none';
    }
}

function renderPrintedCount(count) {
    if (!printedCountLabel) return;
    const n = Number(count) || 0;
    printedCountLabel.textContent = `Printed history: ${n} order${n === 1 ? '' : 's'}`;
}

function loadStatus() {
    chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (res) => {
        if (!res || !res.ok) return;
        renderSettings(res.settings);
        renderPdfStatus(res.latestPdf);
        renderFlowStatus(res.autoFlow);
        renderPrintedCount(res.printedCount);
    });
}

oneClickBtn.addEventListener('click', () => {
    oneClickBtn.disabled = true;
    oneClickBtn.innerHTML = '<span>⏳</span> Starting...';
    chrome.runtime.sendMessage({ type: 'START_AUTO_FLOW' }, () => window.close());
});

stopFlowBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'STOP_AUTO_FLOW' }, () => renderFlowStatus(null));
});

sendBtn.addEventListener('click', () => {
    sendBtn.disabled = true;
    sendBtn.innerHTML = '<span>⏳</span> Opening Cropper...';
    chrome.runtime.sendMessage({ type: 'SEND_LATEST_TO_CROPPER' }, (res) => {
        if (res && res.ok) {
            window.close();
        } else {
            sendBtn.disabled = false;
            sendBtn.innerHTML = '<span>⚡</span> Re-send Captured PDF to Cropper';
            showSavedToast((res && res.error) || 'Could not send PDF');
        }
    });
});

openOrdersBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'OPEN_EASY_SHIP_ORDERS' }, () => window.close());
});

openCropperBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'OPEN_CROPPER_APP' }, () => window.close());
});

clearBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'CLEAR_CAPTURED' }, () => renderPdfStatus(null));
});

if (onlyNewOrdersToggle) onlyNewOrdersToggle.addEventListener('change', saveSettings);
if (clearPrintedBtn) {
    clearPrintedBtn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ type: 'CLEAR_PRINTED_ORDERS' }, (res) => {
            if (res && res.ok) {
                renderPrintedCount(0);
                showSavedToast('Printed history cleared ✓');
            }
        });
    });
}
autoSendToggle.addEventListener('change', saveSettings);
autoPrintToggle.addEventListener('change', saveSettings);

cropPercentSlider.addEventListener('input', () => {
    cropValLabel.textContent = `${cropPercentSlider.value}%`;
});
cropPercentSlider.addEventListener('change', saveSettings);

targetPreset.addEventListener('change', () => {
    if (targetPreset.value === 'custom') {
        customUrlInput.style.display = 'block';
        customUrlInput.focus();
    } else {
        customUrlInput.style.display = 'none';
        saveSettings();
    }
});

customUrlInput.addEventListener('change', saveSettings);

loadStatus();
