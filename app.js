// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

// Standard 4x6 inch Thermal Label Dimensions in PDF points (4in x 72pt = 288, 6in x 72pt = 432)
const THERMAL_4X6_WIDTH = 288;
const THERMAL_4X6_HEIGHT = 432;

// =========================================================================
// TAB NAVIGATION & ROUTING CONTROLLER
// =========================================================================
// =========================================================================
// TAB NAVIGATION & ROUTING CONTROLLER
// =========================================================================
const tabBtnHome = document.getElementById('tabBtnHome');
const tabBtnAmazon = document.getElementById('tabBtnAmazon');
const tabBtnMeesho = document.getElementById('tabBtnMeesho');
const tabBtnFlipkart = document.getElementById('tabBtnFlipkart');
const tabBtnBarcode = document.getElementById('tabBtnBarcode');

const homePortal = document.getElementById('homePortal');
const amazonPortal = document.getElementById('amazonPortal');
const meeshoPortal = document.getElementById('meeshoPortal');
const flipkartPortal = document.getElementById('flipkartPortal');
const barcodePortal = document.getElementById('barcodePortal');

function setActiveTab(tabName, updateHash = true) {
    [tabBtnHome, tabBtnAmazon, tabBtnMeesho, tabBtnFlipkart, tabBtnBarcode].forEach(btn => btn && btn.classList.remove('active'));
    [homePortal, amazonPortal, meeshoPortal, flipkartPortal, barcodePortal].forEach(portal => portal && portal.classList.remove('active'));
    document.body.classList.remove('meesho-active', 'flipkart-active', 'barcode-active');

    if (tabName === 'barcode') {
        if (tabBtnBarcode) tabBtnBarcode.classList.add('active');
        if (barcodePortal) barcodePortal.classList.add('active');
        document.body.classList.add('barcode-active');
        if (updateHash) window.location.hash = 'barcode';
    } else if (tabName === 'meesho') {
        if (tabBtnMeesho) tabBtnMeesho.classList.add('active');
        if (meeshoPortal) meeshoPortal.classList.add('active');
        document.body.classList.add('meesho-active');
        if (updateHash) window.location.hash = 'meesho';
    } else if (tabName === 'flipkart') {
        if (tabBtnFlipkart) tabBtnFlipkart.classList.add('active');
        if (flipkartPortal) flipkartPortal.classList.add('active');
        document.body.classList.add('flipkart-active');
        if (updateHash) window.location.hash = 'flipkart';
    } else if (tabName === 'amazon') {
        if (tabBtnAmazon) tabBtnAmazon.classList.add('active');
        if (amazonPortal) amazonPortal.classList.add('active');
        if (updateHash) window.location.hash = 'amazon';
    } else {
        // Default to Home Hub
        if (tabBtnHome) tabBtnHome.classList.add('active');
        if (homePortal) homePortal.classList.add('active');
        if (updateHash) window.location.hash = 'home';
    }
}

if (tabBtnHome) tabBtnHome.addEventListener('click', () => setActiveTab('home'));
if (tabBtnAmazon) tabBtnAmazon.addEventListener('click', () => setActiveTab('amazon'));
if (tabBtnMeesho) tabBtnMeesho.addEventListener('click', () => setActiveTab('meesho'));
if (tabBtnFlipkart) tabBtnFlipkart.addEventListener('click', () => setActiveTab('flipkart'));
if (tabBtnBarcode) tabBtnBarcode.addEventListener('click', () => setActiveTab('barcode'));

// Quick Launch Button Handlers from Home Hub
document.addEventListener('click', (e) => {
    const launchBtn = e.target.closest('[data-launch]');
    if (launchBtn) {
        e.preventDefault();
        const targetPortal = launchBtn.getAttribute('data-launch');
        if (targetPortal) {
            setActiveTab(targetPortal);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }
});

// "View More / Read More" SEO Guide Accordion Expanders
document.addEventListener('click', (e) => {
    const viewMoreBtn = e.target.closest('.view-more-btn');
    if (viewMoreBtn) {
        e.preventDefault();
        const targetId = viewMoreBtn.getAttribute('data-target');
        const targetContent = document.getElementById(targetId);
        const textSpan = viewMoreBtn.querySelector('.view-more-text');

        if (!targetContent) return;

        const isCurrentlyCollapsed = targetContent.classList.contains('collapsed');
        if (isCurrentlyCollapsed) {
            targetContent.classList.remove('collapsed');
            targetContent.classList.add('expanded');
            viewMoreBtn.classList.add('active');
            if (textSpan) textSpan.textContent = 'Show Less';
        } else {
            targetContent.classList.remove('expanded');
            targetContent.classList.add('collapsed');
            viewMoreBtn.classList.remove('active');
            if (textSpan) textSpan.textContent = 'Read Full Guide';
        }
    }
});

// Initial Tab Routing based on URL hash
window.addEventListener('DOMContentLoaded', () => {
    const hash = window.location.hash.toLowerCase().replace('#', '');
    if (hash === 'barcode') {
        setActiveTab('barcode', false);
    } else if (hash === 'meesho') {
        setActiveTab('meesho', false);
    } else if (hash === 'flipkart') {
        setActiveTab('flipkart', false);
    } else if (hash === 'amazon') {
        setActiveTab('amazon', false);
    } else {
        setActiveTab('home', false);
    }
});

window.addEventListener('hashchange', () => {
    const hash = window.location.hash.toLowerCase().replace('#', '');
    if (hash === 'barcode') {
        setActiveTab('barcode', false);
    } else if (hash === 'meesho') {
        setActiveTab('meesho', false);
    } else if (hash === 'flipkart') {
        setActiveTab('flipkart', false);
    } else if (hash === 'amazon') {
        setActiveTab('amazon', false);
    } else if (hash === 'home') {
        setActiveTab('home', false);
    }
});


// =========================================================================
// SHARED UTILITIES & MODAL CONTROLS
// =========================================================================
const customerModal = document.getElementById('customerModal');
const modalTitle = document.getElementById('modalTitle');
const customerList = document.getElementById('customerList');
const closeModal = document.getElementById('closeModal');

if (closeModal && customerModal) {
    closeModal.addEventListener('click', hideModal);
    customerModal.addEventListener('click', (e) => {
        if (e.target === customerModal) hideModal();
    });
}

function showCustomerModal(sku, skuDataMap, portalName = 'SKU') {
    const item = skuDataMap[sku];
    if (!item || !item.customers || item.customers.length === 0) return;
    
    modalTitle.textContent = `${portalName}: ${sku}`;
    customerList.innerHTML = '';
    
    item.customers.forEach(cust => {
        const li = document.createElement('li');
        li.className = 'customer-item';
        li.innerHTML = `
            <span class="customer-name">${cust.name || 'Customer'}</span>
            <span class="order-id-badge">${cust.orderId || 'Order'}</span>
        `;
        customerList.appendChild(li);
    });
    
    customerModal.classList.add('active');
}

function hideModal() {
    if (customerModal) customerModal.classList.remove('active');
}

// Group PDF.js text items into lines based on Y coordinate
function getLinesFromItems(items) {
    const tolerance = 5;
    const rows = [];
    for (const item of items) {
        if (!item.str.trim()) continue;
        const y = item.transform[5];
        const x = item.transform[4];
        let added = false;
        for (const row of rows) {
            if (Math.abs(row.y - y) < tolerance) {
                row.items.push({ text: item.str, x });
                added = true;
                break;
            }
        }
        if (!added) {
            rows.push({ y, items: [{ text: item.str, x }] });
        }
    }
    
    rows.sort((a, b) => b.y - a.y);
    
    const lineStrings = [];
    for (const row of rows) {
        row.items.sort((a, b) => a.x - b.x);
        lineStrings.push(row.items.map(it => it.text).join(" "));
    }
    return lineStrings;
}

// Render previews to grid
async function renderPreviewsToContainer(pdfBytes, containerElement, labelType = 'Shipping Label', sizeTag = '4x6 Thermal') {
    containerElement.innerHTML = '';
    const loadingTask = pdfjsLib.getDocument({ data: pdfBytes });
    const pdf = await loadingTask.promise;
    
    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        
        const card = document.createElement('div');
        card.className = 'preview-card';
        
        const canvasWrapper = document.createElement('div');
        canvasWrapper.className = 'preview-canvas-wrapper';
        
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        
        const viewport = page.getViewport({ scale: 1.5 });
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        
        canvasWrapper.appendChild(canvas);
        card.appendChild(canvasWrapper);
        
        const info = document.createElement('div');
        info.className = 'preview-info';
        info.innerHTML = `
            <span>${labelType} (${sizeTag})</span>
            <span class="page-number">Page ${i}</span>
        `;
        card.appendChild(info);
        containerElement.appendChild(card);
        
        const renderContext = {
            canvasContext: context,
            viewport: viewport
        };
        await page.render(renderContext).promise;
    }
}

// Direct print helper
function printPDFBytes(pdfBytes) {
    if (!pdfBytes) return;
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.src = url;
    
    document.body.appendChild(iframe);
    
    iframe.onload = () => {
        setTimeout(() => {
            try {
                iframe.contentWindow.focus();
                iframe.contentWindow.print();
            } catch (e) {
                console.error('Iframe print error, falling back to window.open', e);
                const printWin = window.open(url, '_blank');
                if (printWin) {
                    printWin.focus();
                    printWin.print();
                }
            }
            setTimeout(() => {
                if (document.body.contains(iframe)) {
                    document.body.removeChild(iframe);
                }
                URL.revokeObjectURL(url);
            }, 60000);
        }, 300);
    };
}


// =========================================================================
// AMAZON PORTAL MODULE (4x6 Thermal Format)
// =========================================================================
const AmazonPortal = (() => {
    let currentPdfBytes = null;
    let cleanLabelPdfBytes = null;
    let croppedPdfBytes = null;
    let skuData = {};

    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    const statusBadge = document.getElementById('statusBadge');
    const statusText = document.getElementById('statusText');
    const cropHeightSlider = document.getElementById('cropHeightSlider');
    const heightVal = document.getElementById('heightVal');
    const downloadBtn = document.getElementById('downloadBtn');
    const printBtn = document.getElementById('printBtn');
    const resetBtn = document.getElementById('resetBtn');
    const searchBar = document.getElementById('searchBar');
    const reportTableBody = document.getElementById('reportTableBody');
    const previewGrid = document.getElementById('previewGrid');

    function init() {
        if (!dropZone) return;

        dropZone.addEventListener('click', () => fileInput.click());
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        });
        dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
            const files = e.dataTransfer.files;
            if (files.length > 0 && files[0].type === 'application/pdf') {
                handleFile(files[0]);
            } else {
                alert('Please drop a valid Amazon PDF file.');
            }
        });

        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                handleFile(e.target.files[0]);
            }
        });

        resetBtn.addEventListener('click', reset);

        cropHeightSlider.addEventListener('input', (e) => {
            heightVal.textContent = e.target.value + '%';
        });

        cropHeightSlider.addEventListener('change', async (e) => {
            if (!cleanLabelPdfBytes) return;
            showLoading('Cropping Amazon labels to 4x6 thermal format...');
            try {
                const cropVal = parseInt(e.target.value, 10);
                croppedPdfBytes = await cropAmazonPDF(cleanLabelPdfBytes.slice(0), cropVal);
                await renderPreviewsToContainer(croppedPdfBytes.slice(0), previewGrid, 'Amazon 4x6 Sticker');
                showSuccess('4x6 Thermal labels updated successfully!');
            } catch (err) {
                console.error(err);
                showSuccess('Error adjusting crop height.');
            }
        });

        downloadBtn.addEventListener('click', () => {
            const pdfToDownload = croppedPdfBytes || cleanLabelPdfBytes;
            if (!pdfToDownload) return;
            const blob = new Blob([pdfToDownload], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'Amazon_4x6_Thermal_Labels.pdf';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        });

        printBtn.addEventListener('click', () => {
            printPDFBytes(croppedPdfBytes || cleanLabelPdfBytes);
        });

        searchBar.addEventListener('input', () => {
            renderTable(skuData, searchBar.value.trim());
        });
    }

    async function cropAmazonPDF(pdfBytes, cropPercentage) {
        const srcDoc = await PDFLib.PDFDocument.load(pdfBytes);
        const newDoc = await PDFLib.PDFDocument.create();
        const pages = srcDoc.getPages();
        
        for (let i = 0; i < pages.length; i++) {
            const srcPage = pages[i];
            const { width, height } = srcPage.getSize();
            const keepRatio = cropPercentage / 100;
            const cropH = height * keepRatio;
            const cropY = height * (1 - keepRatio);
            
            const embeddedPage = await newDoc.embedPage(srcPage, {
                left: 0,
                bottom: cropY,
                right: width,
                top: height
            });
            
            const newPage = newDoc.addPage([THERMAL_4X6_WIDTH, THERMAL_4X6_HEIGHT]);
            const margin = 4;
            const availW = THERMAL_4X6_WIDTH - (margin * 2);
            const availH = THERMAL_4X6_HEIGHT - (margin * 2);
            
            const scale = Math.min(availW / width, availH / cropH);
            const drawW = width * scale;
            const drawH = cropH * scale;
            const drawX = margin + (availW - drawW) / 2;
            const drawY = THERMAL_4X6_HEIGHT - margin - drawH;
            
            newPage.drawPage(embeddedPage, {
                x: drawX,
                y: drawY,
                width: drawW,
                height: drawH
            });
        }
        
        return await newDoc.save();
    }

    async function handleFile(file, options = {}) {
        reset();
        const cropPercent = Number.isFinite(Number(options.cropPercent))
            ? Math.min(100, Math.max(30, parseInt(options.cropPercent, 10)))
            : 100;
        const autoPrint = Boolean(options.autoPrint);
        showLoading(options.source === 'extension' ? 'Received Amazon Easy Ship PDF from extension...' : 'Reading Amazon PDF file...');
        
        try {
            const arrayBuffer = await file.arrayBuffer();
            currentPdfBytes = new Uint8Array(arrayBuffer);
            
            showLoading('Analyzing pages & compiling SKU report...');
            const parsed = await parsePDF(currentPdfBytes.slice(0));
            skuData = parsed.skuMap;
            
            renderTable(skuData);
            
            showLoading('Filtering out invoices & formatting 4x6 thermal labels...');
            
            const labelPageDetails = parsed.labelPageIndexes.map(labelIdx => {
                const invoiceIdx = labelIdx + 1;
                const skus = parsed.invoicePageSkus[invoiceIdx] || [];
                const skuSortKey = skus.map(s => s.sku).sort().join(", ") || "";
                return {
                    labelPageIndex: labelIdx,
                    skuSortKey: skuSortKey
                };
            });
            
            labelPageDetails.sort((a, b) => a.skuSortKey.localeCompare(b.skuSortKey));
            const sortedLabelPageIndexes = labelPageDetails.map(item => item.labelPageIndex);
            
            cleanLabelPdfBytes = await extractLabelPages(currentPdfBytes.slice(0), sortedLabelPageIndexes, parsed.invoicePageSkus);
            croppedPdfBytes = await cropAmazonPDF(cleanLabelPdfBytes.slice(0), cropPercent);
            cropHeightSlider.value = cropPercent;
            heightVal.textContent = cropPercent + '%';
            
            showLoading('Generating 4x6 thermal previews...');
            await renderPreviewsToContainer(croppedPdfBytes.slice(0), previewGrid, 'Amazon 4x6 Sticker');
            
            cropHeightSlider.disabled = false;
            downloadBtn.disabled = false;
            printBtn.disabled = false;
            resetBtn.disabled = false;
            searchBar.disabled = false;
            
            const labelCount = parsed.labelPageIndexes.length;
            if (autoPrint && labelCount > 0) {
                showSuccess(`Processed ${labelCount} Amazon 4x6 label${labelCount !== 1 ? 's' : ''} — opening Print Preview...`);
                setTimeout(() => {
                    printPDFBytes(croppedPdfBytes || cleanLabelPdfBytes);
                }, 250);
            } else {
                showSuccess(`Processed ${labelCount} Amazon 4x6 label${labelCount !== 1 ? 's' : ''} and ${Object.keys(skuData).length} unique SKU types!`);
            }
        } catch (err) {
            console.error(err);
            showError('Error: ' + err.message);
        }
    }

    async function parsePDF(pdfData) {
        const loadingTask = pdfjsLib.getDocument({ data: pdfData });
        const pdf = await loadingTask.promise;
        const numPages = pdf.numPages;
        
        const labelPageIndexes = [];
        const skuMap = {};
        const invoicePageSkus = {};
        
        for (let i = 1; i <= numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const lines = getLinesFromItems(textContent.items);
            const fullText = lines.join('\n');
            const fullTextLower = fullText.toLowerCase();
            
            const isInvoice = fullTextLower.includes('tax invoice') || 
                              fullTextLower.includes('invoice number') || 
                              fullTextLower.includes('billing address') || 
                              fullTextLower.includes('triplicate for supplier') ||
                              fullTextLower.includes('authorized signatory');
                              
            if (!isInvoice) {
                labelPageIndexes.push(i - 1);
            } else {
                const orderIdRegex = /(\d{3})\s*-\s*(\d{7})\s*-\s*(\d{7})/;
                const orderIdMatch = fullText.match(orderIdRegex);
                const orderId = orderIdMatch ? `${orderIdMatch[1]}-${orderIdMatch[2]}-${orderIdMatch[3]}` : 'Unknown Order ID';
                
                let customerName = 'Unknown Customer';
                const rightColumnItems = textContent.items.filter(item => item.transform[4] > 280);
                const rightColumnLines = getLinesFromItems(rightColumnItems);
                
                for (let j = 0; j < rightColumnLines.length; j++) {
                    const lineClean = rightColumnLines[j].toLowerCase().replace(/\s+/g, '');
                    if (lineClean.includes('billingaddress') || lineClean.includes('shippingaddress')) {
                        if (j + 1 < rightColumnLines.length) {
                            customerName = rightColumnLines[j + 1].trim();
                            break;
                        }
                    }
                }
                
                const rawFullText = textContent.items.map(it => it.str).join(" ");
                const skuRegex = /[B0-9][A-Z0-9]{9}\s*\(\s*([^)]+)\s*\)/gi;
                const skusFound = [];
                let match;
                while ((match = skuRegex.exec(rawFullText)) !== null) {
                    skusFound.push(match[1].trim());
                }
                
                const qtyRegex = /(?:₹|Rs\.?)\s*[0-9.,]+\s+(\d+)\s+(?:₹|Rs\.?)\s*[0-9.,]+/gi;
                const qtysFound = [];
                while ((match = qtyRegex.exec(fullText)) !== null) {
                    qtysFound.push(parseInt(match[1], 10));
                }
                
                const pageSkus = [];
                for (let j = 0; j < skusFound.length; j++) {
                    const sku = skusFound[j];
                    const qty = qtysFound[j] !== undefined ? qtysFound[j] : 1;
                    
                    pageSkus.push({ sku, qty });
                    
                    if (!skuMap[sku]) {
                        skuMap[sku] = { qty: 0, orders: 0, customers: [] };
                    }
                    skuMap[sku].qty += qty;
                    skuMap[sku].orders += 1;
                    skuMap[sku].customers.push({ name: customerName, orderId: orderId });
                }
                invoicePageSkus[i - 1] = pageSkus;
            }
        }
        
        return { labelPageIndexes, skuMap, invoicePageSkus };
    }

    async function extractLabelPages(pdfBytes, pageIndexes, invoicePageSkus) {
        const srcDoc = await PDFLib.PDFDocument.load(pdfBytes);
        const newDoc = await PDFLib.PDFDocument.create();
        
        const boldFont = await newDoc.embedFont(PDFLib.StandardFonts.HelveticaBold);
        const copiedPages = await newDoc.copyPages(srcDoc, pageIndexes);
        
        for (let idx = 0; idx < copiedPages.length; idx++) {
            const page = copiedPages[idx];
            const labelPageIndex = pageIndexes[idx];
            const invoicePageIndex = labelPageIndex + 1;
            
            const skus = invoicePageSkus[invoicePageIndex];
            if (skus && skus.length > 0) {
                const skuText = skus.map(s => `${s.sku} (x${s.qty})`).join(", ");
                const { width, height } = page.getSize();
                const boxY = height * 0.195;
                page.drawRectangle({
                    x: 40,
                    y: boxY,
                    width: width - 80,
                    height: 30,
                    color: PDFLib.rgb(1, 1, 1),
                });
                
                page.drawText(`SKU: ${skuText}`, {
                    x: 45,
                    y: boxY + 8,
                    size: 18,
                    font: boldFont,
                    color: PDFLib.rgb(0, 0, 0),
                });
            }
            newDoc.addPage(page);
        }
        return await newDoc.save();
    }

    function renderTable(data, filterQuery = '') {
        reportTableBody.innerHTML = '';
        const query = filterQuery.toLowerCase();
        
        let totalQty = 0;
        let totalOrders = 0;
        let skuCount = 0;
        
        const sortedSkus = Object.keys(data).sort();
        
        for (const sku of sortedSkus) {
            if (query && !sku.toLowerCase().includes(query)) continue;
            
            const item = data[sku];
            totalQty += item.qty;
            totalOrders += item.orders;
            skuCount++;
            
            const row = document.createElement('tr');
            row.innerHTML = `
                <td class="sku-cell" data-sku="${sku}">${sku}</td>
                <td class="qty-cell">${item.qty}</td>
                <td>${item.orders}</td>
            `;
            
            row.querySelector('.sku-cell').addEventListener('click', (e) => {
                const selectedSku = e.target.getAttribute('data-sku');
                showCustomerModal(selectedSku, skuData, 'Amazon Customers for SKU');
            });
            
            reportTableBody.appendChild(row);
        }
        
        if (skuCount > 0) {
            const totalRow = document.createElement('tr');
            totalRow.className = 'total-row';
            totalRow.innerHTML = `
                <td>TOTAL</td>
                <td class="qty-cell">${totalQty}</td>
                <td>${totalOrders}</td>
            `;
            reportTableBody.appendChild(totalRow);
        } else {
            reportTableBody.innerHTML = `
                <tr>
                    <td colspan="3">
                        <div class="empty-state">
                            <div class="empty-state-icon">🔍</div>
                            <div>No Amazon SKUs match search.</div>
                        </div>
                    </td>
                </tr>
            `;
        }
    }

    function showLoading(text) {
        statusBadge.style.display = 'flex';
        statusBadge.className = 'status-badge loading';
        statusText.textContent = text;
    }

    function showSuccess(text) {
        statusBadge.style.display = 'flex';
        statusBadge.className = 'status-badge success';
        statusText.textContent = text;
    }

    function showError(text) {
        statusBadge.style.display = 'flex';
        statusBadge.style.background = 'rgba(239, 68, 68, 0.1)';
        statusBadge.style.borderColor = 'rgba(239, 68, 68, 0.2)';
        statusBadge.style.color = 'var(--danger)';
        statusText.textContent = text;
    }

    function reset() {
        currentPdfBytes = null;
        cleanLabelPdfBytes = null;
        croppedPdfBytes = null;
        skuData = {};
        
        fileInput.value = '';
        statusBadge.style.display = 'none';
        cropHeightSlider.disabled = true;
        cropHeightSlider.value = 100;
        heightVal.textContent = '100%';
        downloadBtn.disabled = true;
        printBtn.disabled = true;
        resetBtn.disabled = true;
        searchBar.disabled = true;
        searchBar.value = '';
        
        reportTableBody.innerHTML = `
            <tr>
                <td colspan="3">
                    <div class="empty-state">
                        <div class="empty-state-icon">📊</div>
                        <div>Upload an Amazon PDF to view the SKU reports here</div>
                    </div>
                </td>
            </tr>
        `;
        
        previewGrid.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1; width: 100%;">
                <div class="empty-state-icon">👁️</div>
                <div>Page previews will be generated here</div>
            </div>
        `;
    }

    return { init, reset, handleFile };
})();


// =========================================================================
// MEESHO PORTAL MODULE (Smart Thermal Label Cropper & SKU Analyzer)
// =========================================================================
const MeeshoPortal = (() => {
    let currentPdfBytes = null;
    let croppedPdfBytes = null;
    let skuData = {};
    let pageLabelBoxes = [];

    const meeshoDropZone = document.getElementById('meeshoDropZone');
    const meeshoFileInput = document.getElementById('meeshoFileInput');
    const meeshoStatusBadge = document.getElementById('meeshoStatusBadge');
    const meeshoStatusText = document.getElementById('meeshoStatusText');
    const meeshoAutoCropCheck = document.getElementById('meeshoAutoCropCheck');
    const meeshoThermalSizeSelect = document.getElementById('meeshoThermalSizeSelect');
    const meeshoThermalSizeBadge = document.getElementById('meeshoThermalSizeBadge');
    const meeshoOrientationSelect = document.getElementById('meeshoOrientationSelect');
    const meeshoCropHeightSlider = document.getElementById('meeshoCropHeightSlider');
    const meeshoHeightVal = document.getElementById('meeshoHeightVal');
    const meeshoDownloadBtn = document.getElementById('meeshoDownloadBtn');
    const meeshoPrintBtn = document.getElementById('meeshoPrintBtn');
    const meeshoResetBtn = document.getElementById('meeshoResetBtn');
    const meeshoSearchBar = document.getElementById('meeshoSearchBar');
    const meeshoReportTableBody = document.getElementById('meeshoReportTableBody');
    const meeshoPreviewGrid = document.getElementById('meeshoPreviewGrid');

    const THERMAL_SIZE_LABELS = {
        '4x6': { badge: '4×6 in', previewTag: '4x6 Thermal', fileTag: '4x6_Thermal' },
        '4x4': { badge: '4×4 in', previewTag: '4x4 Thermal', fileTag: '4x4_Thermal' },
        'fit4w': { badge: '4″ Auto', previewTag: '4" Auto Thermal', fileTag: '4in_Auto_Thermal' }
    };

    function getThermalConfig() {
        const sizeMode = meeshoThermalSizeSelect ? meeshoThermalSizeSelect.value : '4x6';
        const orientationMode = meeshoOrientationSelect ? meeshoOrientationSelect.value : 'auto';
        const autoCrop = meeshoAutoCropCheck ? meeshoAutoCropCheck.checked : true;
        const cropPercent = parseInt(meeshoCropHeightSlider.value, 10) || 100;
        return { sizeMode, orientationMode, autoCrop, cropPercent };
    }

    function updateThermalSizeBadge() {
        const cfg = getThermalConfig();
        const meta = THERMAL_SIZE_LABELS[cfg.sizeMode] || THERMAL_SIZE_LABELS['4x6'];
        if (meeshoThermalSizeBadge) meeshoThermalSizeBadge.textContent = meta.badge;
    }

    async function reCropAndRender() {
        if (!currentPdfBytes) return;
        const cfg = getThermalConfig();
        const meta = THERMAL_SIZE_LABELS[cfg.sizeMode] || THERMAL_SIZE_LABELS['4x6'];
        showLoading(`Formatting Meesho labels to ${meta.badge} thermal size...`);
        try {
            croppedPdfBytes = await cropMeeshoToThermal(currentPdfBytes.slice(0), pageLabelBoxes, cfg);
            await renderPreviewsToContainer(croppedPdfBytes.slice(0), meeshoPreviewGrid, 'Meesho Sticker', meta.previewTag);
            showSuccess(`Meesho ${meta.badge} thermal labels updated successfully!`);
        } catch (err) {
            console.error(err);
            showError('Error formatting Meesho labels: ' + err.message);
        }
    }

    function init() {
        if (!meeshoDropZone) return;

        meeshoDropZone.addEventListener('click', () => meeshoFileInput.click());
        meeshoDropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            meeshoDropZone.classList.add('dragover');
        });
        meeshoDropZone.addEventListener('dragleave', () => meeshoDropZone.classList.remove('dragover'));
        meeshoDropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            meeshoDropZone.classList.remove('dragover');
            const files = e.dataTransfer.files;
            if (files.length > 0 && (files[0].type === 'application/pdf' || files[0].name.toLowerCase().endsWith('.pdf'))) {
                handleFile(files[0]);
            } else {
                alert('Please drop a valid Meesho PDF file.');
            }
        });

        meeshoFileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                handleFile(e.target.files[0]);
            }
        });

        meeshoResetBtn.addEventListener('click', reset);

        if (meeshoAutoCropCheck) {
            meeshoAutoCropCheck.addEventListener('change', reCropAndRender);
        }

        if (meeshoThermalSizeSelect) {
            meeshoThermalSizeSelect.addEventListener('change', () => {
                updateThermalSizeBadge();
                reCropAndRender();
            });
        }

        if (meeshoOrientationSelect) {
            meeshoOrientationSelect.addEventListener('change', reCropAndRender);
        }

        meeshoCropHeightSlider.addEventListener('input', (e) => {
            meeshoHeightVal.textContent = e.target.value + '%';
        });

        meeshoCropHeightSlider.addEventListener('change', reCropAndRender);

        meeshoDownloadBtn.addEventListener('click', () => {
            if (!croppedPdfBytes) return;
            const cfg = getThermalConfig();
            const meta = THERMAL_SIZE_LABELS[cfg.sizeMode] || THERMAL_SIZE_LABELS['4x6'];
            const blob = new Blob([croppedPdfBytes], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Meesho_${meta.fileTag}_Labels.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        });

        meeshoPrintBtn.addEventListener('click', () => {
            printPDFBytes(croppedPdfBytes);
        });

        meeshoSearchBar.addEventListener('input', () => {
            renderTable(skuData, meeshoSearchBar.value.trim());
        });

        updateThermalSizeBadge();
    }

    /**
     * Inspects a single Meesho PDF page in visual viewport coordinates to:
     * 1) Locate any bottom Tax Invoice / Fold Here boundary,
     * 2) Render and pixel-scan the shipping label region to strip outer white margins and detached cut-lines,
     * 3) Map visual coordinates back to PDF user-space while preserving page rotation.
     */
    async function detectMeeshoLabelBox(page, textContent, scanCanvas) {
        const viewport = page.getViewport({ scale: 1.0 });
        const viewW = viewport.width;
        const viewH = viewport.height;
        const pageRotation = ((page.rotate || 0) % 360 + 360) % 360;

        // Project text items into visual top-down coordinates (y = 0 at top)
        const visItems = [];
        for (const item of textContent.items) {
            const str = item.str ? item.str.trim() : '';
            if (!str) continue;
            const tx = item.transform[4];
            const ty = item.transform[5];
            const w = item.width || 0;
            const h = item.height || 10;
            const [x1, y1] = viewport.convertToViewportPoint(tx, ty);
            const [x2, y2] = viewport.convertToViewportPoint(tx + w, ty + h);
            visItems.push({
                str,
                vxLeft: Math.min(x1, x2),
                vxRight: Math.max(x1, x2),
                vyTop: Math.min(y1, y2),
                vyBottom: Math.max(y1, y2)
            });
        }

        const visLines = [];
        for (const it of visItems) {
            let row = visLines.find(r => Math.abs(r.vyTop - it.vyTop) <= 5);
            if (row) {
                row.items.push(it);
                row.vyTop = Math.min(row.vyTop, it.vyTop);
                row.vyBottom = Math.max(row.vyBottom, it.vyBottom);
            } else {
                visLines.push({ vyTop: it.vyTop, vyBottom: it.vyBottom, items: [it] });
            }
        }
        visLines.sort((a, b) => a.vyTop - b.vyTop);
        for (const row of visLines) {
            row.items.sort((a, b) => a.vxLeft - b.vxLeft);
            row.text = row.items.map(it => it.str).join(' ');
        }

        // Detect Tax Invoice / cut-line below the shipping label
        let invoiceStartVy = null;
        for (const row of visLines) {
            if (row.vyTop >= viewH * 0.22) {
                if (/\bTAX\s*INVOICE\b|Original\s*For\s*Recipient|\bBill\s*of\s*Supply\b|\bFold\s*Here\b/i.test(row.text)) {
                    invoiceStartVy = invoiceStartVy === null ? row.vyTop : Math.min(invoiceStartVy, row.vyTop);
                }
            }
        }
        if (invoiceStartVy === null && viewH > 550) {
            for (const row of visLines) {
                if (row.vyTop >= viewH * 0.32 && /\bInvoice\s*(?:No|Number|Date)\b/i.test(row.text)) {
                    invoiceStartVy = row.vyTop;
                    break;
                }
            }
        }

        const canvasW = Math.max(1, Math.round(viewW));
        const canvasH = Math.max(1, Math.round(viewH));
        scanCanvas.width = canvasW;
        scanCanvas.height = canvasH;
        const ctx = scanCanvas.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvasW, canvasH);
        await page.render({ canvasContext: ctx, viewport }).promise;

        const scanMaxY = invoiceStartVy !== null
            ? Math.max(20, Math.min(canvasH, Math.floor(invoiceStartVy - 2)))
            : canvasH;

        const imgData = ctx.getImageData(0, 0, canvasW, scanMaxY).data;
        const rowInk = new Uint32Array(scanMaxY);
        for (let y = 0; y < scanMaxY; y++) {
            let count = 0;
            const rowOffset = y * canvasW * 4;
            for (let x = 0; x < canvasW; x++) {
                const idx = rowOffset + x * 4;
                if (imgData[idx] < 238 || imgData[idx + 1] < 238 || imgData[idx + 2] < 238) {
                    count++;
                }
            }
            rowInk[y] = count;
        }

        let visTop = -1;
        let visBottom = -1;
        for (let y = 0; y < scanMaxY; y++) {
            if (rowInk[y] >= 2) {
                visTop = y;
                break;
            }
        }
        for (let y = scanMaxY - 1; y >= 0; y--) {
            if (rowInk[y] >= 2) {
                visBottom = y;
                break;
            }
        }

        // When a Tax Invoice is present below, jump upwards past any invoice box border
        // and any detached dashed cut-line to find the true bottom of the shipping label.
        if (invoiceStartVy !== null && visTop !== -1 && visBottom > visTop + 20) {
            // If ink reaches right down to scanMaxY (e.g. side borders of the Tax Invoice box),
            // scan upwards to find the white gap above the Tax Invoice box.
            if (visBottom >= scanMaxY - 3) {
                const topSearchLimit = Math.max(visTop + 20, Math.floor(invoiceStartVy - 95));
                let y = visBottom;
                let whiteRun = 0;
                while (y >= topSearchLimit) {
                    if (rowInk[y] === 0) {
                        whiteRun++;
                        if (whiteRun >= 5) {
                            while (y > topSearchLimit && rowInk[y - 1] === 0) {
                                y--;
                            }
                            if (y - 1 > visTop + 20) {
                                visBottom = y - 1;
                            }
                            break;
                        }
                    } else {
                        whiteRun = 0;
                    }
                    y--;
                }
            }

            // Strip up to 2 detached thin lines (e.g. dashed cut-line) separated by >= 5px white gaps
            for (let pass = 0; pass < 2; pass++) {
                let b = visBottom;
                let bandHeight = 0;
                while (b > visTop && rowInk[b] >= 1) {
                    bandHeight++;
                    b--;
                }
                if (bandHeight > 0 && bandHeight <= 6) {
                    let gap = 0;
                    let g = b;
                    while (g > visTop && rowInk[g] === 0) {
                        gap++;
                        g--;
                    }
                    if (gap >= 5 && g > visTop + 20) {
                        visBottom = g;
                        continue;
                    }
                }
                break;
            }
        }

        let visLeft = -1;
        let visRight = -1;
        if (visTop !== -1 && visBottom > visTop) {
            for (let x = 0; x < canvasW; x++) {
                let count = 0;
                for (let y = visTop; y <= visBottom; y++) {
                    const idx = (y * canvasW + x) * 4;
                    if (imgData[idx] < 238 || imgData[idx + 1] < 238 || imgData[idx + 2] < 238) {
                        count++;
                        if (count >= 2) break;
                    }
                }
                if (count >= 2) {
                    visLeft = x;
                    break;
                }
            }
            for (let x = canvasW - 1; x >= 0; x--) {
                let count = 0;
                for (let y = visTop; y <= visBottom; y++) {
                    const idx = (y * canvasW + x) * 4;
                    if (imgData[idx] < 238 || imgData[idx + 1] < 238 || imgData[idx + 2] < 238) {
                        count++;
                        if (count >= 2) break;
                    }
                }
                if (count >= 2) {
                    visRight = x + 1;
                    break;
                }
            }
        }

        if (visTop === -1 || visBottom <= visTop + 10 || visLeft === -1 || visRight <= visLeft + 10) {
            visLeft = 0;
            visTop = 0;
            visRight = viewW;
            visBottom = scanMaxY;
        } else {
            const pad = 4;
            visLeft = Math.max(0, visLeft - pad);
            visTop = Math.max(0, visTop - pad);
            visRight = Math.min(viewW, visRight + pad);
            visBottom = Math.min(scanMaxY, visBottom + pad);
        }

        return {
            viewW,
            viewH,
            pageRotation,
            visLeft,
            visTop,
            visRight,
            visBottom,
            hasInvoice: invoiceStartVy !== null,
            toPdfPoint: (vx, vy) => viewport.convertToPdfPoint(vx, vy)
        };
    }

    async function cropMeeshoToThermal(pdfBytes, boxes = [], config = {}) {
        const {
            sizeMode = '4x6',
            orientationMode = 'auto',
            autoCrop = true,
            cropPercent = 100
        } = config;

        const srcDoc = await PDFLib.PDFDocument.load(pdfBytes);
        const newDoc = await PDFLib.PDFDocument.create();
        const pages = srcDoc.getPages();
        const margin = 4;

        for (let i = 0; i < pages.length; i++) {
            const srcPage = pages[i];
            const mb = srcPage.getMediaBox();
            const box = boxes && boxes[i] ? boxes[i] : null;
            const keepRatio = Math.max(0.1, Math.min(1.0, (cropPercent || 100) / 100));

            let visLeft, visTop, visRight, visBottom, pageRotation;
            let pdfLeft, pdfBottom, pdfRight, pdfTop;

            if (box) {
                pageRotation = box.pageRotation || 0;
                if (autoCrop) {
                    visLeft = box.visLeft;
                    visTop = box.visTop;
                    visRight = box.visRight;
                    visBottom = visTop + (box.visBottom - visTop) * keepRatio;
                } else {
                    visLeft = 0;
                    visTop = 0;
                    visRight = box.viewW;
                    visBottom = box.viewH * keepRatio;
                }
                const [p1x, p1y] = box.toPdfPoint(visLeft, visTop);
                const [p2x, p2y] = box.toPdfPoint(visRight, visBottom);
                pdfLeft = Math.min(p1x, p2x);
                pdfRight = Math.max(p1x, p2x);
                pdfBottom = Math.min(p1y, p2y);
                pdfTop = Math.max(p1y, p2y);
            } else {
                const { width, height } = srcPage.getSize();
                pageRotation = ((srcPage.getRotation().angle || 0) % 360 + 360) % 360;
                visLeft = 0;
                visTop = 0;
                visRight = width;
                visBottom = height * keepRatio;
                pdfLeft = mb.x;
                pdfRight = mb.x + width;
                pdfTop = mb.y + height;
                pdfBottom = mb.y + height * (1 - keepRatio);
            }

            // Clamp safely inside source page MediaBox
            const left = Math.max(mb.x, Math.min(mb.x + mb.width - 10, pdfLeft));
            const right = Math.min(mb.x + mb.width, Math.max(left + 10, pdfRight));
            const bottom = Math.max(mb.y, Math.min(mb.y + mb.height - 10, pdfBottom));
            const top = Math.min(mb.y + mb.height, Math.max(bottom + 10, pdfTop));

            const unrotW = Math.max(10, right - left);
            const unrotH = Math.max(10, top - bottom);
            const visW = Math.max(10, visRight - visLeft);
            const visH = Math.max(10, visBottom - visTop);

            let extraCcwDeg = 0;
            if (orientationMode === 'auto') {
                if (sizeMode === '4x6' && visW > visH * 1.15) {
                    extraCcwDeg = 270; // 90 deg clockwise so wide landscape label fills 4x6 roll
                }
            } else {
                extraCcwDeg = ((parseInt(orientationMode, 10) || 0) % 360 + 360) % 360;
            }

            const totalCcwDeg = ((360 - pageRotation) + extraCcwDeg) % 360;
            const isSwappedTotal = totalCcwDeg === 90 || totalCcwDeg === 270;
            const rotW = isSwappedTotal ? unrotH : unrotW;
            const rotH = isSwappedTotal ? unrotW : unrotH;

            let targetW = THERMAL_4X6_WIDTH;
            let targetH = THERMAL_4X6_HEIGHT;
            if (sizeMode === '4x4') {
                targetW = THERMAL_4X6_WIDTH;
                targetH = THERMAL_4X6_WIDTH;
            } else if (sizeMode === 'fit4w') {
                const availW = THERMAL_4X6_WIDTH - (margin * 2);
                targetW = THERMAL_4X6_WIDTH;
                targetH = Math.max(72, Math.round(availW * (rotH / rotW) + (margin * 2)));
            }

            const availW = Math.max(10, targetW - (margin * 2));
            const availH = Math.max(10, targetH - (margin * 2));
            const scale = Math.min(availW / rotW, availH / rotH);

            const drawW = unrotW * scale;
            const drawH = unrotH * scale;
            const boxW = rotW * scale;
            const boxH = rotH * scale;
            const boxX = margin + (availW - boxW) / 2;
            const boxY = margin + (availH - boxH) / 2;

            let drawX = boxX;
            let drawY = boxY;
            if (totalCcwDeg === 90) {
                drawX = boxX + boxW;
                drawY = boxY;
            } else if (totalCcwDeg === 180) {
                drawX = boxX + boxW;
                drawY = boxY + boxH;
            } else if (totalCcwDeg === 270) {
                drawX = boxX;
                drawY = boxY + boxH;
            }

            const embeddedPage = await newDoc.embedPage(srcPage, { left, bottom, right, top });
            const newPage = newDoc.addPage([targetW, targetH]);
            newPage.drawPage(embeddedPage, {
                x: drawX,
                y: drawY,
                width: drawW,
                height: drawH,
                rotate: PDFLib.degrees(totalCcwDeg)
            });
        }

        return await newDoc.save();
    }

    async function handleFile(file) {
        reset();
        showLoading('Reading Meesho PDF file...');
        
        try {
            const arrayBuffer = await file.arrayBuffer();
            const rawPdfBytes = new Uint8Array(arrayBuffer);
            
            showLoading('Detecting label bounds, removing invoices & compiling SKU picklist...');
            const parsed = await parseMeeshoPDF(rawPdfBytes.slice(0));
            skuData = parsed.skuMap;
            
            renderTable(skuData);
            
            showLoading('Sorting Meesho labels by SKU...');
            
            const pageDetails = parsed.pageSkusList.map((item, idx) => ({
                pageIndex: idx,
                skuKey: (item.skus && item.skus.length > 0) ? item.skus[0].sku : `PAGE_${idx}`,
                box: parsed.pageBoxes[idx]
            }));
            
            pageDetails.sort((a, b) => a.skuKey.localeCompare(b.skuKey));
            const sortedPageIndexes = pageDetails.map(p => p.pageIndex);
            pageLabelBoxes = pageDetails.map(p => p.box);
            
            const srcDoc = await PDFLib.PDFDocument.load(rawPdfBytes.slice(0));
            const sortedDoc = await PDFLib.PDFDocument.create();
            const copiedPages = await sortedDoc.copyPages(srcDoc, sortedPageIndexes);
            for (const p of copiedPages) {
                sortedDoc.addPage(p);
            }
            currentPdfBytes = await sortedDoc.save();

            const cfg = getThermalConfig();
            const meta = THERMAL_SIZE_LABELS[cfg.sizeMode] || THERMAL_SIZE_LABELS['4x6'];
            showLoading(`Cropping & fitting Meesho labels onto ${meta.badge} thermal format...`);
            croppedPdfBytes = await cropMeeshoToThermal(currentPdfBytes.slice(0), pageLabelBoxes, cfg);
            
            showLoading(`Generating Meesho ${meta.badge} previews...`);
            await renderPreviewsToContainer(croppedPdfBytes.slice(0), meeshoPreviewGrid, 'Meesho Sticker', meta.previewTag);
            
            meeshoCropHeightSlider.disabled = false;
            meeshoDownloadBtn.disabled = false;
            meeshoPrintBtn.disabled = false;
            meeshoResetBtn.disabled = false;
            meeshoSearchBar.disabled = false;
            
            const totalLabels = parsed.pageSkusList.length;
            const invoicesRemoved = pageLabelBoxes.filter(b => b && b.hasInvoice).length;
            const invoiceNote = invoicesRemoved > 0 ? ` (${invoicesRemoved} tax invoice${invoicesRemoved !== 1 ? 's' : ''} auto-removed)` : ' (margins auto-trimmed)';
            showSuccess(`Processed ${totalLabels} Meesho ${meta.badge} label${totalLabels !== 1 ? 's' : ''}${invoiceNote} and ${Object.keys(skuData).length} unique SKU types!`);
        } catch (err) {
            console.error(err);
            showError('Error: ' + err.message);
        }
    }

    async function parseMeeshoPDF(pdfData) {
        const loadingTask = pdfjsLib.getDocument({ data: pdfData });
        const pdf = await loadingTask.promise;
        const numPages = pdf.numPages;
        
        const skuMap = {};
        const pageSkusList = [];
        const pageBoxes = [];
        const scanCanvas = document.createElement('canvas');
        
        for (let i = 1; i <= numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const lines = getLinesFromItems(textContent.items);
            const fullText = lines.join('\n');

            const box = await detectMeeshoLabelBox(page, textContent, scanCanvas);
            pageBoxes.push(box);
            
            let orderId = `MEESHO_${i}`;
            const subOrderMatch = fullText.match(/(?:sub[\s_-]*order(?:\s*no|\s*id|\s*#)?|order\s*id|order\s*no)[\s:]*([A-Za-z0-9_-]+)/i);
            if (subOrderMatch) {
                orderId = subOrderMatch[1].trim();
            } else {
                const numericOrderIdMatch = fullText.match(/\b(\d{9,12}_\d+)\b/);
                if (numericOrderIdMatch) {
                    orderId = numericOrderIdMatch[1];
                }
            }
            
            let customerName = 'Customer';
            const shipToMatch = fullText.match(/(?:ship\s*to|deliver\s*to|customer\s*name|buyer)[\s:]*([^\n\r,]+)/i);
            if (shipToMatch && shipToMatch[1].trim()) {
                customerName = shipToMatch[1].trim();
            } else {
                for (let j = 0; j < lines.length; j++) {
                    const l = lines[j].toLowerCase();
                    if (l.includes('delivery address') || l.includes('shipping address') || l.includes('customer address')) {
                        if (j + 1 < lines.length) {
                            customerName = lines[j + 1].trim();
                            break;
                        }
                    }
                }
            }
            
            const pageSkus = [];
            const skuRegexA = /(?:seller\s*sku|sku\s*code|sku\s*id|sku)[\s:#-]+([^\n\r,;()]+)/gi;
            let match;
            while ((match = skuRegexA.exec(fullText)) !== null) {
                let skuCandidate = match[1].trim();
                skuCandidate = skuCandidate.replace(/(?:qty|quantity|size|color|var).*/i, '').trim();
                if (skuCandidate && skuCandidate.length > 1 && !skuCandidate.toLowerCase().includes('invoice')) {
                    pageSkus.push(skuCandidate);
                }
            }

            // Fallback for Meesho Product Details table format: "SKU  Size  Qty  Color  Order No."
            let tableQty = null;
            if (pageSkus.length === 0) {
                for (let j = 0; j < lines.length; j++) {
                    if (/\bSKU\b/i.test(lines[j]) && /\bQty\b/i.test(lines[j])) {
                        for (let k = j + 1; k < Math.min(lines.length, j + 8); k++) {
                            const rowLine = lines[k].trim();
                            if (!rowLine || /tax\s*invoice|fold\s*here|total|if\s*undelivered/i.test(rowLine)) break;
                            const rowMatch = rowLine.match(/^(.+?)\s+(?:Free\s*Size|XXS|XS|S|M|L|XL|XXL|XXXL|\d{1,3}XL|\d{1,2})\s+(\d+)\b/i);
                            if (rowMatch && rowMatch[1].trim()) {
                                pageSkus.push(rowMatch[1].trim());
                                tableQty = parseInt(rowMatch[2], 10) || 1;
                            } else {
                                const firstToken = rowLine.split(/\s+/)[0];
                                if (firstToken && firstToken.length > 1 && !/^(free|size|qty|color|order)$/i.test(firstToken)) {
                                    pageSkus.push(firstToken);
                                }
                            }
                        }
                        break;
                    }
                }
            }
            
            if (pageSkus.length === 0) {
                const prodMatch = fullText.match(/(?:product\s*name|product|item\s*name|item\s*description)[\s:#-]+([^\n\r,;]+)/i);
                if (prodMatch && prodMatch[1].trim()) {
                    pageSkus.push(prodMatch[1].trim());
                }
            }
            
            if (pageSkus.length === 0) {
                pageSkus.push(`Meesho Order Item (Page ${i})`);
            }
            
            let qty = tableQty || 1;
            if (!tableQty) {
                const qtyMatch = fullText.match(/(?:qty|quantity|units?)[\s:#-]+(\d+)/i);
                if (qtyMatch) {
                    qty = parseInt(qtyMatch[1], 10) || 1;
                }
            }
            
            const uniquePageSkus = [...new Set(pageSkus)];
            const recordedPageSkus = [];
            
            uniquePageSkus.forEach(sku => {
                recordedPageSkus.push({ sku, qty });
                if (!skuMap[sku]) {
                    skuMap[sku] = { qty: 0, orders: 0, customers: [] };
                }
                skuMap[sku].qty += qty;
                skuMap[sku].orders += 1;
                skuMap[sku].customers.push({ name: customerName, orderId: orderId });
            });
            
            pageSkusList.push({
                pageIndex: i - 1,
                skus: recordedPageSkus,
                customer: customerName,
                orderId: orderId
            });
        }
        
        return { skuMap, pageSkusList, pageBoxes };
    }

    function renderTable(data, filterQuery = '') {
        meeshoReportTableBody.innerHTML = '';
        const query = filterQuery.toLowerCase();
        
        let totalQty = 0;
        let totalOrders = 0;
        let skuCount = 0;
        
        const sortedSkus = Object.keys(data).sort();
        
        for (const sku of sortedSkus) {
            if (query && !sku.toLowerCase().includes(query)) continue;
            
            const item = data[sku];
            totalQty += item.qty;
            totalOrders += item.orders;
            skuCount++;
            
            const row = document.createElement('tr');
            row.innerHTML = `
                <td class="sku-cell" data-sku="${sku}">${sku}</td>
                <td class="qty-cell">${item.qty}</td>
                <td>${item.orders}</td>
            `;
            
            row.querySelector('.sku-cell').addEventListener('click', (e) => {
                const selectedSku = e.target.getAttribute('data-sku');
                showCustomerModal(selectedSku, skuData, 'Meesho Customers for SKU');
            });
            
            meeshoReportTableBody.appendChild(row);
        }
        
        if (skuCount > 0) {
            const totalRow = document.createElement('tr');
            totalRow.className = 'total-row';
            totalRow.innerHTML = `
                <td>TOTAL</td>
                <td class="qty-cell">${totalQty}</td>
                <td>${totalOrders}</td>
            `;
            meeshoReportTableBody.appendChild(totalRow);
        } else {
            meeshoReportTableBody.innerHTML = `
                <tr>
                    <td colspan="3">
                        <div class="empty-state">
                            <div class="empty-state-icon">🔍</div>
                            <div>No Meesho SKUs match search.</div>
                        </div>
                    </td>
                </tr>
            `;
        }
    }

    function showLoading(text) {
        meeshoStatusBadge.removeAttribute('style');
        meeshoStatusBadge.style.display = 'flex';
        meeshoStatusBadge.className = 'status-badge loading';
        meeshoStatusText.textContent = text;
    }

    function showSuccess(text) {
        meeshoStatusBadge.removeAttribute('style');
        meeshoStatusBadge.style.display = 'flex';
        meeshoStatusBadge.className = 'status-badge success';
        meeshoStatusText.textContent = text;
    }

    function showError(text) {
        meeshoStatusBadge.className = 'status-badge';
        meeshoStatusBadge.style.display = 'flex';
        meeshoStatusBadge.style.background = 'rgba(239, 68, 68, 0.1)';
        meeshoStatusBadge.style.borderColor = 'rgba(239, 68, 68, 0.2)';
        meeshoStatusBadge.style.color = 'var(--danger)';
        meeshoStatusText.textContent = text;
    }

    function reset() {
        currentPdfBytes = null;
        croppedPdfBytes = null;
        skuData = {};
        pageLabelBoxes = [];
        
        meeshoFileInput.value = '';
        meeshoStatusBadge.removeAttribute('style');
        meeshoStatusBadge.style.display = 'none';
        meeshoCropHeightSlider.disabled = true;
        meeshoCropHeightSlider.value = 100;
        meeshoHeightVal.textContent = '100%';
        meeshoDownloadBtn.disabled = true;
        meeshoPrintBtn.disabled = true;
        meeshoResetBtn.disabled = true;
        meeshoSearchBar.disabled = true;
        meeshoSearchBar.value = '';
        
        meeshoReportTableBody.innerHTML = `
            <tr>
                <td colspan="3">
                    <div class="empty-state">
                        <div class="empty-state-icon">🛍️</div>
                        <div>Upload a Meesho PDF to view SKU summary and order picklists</div>
                    </div>
                </td>
            </tr>
        `;
        
        meeshoPreviewGrid.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1; width: 100%;">
                <div class="empty-state-icon">👁️</div>
                <div>Meesho label previews will appear here</div>
            </div>
        `;
    }

    return { init, reset };
})();


// =========================================================================
// FLIPKART & SHOPSY PORTAL MODULE (TRUE 4x6 INCH THERMAL CROPPER)
// =========================================================================
const FlipkartPortal = (() => {
    let currentPdfBytes = null;
    let croppedPdfBytes = null;
    let skuData = {};
    let pageStickerBoxes = [];

    const flipkartDropZone = document.getElementById('flipkartDropZone');
    const flipkartFileInput = document.getElementById('flipkartFileInput');
    const flipkartStatusBadge = document.getElementById('flipkartStatusBadge');
    const flipkartStatusText = document.getElementById('flipkartStatusText');
    const flipkartCropHeightSlider = document.getElementById('flipkartCropHeightSlider');
    const flipkartHeightVal = document.getElementById('flipkartHeightVal');
    const flipkartDownloadBtn = document.getElementById('flipkartDownloadBtn');
    const flipkartPrintBtn = document.getElementById('flipkartPrintBtn');
    const flipkartResetBtn = document.getElementById('flipkartResetBtn');
    const flipkartSearchBar = document.getElementById('flipkartSearchBar');
    const flipkartReportTableBody = document.getElementById('flipkartReportTableBody');
    const flipkartPreviewGrid = document.getElementById('flipkartPreviewGrid');

    function init() {
        if (!flipkartDropZone) return;

        flipkartDropZone.addEventListener('click', () => flipkartFileInput.click());
        flipkartDropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            flipkartDropZone.classList.add('dragover');
        });
        flipkartDropZone.addEventListener('dragleave', () => dropZone && dropZone.classList.remove('dragover'));
        flipkartDropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            flipkartDropZone.classList.remove('dragover');
            const files = e.dataTransfer.files;
            if (files.length > 0 && files[0].type === 'application/pdf') {
                handleFile(files[0]);
            } else {
                alert('Please drop a valid Flipkart / Shopsy PDF file.');
            }
        });

        flipkartFileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                handleFile(e.target.files[0]);
            }
        });

        flipkartResetBtn.addEventListener('click', reset);

        flipkartCropHeightSlider.addEventListener('input', (e) => {
            flipkartHeightVal.textContent = e.target.value + '%';
        });

        flipkartCropHeightSlider.addEventListener('change', async (e) => {
            if (!currentPdfBytes) return;
            showLoading('Re-cropping Flipkart stickers to 4x6 thermal format...');
            try {
                const cropVal = parseInt(e.target.value, 10);
                croppedPdfBytes = await cropFlipkartTo4x6Thermal(currentPdfBytes.slice(0), cropVal, pageStickerBoxes);
                await renderPreviewsToContainer(croppedPdfBytes.slice(0), flipkartPreviewGrid, 'Flipkart 4x6 Sticker');
                showSuccess('Flipkart 4x6 thermal stickers cropped successfully!');
            } catch (err) {
                console.error(err);
                showSuccess('Error adjusting crop height.');
            }
        });

        flipkartDownloadBtn.addEventListener('click', () => {
            if (!croppedPdfBytes) return;
            const blob = new Blob([croppedPdfBytes], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'Flipkart_4x6_Thermal_Stickers.pdf';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        });

        flipkartPrintBtn.addEventListener('click', () => {
            printPDFBytes(croppedPdfBytes);
        });

        flipkartSearchBar.addEventListener('input', () => {
            renderTable(skuData, flipkartSearchBar.value.trim());
        });
    }

    async function cropFlipkartTo4x6Thermal(pdfBytes, cropPercentage = 46, stickerBoxes = []) {
        const srcDoc = await PDFLib.PDFDocument.load(pdfBytes);
        const newDoc = await PDFLib.PDFDocument.create();
        const numPages = srcDoc.getPageCount();

        for (let i = 0; i < numPages; i++) {
            const srcPage = srcDoc.getPage(i);
            const { width: srcW, height: srcH } = srcPage.getSize();

            const userCutRatio = (cropPercentage || 46) / 100;
            let bottomY = srcH * (1 - userCutRatio);
            
            let box = {
                left: srcW * 0.165,
                right: srcW * 0.835,
                bottom: bottomY,
                top: srcH * 0.985
            };

            if (stickerBoxes && stickerBoxes[i]) {
                const auto = stickerBoxes[i];
                if (auto.minX !== undefined && auto.maxX !== undefined) {
                    box.left = auto.minX;
                    box.right = auto.maxX;
                    box.top = auto.maxY;
                    box.bottom = Math.max(bottomY, auto.minY);
                }
            }

            const cropW = Math.max(50, box.right - box.left);
            const cropH = Math.max(50, box.top - box.bottom);

            const embeddedPage = await newDoc.embedPage(srcPage, {
                left: box.left,
                bottom: box.bottom,
                right: box.right,
                top: box.top
            });

            const newPage = newDoc.addPage([THERMAL_4X6_WIDTH, THERMAL_4X6_HEIGHT]);

            const margin = 6;
            const availW = THERMAL_4X6_WIDTH - (margin * 2);
            const availH = THERMAL_4X6_HEIGHT - (margin * 2);

            const scale = Math.min(availW / cropW, availH / cropH);
            const drawW = cropW * scale;
            const drawH = cropH * scale;

            const drawX = margin + (availW - drawW) / 2;
            const drawY = margin + (availH - drawH) / 2;

            newPage.drawPage(embeddedPage, {
                x: drawX,
                y: drawY,
                width: drawW,
                height: drawH
            });
        }

        return await newDoc.save();
    }

    async function handleFile(file) {
        reset();
        showLoading('Reading Flipkart PDF file...');
        
        try {
            const arrayBuffer = await file.arrayBuffer();
            const rawPdfBytes = new Uint8Array(arrayBuffer);
            
            showLoading('Analyzing Flipkart label coordinates & SKUs...');
            const parsed = await parseFlipkartPDF(rawPdfBytes.slice(0));
            skuData = parsed.skuMap;
            pageStickerBoxes = parsed.pageBoxes;
            
            renderTable(skuData);
            
            showLoading('Sorting stickers by SKU...');
            
            const pageDetails = parsed.pageDetails.map((item, idx) => ({
                pageIndex: idx,
                skuKey: (item.skus && item.skus.length > 0) ? item.skus[0].sku : `PAGE_${idx}`,
                box: parsed.pageBoxes[idx]
            }));
            
            pageDetails.sort((a, b) => a.skuKey.localeCompare(b.skuKey));
            const sortedPageIndexes = pageDetails.map(p => p.pageIndex);
            pageStickerBoxes = pageDetails.map(p => p.box);
            
            const srcDoc = await PDFLib.PDFDocument.load(rawPdfBytes.slice(0));
            const sortedDoc = await PDFLib.PDFDocument.create();
            const copiedPages = await sortedDoc.copyPages(srcDoc, sortedPageIndexes);
            for (const p of copiedPages) {
                sortedDoc.addPage(p);
            }
            currentPdfBytes = await sortedDoc.save();
            
            showLoading('Cropping & expanding sticker to 4x6 inch thermal roll format...');
            const cropVal = parseInt(flipkartCropHeightSlider.value, 10) || 46;
            croppedPdfBytes = await cropFlipkartTo4x6Thermal(currentPdfBytes.slice(0), cropVal, pageStickerBoxes);
            
            showLoading('Generating 4x6 thermal previews...');
            await renderPreviewsToContainer(croppedPdfBytes.slice(0), flipkartPreviewGrid, 'Flipkart 4x6 Sticker');
            
            flipkartCropHeightSlider.disabled = false;
            downloadBtn.disabled = false;
            flipkartDownloadBtn.disabled = false;
            flipkartPrintBtn.disabled = false;
            flipkartResetBtn.disabled = false;
            flipkartSearchBar.disabled = false;
            
            const totalLabels = parsed.pageDetails.length;
            showSuccess(`Processed ${totalLabels} Flipkart 4x6 thermal sticker${totalLabels !== 1 ? 's' : ''} and ${Object.keys(skuData).length} unique SKU types!`);
        } catch (err) {
            console.error(err);
            showError('Error: ' + err.message);
        }
    }

    async function parseFlipkartPDF(pdfData) {
        const loadingTask = pdfjsLib.getDocument({ data: pdfData });
        const pdf = await loadingTask.promise;
        const numPages = pdf.numPages;
        
        const skuMap = {};
        const pageDetails = [];
        const pageBoxes = [];
        
        for (let i = 1; i <= numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const lines = getLinesFromItems(textContent.items);
            const fullText = lines.join('\n');
            const pageView = page.getViewport({ scale: 1.0 });
            const pageH = pageView.height;
            const pageW = pageView.width;
            
            // 1. Detect Tax Invoice header position vs Shipping label bottom markers
            let taxInvoiceTopY = null;
            let labelBottomMarkerY = null;

            textContent.items.forEach(it => {
                const str = it.str.trim();
                const y = it.transform[5];
                const h = it.height || 10;

                if (/Tax\s*Invoice|Invoice\s*No|Bill\s*of\s*Supply/i.test(str) && y >= pageH * 0.40 && y <= pageH * 0.56) {
                    if (taxInvoiceTopY === null || (y + h) > taxInvoiceTopY) {
                        taxInvoiceTopY = y + h;
                    }
                }

                if (/Not\s*for\s*resale|Printed\s*at|Ordered\s*through/i.test(str) && y >= pageH * 0.48) {
                    if (labelBottomMarkerY === null || y < labelBottomMarkerY) {
                        labelBottomMarkerY = y;
                    }
                }
            });

            let calculatedBottomY = pageH * 0.54;
            if (taxInvoiceTopY !== null) {
                calculatedBottomY = Math.max(calculatedBottomY, taxInvoiceTopY + 12);
            }
            if (labelBottomMarkerY !== null) {
                calculatedBottomY = Math.max(calculatedBottomY, labelBottomMarkerY - 6);
            }

            // 2. Isolate items that belong strictly to the top shipping label
            const labelOnlyItems = textContent.items.filter(it => {
                const y = it.transform[5];
                const x = it.transform[4];
                return y >= calculatedBottomY - 2 && it.str.trim() && x >= pageW * 0.05 && x <= pageW * 0.95;
            });

            let minX = pageW * 0.165;
            let maxX = pageW * 0.835;
            let maxY = pageH * 0.985;
            let minY = calculatedBottomY;

            if (labelOnlyItems.length > 0) {
                const xs = labelOnlyItems.map(it => it.transform[4]);
                const rightXs = labelOnlyItems.map(it => it.transform[4] + (it.width || 0));
                const topYs = labelOnlyItems.map(it => it.transform[5] + (it.height || 0));
                const ys = labelOnlyItems.map(it => it.transform[5]);

                minX = Math.max(0, Math.min(...xs) - 6);
                maxX = Math.min(pageW, Math.max(...rightXs) + 6);
                maxY = Math.min(pageH, Math.max(...topYs) + 8);
                minY = Math.max(calculatedBottomY, Math.min(...ys) - 4);
            }

            pageBoxes.push({ minX, maxX, minY, maxY });
            
            let orderId = `OD_PAGE_${i}`;
            const odMatch = fullText.match(/\b(OD\d{16,22})\b/i);
            if (odMatch) {
                orderId = odMatch[1];
            } else {
                const altOdMatch = fullText.match(/Order\s*Id[\s:]*([A-Za-z0-9_-]+)/i);
                if (altOdMatch) orderId = altOdMatch[1].trim();
            }
            
            let customerName = 'Customer';
            const nameMatch = fullText.match(/Name\s*:\s*([^,\n\r]+)/i);
            if (nameMatch && nameMatch[1].trim()) {
                customerName = nameMatch[1].trim();
            } else {
                for (let j = 0; j < lines.length; j++) {
                    const l = lines[j].toLowerCase();
                    if (l.includes('shipping/customer address') || l.includes('shipping address')) {
                        if (j + 1 < lines.length) {
                            customerName = lines[j + 1].replace(/Name\s*:/i, '').trim();
                            break;
                        }
                    }
                }
            }
            
            const pageSkus = [];
            
            for (let j = 0; j < lines.length; j++) {
                const line = lines[j];
                const skuTableMatch = line.match(/^\d+\s+([A-Za-z0-9_.-]+)\s*\|\s*(.+)/);
                if (skuTableMatch) {
                    const extractedSku = skuTableMatch[1].trim();
                    if (extractedSku && !extractedSku.toLowerCase().includes('description')) {
                        pageSkus.push(extractedSku);
                    }
                }
            }
            
            if (pageSkus.length === 0) {
                const invoiceSkuRegex = /([A-Za-z0-9_.-]{4,40})\s*\|\s*([A-Za-z0-9_.-]{4,40})/g;
                let match;
                while ((match = invoiceSkuRegex.exec(fullText)) !== null) {
                    const cand = match[1].trim();
                    if (!cand.toLowerCase().includes('hsn') && !cand.toLowerCase().includes('gst')) {
                        pageSkus.push(cand);
                    }
                }
            }
            
            if (pageSkus.length === 0) {
                const skuMatchGeneric = fullText.match(/(?:SKU\s*ID|SKU)[\s:#|]+([A-Za-z0-9_.-]+)/i);
                if (skuMatchGeneric && skuMatchGeneric[1].trim()) {
                    pageSkus.push(skuMatchGeneric[1].trim());
                }
            }
            
            if (pageSkus.length === 0) {
                pageSkus.push(`Flipkart Item (Order ${orderId})`);
            }
            
            let qty = 1;
            const totalQtyMatch = fullText.match(/TOTAL\s*QTY\s*:\s*(\d+)/i);
            if (totalQtyMatch) {
                qty = parseInt(totalQtyMatch[1], 10) || 1;
            } else {
                const qtyMatch = fullText.match(/(?:QTY|Quantity)[\s:#|]+(\d+)/i);
                if (qtyMatch) qty = parseInt(qtyMatch[1], 10) || 1;
            }
            
            const uniquePageSkus = [...new Set(pageSkus)];
            const recordedSkus = [];
            
            uniquePageSkus.forEach(sku => {
                recordedSkus.push({ sku, qty });
                if (!skuMap[sku]) {
                    skuMap[sku] = { qty: 0, orders: 0, customers: [] };
                }
                skuMap[sku].qty += qty;
                skuMap[sku].orders += 1;
                skuMap[sku].customers.push({ name: customerName, orderId: orderId });
            });
            
            pageDetails.push({
                pageIndex: i - 1,
                skus: recordedSkus,
                customer: customerName,
                orderId: orderId
            });
        }
        
        return { skuMap, pageDetails, pageBoxes };
    }

    function renderTable(data, filterQuery = '') {
        flipkartReportTableBody.innerHTML = '';
        const query = filterQuery.toLowerCase();
        
        let totalQty = 0;
        let totalOrders = 0;
        let skuCount = 0;
        
        const sortedSkus = Object.keys(data).sort();
        
        for (const sku of sortedSkus) {
            if (query && !sku.toLowerCase().includes(query)) continue;
            
            const item = data[sku];
            totalQty += item.qty;
            totalOrders += item.orders;
            skuCount++;
            
            const row = document.createElement('tr');
            row.innerHTML = `
                <td class="sku-cell" data-sku="${sku}">${sku}</td>
                <td class="qty-cell">${item.qty}</td>
                <td>${item.orders}</td>
            `;
            
            row.querySelector('.sku-cell').addEventListener('click', (e) => {
                const selectedSku = e.target.getAttribute('data-sku');
                showCustomerModal(selectedSku, skuData, 'Flipkart Customers for SKU');
            });
            
            flipkartReportTableBody.appendChild(row);
        }
        
        if (skuCount > 0) {
            const totalRow = document.createElement('tr');
            totalRow.className = 'total-row';
            totalRow.innerHTML = `
                <td>TOTAL</td>
                <td class="qty-cell">${totalQty}</td>
                <td>${totalOrders}</td>
            `;
            flipkartReportTableBody.appendChild(totalRow);
        } else {
            flipkartReportTableBody.innerHTML = `
                <tr>
                    <td colspan="3">
                        <div class="empty-state">
                            <div class="empty-state-icon">🔍</div>
                            <div>No Flipkart SKUs match search.</div>
                        </div>
                    </td>
                </tr>
            `;
        }
    }

    function showLoading(text) {
        flipkartStatusBadge.style.display = 'flex';
        flipkartStatusBadge.className = 'status-badge loading';
        flipkartStatusText.textContent = text;
    }

    function showSuccess(text) {
        flipkartStatusBadge.style.display = 'flex';
        flipkartStatusBadge.className = 'status-badge success';
        flipkartStatusText.textContent = text;
    }

    function showError(text) {
        flipkartStatusBadge.style.display = 'flex';
        flipkartStatusBadge.style.background = 'rgba(239, 68, 68, 0.1)';
        flipkartStatusBadge.style.borderColor = 'rgba(239, 68, 68, 0.2)';
        flipkartStatusBadge.style.color = 'var(--danger)';
        flipkartStatusText.textContent = text;
    }

    function reset() {
        currentPdfBytes = null;
        croppedPdfBytes = null;
        skuData = {};
        pageStickerBoxes = [];
        
        flipkartFileInput.value = '';
        flipkartStatusBadge.style.display = 'none';
        flipkartCropHeightSlider.disabled = true;
        flipkartCropHeightSlider.value = 48;
        flipkartHeightVal.textContent = '48%';
        flipkartDownloadBtn.disabled = true;
        flipkartPrintBtn.disabled = true;
        flipkartResetBtn.disabled = true;
        flipkartSearchBar.disabled = true;
        flipkartSearchBar.value = '';
        
        flipkartReportTableBody.innerHTML = `
            <tr>
                <td colspan="3">
                    <div class="empty-state">
                        <div class="empty-state-icon">🏷️</div>
                        <div>Upload a Flipkart/Shopsy PDF to view SKU dispatch summary</div>
                    </div>
                </td>
            </tr>
        `;
        
        flipkartPreviewGrid.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1; width: 100%;">
                <div class="empty-state-icon">👁️</div>
                <div>Flipkart 4x6 thermal sticker previews will appear here</div>
            </div>
        `;
    }

    return { init, reset };
})();


// =========================================================================
// PRIVACY & TERMS MODAL HANDLERS
// =========================================================================
const privacyBtn = document.getElementById('privacyBtn');
const privacyModal = document.getElementById('privacyModal');
const closePrivacyModal = document.getElementById('closePrivacyModal');

const termsBtn = document.getElementById('termsBtn');
const termsModal = document.getElementById('termsModal');
const closeTermsModal = document.getElementById('closeTermsModal');

if (privacyBtn && privacyModal && closePrivacyModal) {
    privacyBtn.addEventListener('click', () => privacyModal.classList.add('active'));
    closePrivacyModal.addEventListener('click', () => privacyModal.classList.remove('active'));
    privacyModal.addEventListener('click', (e) => {
        if (e.target === privacyModal) privacyModal.classList.remove('active');
    });
}

if (termsBtn && termsModal && closeTermsModal) {
    termsBtn.addEventListener('click', () => termsModal.classList.add('active'));
    closeTermsModal.addEventListener('click', () => termsModal.classList.remove('active'));
    termsModal.addEventListener('click', (e) => {
        if (e.target === termsModal) termsModal.classList.remove('active');
    });
}


// =========================================================================
// PRODUCT BARCODE STICKER PORTAL MODULE (MULTI-PDF MERGE & THERMAL CROPPER)
// =========================================================================
const BarcodePortal = (() => {
    // State
    let uploadedFiles = []; // Array of { id, file, name, size, bytes, numPages }
    let mergedThermalPdfBytes = null;
    let extractedStickers = []; // Array of { fileId, fileName, pageIndex, cropBox, srcPageW, srcPageH, barcode, title, condition }
    let skuData = {}; // barcode -> { barcode, title, condition, qty, files: Set }
    let isProcessing = false;

    // Standard Points Conversion: 1 mm = 72 / 25.4 pt = 2.83464567 pt
    const MM_TO_PT = 72 / 25.4;

    const THERMAL_PRESETS = {
        '50x25': { widthMm: 50, heightMm: 25, widthPt: 50 * MM_TO_PT, heightPt: 25 * MM_TO_PT, label: '50×25 mm (2″×1″)' },
        '50x30': { widthMm: 50, heightMm: 30, widthPt: 50 * MM_TO_PT, heightPt: 30 * MM_TO_PT, label: '50×30 mm' },
        '50x38': { widthMm: 50, heightMm: 38, widthPt: 50 * MM_TO_PT, heightPt: 38 * MM_TO_PT, label: '50×38 mm (2″×1.5″)' },
        '57x32': { widthMm: 57, heightMm: 32, widthPt: 57 * MM_TO_PT, heightPt: 32 * MM_TO_PT, label: '57×32 mm (2.25″×1.25″)' },
        '40x20': { widthMm: 40, heightMm: 20, widthPt: 40 * MM_TO_PT, heightPt: 20 * MM_TO_PT, label: '40×20 mm' },
        '75x50': { widthMm: 75, heightMm: 50, widthPt: 75 * MM_TO_PT, heightPt: 50 * MM_TO_PT, label: '75×50 mm (3″×2″)' },
        '100x150': { widthMm: 100, heightMm: 150, widthPt: 100 * MM_TO_PT, heightPt: 150 * MM_TO_PT, label: '100×150 mm (4″×6″)' }
    };

    const GRID_PRESETS = {
        '30': { cols: 3, rows: 10, label: '30-up (3×10)' },
        '27': { cols: 3, rows: 9, label: '27-up (3×9)' },
        '24': { cols: 3, rows: 8, label: '24-up (3×8)' },
        '21': { cols: 3, rows: 7, label: '21-up (3×7)' },
        '40': { cols: 4, rows: 10, label: '40-up (4×10)' },
        '44': { cols: 4, rows: 11, label: '44-up (4×11)' },
        'single': { cols: 1, rows: 1, label: '1 Label / Page' },
        'auto': { label: 'Auto-Detect' },
        'custom_grid': { label: 'Custom Grid' }
    };

    // DOM Elements
    const dropZone = document.getElementById('barcodeDropZone');
    const fileInput = document.getElementById('barcodeFileInput');
    const filesQueueWrap = document.getElementById('barcodeFilesQueueWrap');
    const filesCountSpan = document.getElementById('barcodeFilesCount');
    const filesListContainer = document.getElementById('barcodeFilesList');
    const addMoreBtn = document.getElementById('barcodeAddMoreBtn');
    const clearFilesBtn = document.getElementById('barcodeClearFilesBtn');

    const statusBadge = document.getElementById('barcodeStatusBadge');
    const statusText = document.getElementById('barcodeStatusText');

    const thermalSizeSelect = document.getElementById('barcodeThermalSizeSelect');
    const thermalSizeBadge = document.getElementById('barcodeThermalSizeBadge');
    const customSizeRow = document.getElementById('barcodeCustomSizeRow');
    const customWidthInput = document.getElementById('barcodeCustomWidth');
    const customHeightInput = document.getElementById('barcodeCustomHeight');

    const gridPresetSelect = document.getElementById('barcodeGridPresetSelect');
    const gridBadge = document.getElementById('barcodeGridBadge');
    const customGridRow = document.getElementById('barcodeCustomGridRow');
    const customColsInput = document.getElementById('barcodeCustomCols');
    const customRowsInput = document.getElementById('barcodeCustomRows');

    const orientationSelect = document.getElementById('barcodeOrientationSelect');
    const excludeEmptyCheck = document.getElementById('barcodeExcludeEmptyCheck');
    const paddingSlider = document.getElementById('barcodePaddingSlider');
    const paddingVal = document.getElementById('barcodePaddingVal');

    const downloadBtn = document.getElementById('barcodeDownloadBtn');
    const printBtn = document.getElementById('barcodePrintBtn');
    const resetBtn = document.getElementById('barcodeResetBtn');

    const searchBar = document.getElementById('barcodeSearchBar');
    const reportTableBody = document.getElementById('barcodeReportTableBody');
    const summaryMeta = document.getElementById('barcodeSummaryMeta');
    const exportCsvBtn = document.getElementById('barcodeExportCsvBtn');

    const previewGrid = document.getElementById('barcodePreviewGrid');
    const previewCountBadge = document.getElementById('barcodePreviewCountBadge');

    function init() {
        if (!dropZone) return;

        // Drag & Drop
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        });

        dropZone.addEventListener('dragleave', () => {
            dropZone.classList.remove('dragover');
        });

        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                handleIncomingFiles(e.dataTransfer.files);
            }
        });

        dropZone.addEventListener('click', () => {
            fileInput.click();
        });

        fileInput.addEventListener('change', (e) => {
            if (e.target.files && e.target.files.length > 0) {
                handleIncomingFiles(e.target.files);
                fileInput.value = ''; // Reset so same files can be re-selected if needed
            }
        });

        if (addMoreBtn) {
            addMoreBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                fileInput.click();
            });
        }

        if (clearFilesBtn) {
            clearFilesBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                reset();
            });
        }

        // Settings change handlers
        thermalSizeSelect.addEventListener('change', () => {
            const isCustom = thermalSizeSelect.value === 'custom';
            customSizeRow.style.display = isCustom ? 'flex' : 'none';
            updateBadges();
            if (uploadedFiles.length > 0) processAllFiles();
        });

        customWidthInput.addEventListener('input', debounceProcess);
        customHeightInput.addEventListener('input', debounceProcess);

        gridPresetSelect.addEventListener('change', () => {
            const isCustom = gridPresetSelect.value === 'custom_grid';
            customGridRow.style.display = isCustom ? 'flex' : 'none';
            updateBadges();
            if (uploadedFiles.length > 0) processAllFiles();
        });

        customColsInput.addEventListener('input', debounceProcess);
        customRowsInput.addEventListener('input', debounceProcess);

        orientationSelect.addEventListener('change', () => {
            if (uploadedFiles.length > 0) processAllFiles();
        });

        excludeEmptyCheck.addEventListener('change', () => {
            if (uploadedFiles.length > 0) processAllFiles();
        });

        paddingSlider.addEventListener('input', () => {
            if (paddingVal) paddingVal.textContent = parseFloat(paddingSlider.value).toFixed(1) + ' mm';
        });

        paddingSlider.addEventListener('change', () => {
            if (uploadedFiles.length > 0) processAllFiles();
        });

        // Search Bar
        searchBar.addEventListener('input', () => {
            renderTable(skuData, searchBar.value.trim());
        });

        // Export CSV
        if (exportCsvBtn) {
            exportCsvBtn.addEventListener('click', exportSummaryCsv);
        }

        // Download Action
        downloadBtn.addEventListener('click', () => {
            if (!mergedThermalPdfBytes) return;
            const targetDims = getTargetThermalDimensions();
            const total = extractedStickers.length;
            const blob = new Blob([mergedThermalPdfBytes], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Thermal_Barcode_Stickers_${total}_Labels_${targetDims.label.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        });

        // Print Action
        printBtn.addEventListener('click', () => {
            if (!mergedThermalPdfBytes) return;
            printPDFBytes(mergedThermalPdfBytes);
        });

        // Reset
        resetBtn.addEventListener('click', reset);
    }

    let debounceTimer = null;
    function debounceProcess() {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            if (uploadedFiles.length > 0) processAllFiles();
        }, 500);
    }

    function updateBadges() {
        const targetDims = getTargetThermalDimensions();
        if (thermalSizeBadge) thermalSizeBadge.textContent = targetDims.label;

        const gridVal = gridPresetSelect.value;
        if (gridBadge) {
            if (gridVal === 'custom_grid') {
                const c = customColsInput.value || 3;
                const r = customRowsInput.value || 10;
                gridBadge.textContent = `Custom (${c}×${r})`;
            } else if (GRID_PRESETS[gridVal]) {
                gridBadge.textContent = GRID_PRESETS[gridVal].label;
            }
        }
    }

    function getTargetThermalDimensions() {
        const selected = thermalSizeSelect.value;
        if (selected === 'custom') {
            const wMm = Math.max(10, parseFloat(customWidthInput.value) || 50);
            const hMm = Math.max(10, parseFloat(customHeightInput.value) || 25);
            return {
                widthMm: wMm,
                heightMm: hMm,
                widthPt: wMm * MM_TO_PT,
                heightPt: hMm * MM_TO_PT,
                label: `${wMm}×${hMm} mm`
            };
        }
        return THERMAL_PRESETS[selected] || THERMAL_PRESETS['50x25'];
    }

    function formatFileSize(bytes) {
        if (!bytes || bytes === 0) return '0 KB';
        const k = 1024;
        const dm = 1;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    }

    async function handleIncomingFiles(fileList) {
        const newFiles = Array.from(fileList).filter(f => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
        if (newFiles.length === 0) {
            showError('Please upload valid PDF files.');
            return;
        }

        showLoading(`Loading ${newFiles.length} PDF file${newFiles.length > 1 ? 's' : ''}...`);

        for (const file of newFiles) {
            try {
                const arrayBuffer = await file.arrayBuffer();
                const bytes = new Uint8Array(arrayBuffer);
                const pdf = await pdfjsLib.getDocument({ data: bytes.slice(0) }).promise;
                
                uploadedFiles.push({
                    id: 'file_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
                    file,
                    name: file.name,
                    size: file.size,
                    bytes,
                    numPages: pdf.numPages
                });
            } catch (err) {
                console.error('Error loading PDF file:', file.name, err);
                showError(`Failed to read "${file.name}": ${err.message}`);
                return;
            }
        }

        renderFilesQueue();
        await processAllFiles();
    }

    function renderFilesQueue() {
        if (uploadedFiles.length === 0) {
            filesQueueWrap.style.display = 'none';
            filesListContainer.innerHTML = '';
            filesCountSpan.textContent = '0';
            return;
        }

        filesQueueWrap.style.display = 'flex';
        filesCountSpan.textContent = uploadedFiles.length.toString();
        filesListContainer.innerHTML = '';

        uploadedFiles.forEach((fileObj, idx) => {
            const item = document.createElement('div');
            item.className = 'file-queue-item';
            item.innerHTML = `
                <div class="file-info-group">
                    <span class="file-name" title="${fileObj.name}">${idx + 1}. ${fileObj.name}</span>
                    <div class="file-meta">
                        <span>${formatFileSize(fileObj.size)}</span> &bull; 
                        <span>${fileObj.numPages} Page${fileObj.numPages !== 1 ? 's' : ''}</span>
                    </div>
                </div>
                <button type="button" class="btn-remove-file" data-file-id="${fileObj.id}" title="Remove this file">&times;</button>
            `;

            item.querySelector('.btn-remove-file').addEventListener('click', (e) => {
                e.stopPropagation();
                removeFile(fileObj.id);
            });

            filesListContainer.appendChild(item);
        });
    }

    async function removeFile(fileId) {
        uploadedFiles = uploadedFiles.filter(f => f.id !== fileId);
        renderFilesQueue();
        if (uploadedFiles.length === 0) {
            reset();
        } else {
            await processAllFiles();
        }
    }

    // Grid Cell Calculator
    function computeGridCells(pageW, pageH, textItems, presetKey, customCols, customRows) {
        if (presetKey === 'single') {
            return [{ col: 0, row: 0, left: 0, bottom: 0, right: pageW, top: pageH, width: pageW, height: pageH }];
        }

        let cols = 3;
        let rows = 10;

        if (presetKey === 'custom_grid') {
            cols = Math.max(1, parseInt(customCols, 10) || 3);
            rows = Math.max(1, parseInt(customRows, 10) || 10);
        } else if (presetKey === 'auto') {
            const autoDetected = autoDetectGrid(pageW, pageH, textItems);
            cols = autoDetected.cols;
            rows = autoDetected.rows;
        } else if (GRID_PRESETS[presetKey]) {
            cols = GRID_PRESETS[presetKey].cols;
            rows = GRID_PRESETS[presetKey].rows;
        }

        // Layout Margins based on Standard E-Commerce Templates
        let marginLeft, marginRight, marginTop, marginBottom, colGap, rowGap;

        if (cols === 3 && rows === 10) {
            // Amazon 30-up on US Letter or A4
            if (Math.abs(pageW - 612) < 25) { // US Letter (612 x 792 pt)
                marginLeft = 13.5;
                marginRight = 13.5;
                colGap = 9;
                marginTop = 36;
                marginBottom = 36;
                rowGap = 0;
            } else { // A4 (595.28 x 841.89 pt)
                marginLeft = 14.5;
                marginRight = 14.5;
                colGap = 8.5;
                marginTop = 36;
                marginBottom = 36;
                rowGap = 0;
            }
        } else if (cols === 3 && rows === 9) { // 27-up
            marginLeft = 18;
            marginRight = 18;
            colGap = 7;
            marginTop = 40;
            marginBottom = 40;
            rowGap = 0;
        } else if (cols === 3 && rows === 8) { // 24-up
            marginLeft = 18;
            marginRight = 18;
            colGap = 7;
            marginTop = 36;
            marginBottom = 36;
            rowGap = 0;
        } else if (cols === 3 && rows === 7) { // 21-up
            marginLeft = 18;
            marginRight = 18;
            colGap = 7;
            marginTop = 40;
            marginBottom = 40;
            rowGap = 0;
        } else if (cols === 4) { // 40-up / 44-up
            marginLeft = 16;
            marginRight = 16;
            colGap = 6;
            marginTop = 34;
            marginBottom = 34;
            rowGap = 0;
        } else {
            // Proportional layout
            marginLeft = pageW * 0.025;
            marginRight = pageW * 0.025;
            colGap = cols > 1 ? pageW * 0.015 : 0;
            marginTop = pageH * 0.045;
            marginBottom = pageH * 0.045;
            rowGap = 0;
        }

        const colWidth = (pageW - marginLeft - marginRight - ((cols - 1) * colGap)) / cols;
        const rowHeight = (pageH - marginTop - marginBottom - ((rows - 1) * rowGap)) / rows;

        const cells = [];
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const left = marginLeft + c * (colWidth + colGap);
                const right = left + colWidth;
                const top = pageH - marginTop - r * (rowHeight + rowGap);
                const bottom = top - rowHeight;

                cells.push({ col: c, row: r, left, right, bottom, top, width: colWidth, height: rowHeight });
            }
        }
        return cells;
    }

    function autoDetectGrid(pageW, pageH, textItems) {
        if (!textItems || textItems.length === 0) {
            return { cols: 3, rows: 10 };
        }

        // Gather X coordinates of text tokens with length > 2
        const validItems = textItems.filter(it => it.str.trim().length > 2);
        if (validItems.length === 0) return { cols: 3, rows: 10 };

        // Cluster X positions
        const xPositions = validItems.map(it => it.transform[4]).sort((a, b) => a - b);
        const xClusters = [];
        const xTol = 40; // pt tolerance

        xPositions.forEach(x => {
            let cl = xClusters.find(c => Math.abs(c.mean - x) < xTol);
            if (cl) {
                cl.count++;
                cl.mean = (cl.mean * (cl.count - 1) + x) / cl.count;
            } else {
                xClusters.push({ mean: x, count: 1 });
            }
        });

        const sigClusters = xClusters.filter(c => c.count >= 2);
        let cols = 3;
        if (sigClusters.length >= 4) cols = 4;
        else if (sigClusters.length === 2) cols = 2;
        else if (sigClusters.length === 1 && sigClusters[0].mean > pageW * 0.4) cols = 1;
        else cols = 3;

        // Estimate rows by vertical interval
        let rows = 10;
        const col0Items = validItems.filter(it => it.transform[4] < pageW * (1 / cols)).sort((a, b) => b.transform[5] - a.transform[5]);
        if (col0Items.length >= 2) {
            const yDiffs = [];
            for (let i = 0; i < col0Items.length - 1; i++) {
                const diff = col0Items[i].transform[5] - col0Items[i + 1].transform[5];
                if (diff > 40 && diff < 140) yDiffs.push(diff);
            }
            if (yDiffs.length > 0) {
                const avgDiff = yDiffs.reduce((a, b) => a + b, 0) / yDiffs.length;
                if (avgDiff > 100) rows = 7;
                else if (avgDiff > 90) rows = 8;
                else if (avgDiff > 80) rows = 9;
                else if (avgDiff > 65) rows = 10;
                else rows = 11;
            }
        }

        return { cols, rows };
    }

    // Extract Barcode / FNSKU, Product Title, and Condition from cell text items
    function extractBarcodeMetadata(cellItems) {
        if (!cellItems || cellItems.length === 0) {
            return { barcode: 'ITEM', title: 'Product Barcode Sticker', condition: 'New' };
        }

        // Sort items: top-to-bottom (Y descending), left-to-right (X ascending)
        const sorted = [...cellItems].sort((a, b) => {
            const ya = a.transform[5];
            const yb = b.transform[5];
            if (Math.abs(ya - yb) > 4) return yb - ya;
            return a.transform[4] - b.transform[4];
        });

        // Group into lines
        const lines = [];
        sorted.forEach(it => {
            const text = it.str.trim();
            if (!text) return;
            const y = it.transform[5];
            let line = lines.find(l => Math.abs(l.y - y) <= 4);
            if (line) {
                line.items.push(it);
            } else {
                lines.push({ y, items: [it] });
            }
        });

        const lineStrings = lines.map(l => {
            l.items.sort((a, b) => a.transform[4] - b.transform[4]);
            return l.items.map(it => it.str.trim()).join(' ');
        }).filter(Boolean);

        const fullCellText = lineStrings.join(' ');

        let barcode = '';
        let title = '';
        let condition = 'New';

        // 1. Amazon FNSKU X00... or ASIN B0...
        const fnskuMatch = fullCellText.match(/\b(X[0-9A-Z]{9,10})\b/i) || fullCellText.match(/\b(B[0-9A-Z]{9})\b/i);
        if (fnskuMatch) {
            barcode = fnskuMatch[1].toUpperCase();
        } else {
            // Check for 8-14 alphanumeric code or 10-14 digit UPC/EAN
            const codeMatch = fullCellText.match(/\b([A-Z0-9]{8,14})\b/);
            if (codeMatch && !/^(new|used|item|sku|unit|pack|size)$/i.test(codeMatch[1])) {
                barcode = codeMatch[1];
            } else {
                barcode = lineStrings[0] ? lineStrings[0].split(' ')[0] : 'STICKER';
            }
        }

        // 2. Condition
        const condMatch = fullCellText.match(/\b(New|Used|Refurbished|Collectible)\b/i);
        if (condMatch) {
            condition = condMatch[1];
        }

        // 3. Product Description / Title
        const titleCandidates = lineStrings.filter(l => {
            const clean = l.trim();
            if (clean === barcode) return false;
            if (/^(new|used|refurbished|condition:.*)$/i.test(clean)) return false;
            if (clean.length < 3) return false;
            return true;
        });

        if (titleCandidates.length > 0) {
            title = titleCandidates.join(' ');
        } else {
            title = barcode;
        }

        return { barcode, title, condition };
    }

    // Main Process Function: Merges all uploaded PDFs and crops into Thermal Pages
    async function processAllFiles() {
        if (uploadedFiles.length === 0) return;
        if (isProcessing) return;
        isProcessing = true;

        showLoading('Processing & cropping barcode stickers...');
        updateBadges();

        try {
            const targetDims = getTargetThermalDimensions();
            const gridPresetKey = gridPresetSelect.value;
            const customCols = customColsInput.value;
            const customRows = customRowsInput.value;
            const shouldExcludeEmpty = excludeEmptyCheck.checked;
            const orientationDeg = parseInt(orientationSelect.value, 10) || 0;
            const innerMarginPt = (parseFloat(paddingSlider.value) || 1.5) * MM_TO_PT;

            extractedStickers = [];
            skuData = {};

            const mergedDoc = await PDFLib.PDFDocument.create();

            // Process each file in the queue
            for (let fIdx = 0; fIdx < uploadedFiles.length; fIdx++) {
                const fileObj = uploadedFiles[fIdx];
                showLoading(`Scanning file ${fIdx + 1} of ${uploadedFiles.length}: "${fileObj.name}"...`);

                const pdfjsDoc = await pdfjsLib.getDocument({ data: fileObj.bytes.slice(0) }).promise;
                const pdfLibDoc = await PDFLib.PDFDocument.load(fileObj.bytes.slice(0));

                for (let p = 1; p <= pdfjsDoc.numPages; p++) {
                    const page = await pdfjsDoc.getPage(p);
                    const view = page.getViewport({ scale: 1.0 });
                    const textContent = await page.getTextContent();

                    const cells = computeGridCells(view.width, view.height, textContent.items, gridPresetKey, customCols, customRows);

                    for (const cell of cells) {
                        // Find text items within this cell
                        const cellItems = textContent.items.filter(it => {
                            const str = it.str.trim();
                            if (!str) return false;
                            const x = it.transform[4];
                            const y = it.transform[5];
                            const w = it.width || 0;
                            const h = it.height || 10;
                            const cx = x + (w / 2);
                            const cy = y + (h / 2);
                            return cx >= (cell.left - 4) && cx <= (cell.right + 4) &&
                                   cy >= (cell.bottom - 4) && cy <= (cell.top + 4);
                        });

                        const hasContent = cellItems.length > 0;
                        if (!hasContent && shouldExcludeEmpty) {
                            // SKIP EMPTY SLOT!
                            continue;
                        }

                        // Extract barcode metadata
                        const meta = extractBarcodeMetadata(cellItems);

                        // Define Crop Box on source page
                        const cropBox = {
                            left: Math.max(0, cell.left),
                            bottom: Math.max(0, cell.bottom),
                            right: Math.min(view.width, cell.right),
                            top: Math.min(view.height, cell.top)
                        };

                        extractedStickers.push({
                            fileId: fileObj.id,
                            fileName: fileObj.name,
                            pageIndex: p - 1,
                            cropBox,
                            srcPageW: view.width,
                            srcPageH: view.height,
                            ...meta
                        });

                        // Embed this sticker cell into master thermal PDF
                        const srcPage = pdfLibDoc.getPage(p - 1);
                        const cropW = Math.max(10, cropBox.right - cropBox.left);
                        const cropH = Math.max(10, cropBox.top - cropBox.bottom);

                        const embeddedPage = await mergedDoc.embedPage(srcPage, {
                            left: cropBox.left,
                            bottom: cropBox.bottom,
                            right: cropBox.right,
                            top: cropBox.top
                        });

                        const newPage = mergedDoc.addPage([targetDims.widthPt, targetDims.heightPt]);

                        const availW = Math.max(10, targetDims.widthPt - (innerMarginPt * 2));
                        const availH = Math.max(10, targetDims.heightPt - (innerMarginPt * 2));

                        const scale = Math.min(availW / cropW, availH / cropH);
                        const drawW = cropW * scale;
                        const drawH = cropH * scale;

                        const drawX = innerMarginPt + (availW - drawW) / 2;
                        const drawY = innerMarginPt + (availH - drawH) / 2;

                        if (orientationDeg !== 0) {
                            newPage.setRotation(PDFLib.degrees(orientationDeg));
                        }

                        newPage.drawPage(embeddedPage, {
                            x: drawX,
                            y: drawY,
                            width: drawW,
                            height: drawH
                        });

                        // Aggregate SKU summary
                        const barcodeKey = meta.barcode;
                        if (!skuData[barcodeKey]) {
                            skuData[barcodeKey] = {
                                barcode: barcodeKey,
                                title: meta.title,
                                condition: meta.condition,
                                qty: 0,
                                files: new Set()
                            };
                        }
                        skuData[barcodeKey].qty += 1;
                        skuData[barcodeKey].files.add(fileObj.name);
                    }
                }
            }

            if (extractedStickers.length === 0) {
                showError('No barcode stickers detected. If your sheet has unusual margins, select "Custom Grid" or uncheck "Auto-Skip Empty Slots".');
                isProcessing = false;
                return;
            }

            showLoading(`Generating ${extractedStickers.length} thermal sticker pages...`);
            mergedThermalPdfBytes = await mergedDoc.save();

            // Render SKU Summary Table
            renderTable(skuData, searchBar.value.trim());

            // Render Visual Canvas Previews
            showLoading(`Rendering sticker previews (${extractedStickers.length} labels)...`);
            await renderPreviews(mergedThermalPdfBytes.slice(0));

            // Enable Controls
            downloadBtn.disabled = false;
            printBtn.disabled = false;
            resetBtn.disabled = false;
            searchBar.disabled = false;
            if (exportCsvBtn) exportCsvBtn.style.display = 'inline-flex';

            const totalStickers = extractedStickers.length;
            const uniqueSkus = Object.keys(skuData).length;
            showSuccess(`Successfully processed ${totalStickers} thermal barcode sticker${totalStickers !== 1 ? 's' : ''} (${uniqueSkus} unique SKU${uniqueSkus !== 1 ? 's' : ''}) across ${uploadedFiles.length} file${uploadedFiles.length !== 1 ? 's' : ''}!`);

        } catch (err) {
            console.error('Error processing barcode PDFs:', err);
            showError('Processing Error: ' + err.message);
        } finally {
            isProcessing = false;
        }
    }

    // Render SKU Summary Table
    function renderTable(dataMap, filterText = '') {
        reportTableBody.innerHTML = '';
        const search = (filterText || '').toLowerCase().trim();

        const entries = Object.values(dataMap).filter(item => {
            if (!search) return true;
            return item.barcode.toLowerCase().includes(search) || 
                   item.title.toLowerCase().includes(search) ||
                   item.condition.toLowerCase().includes(search);
        });

        if (entries.length === 0) {
            reportTableBody.innerHTML = `
                <tr>
                    <td colspan="4">
                        <div class="empty-state">
                            <div class="empty-state-icon">${search ? '🔍' : '🏷️'}</div>
                            <div>${search ? 'No matching barcodes or SKUs found' : 'Upload barcode PDFs to view SKU report'}</div>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        // Sort by Quantity descending, then Barcode
        entries.sort((a, b) => b.qty - a.qty || a.barcode.localeCompare(b.barcode));

        let totalQty = 0;

        entries.forEach(item => {
            totalQty += item.qty;
            const tr = document.createElement('tr');
            const fileListStr = Array.from(item.files).join(', ');
            tr.innerHTML = `
                <td>
                    <span class="sku-cell" title="Click to filter search">${item.barcode}</span>
                    <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 2px;">
                        From: ${fileListStr}
                    </div>
                </td>
                <td style="max-width: 320px; line-height: 1.4;">
                    <div style="font-weight: 600; color: #1e293b;">${item.title}</div>
                </td>
                <td>
                    <span style="font-size: 0.8rem; font-weight: 700; color: #475569; background: #f1f5f9; padding: 2px 6px; border-radius: 4px;">
                        ${item.condition}
                    </span>
                </td>
                <td class="qty-cell" style="font-size: 1.05rem;">${item.qty}</td>
            `;

            tr.querySelector('.sku-cell').addEventListener('click', () => {
                searchBar.value = item.barcode;
                renderTable(skuData, item.barcode);
            });

            reportTableBody.appendChild(tr);
        });

        // Total row
        const totalTr = document.createElement('tr');
        totalTr.className = 'total-row';
        totalTr.innerHTML = `
            <td><strong>Total Unique SKUs: ${entries.length}</strong></td>
            <td colspan="2" style="color: var(--text-muted); font-size: 0.8rem;">Ready for Thermal Roll Printing</td>
            <td class="qty-cell" style="font-size: 1.15rem;">${totalQty} Labels</td>
        `;
        reportTableBody.appendChild(totalTr);

        if (summaryMeta) {
            summaryMeta.textContent = `${entries.length} Unique Barcode Types • ${totalQty} Total Thermal Stickers`;
        }
    }

    // Export Picklist to CSV
    function exportSummaryCsv() {
        if (!skuData || Object.keys(skuData).length === 0) return;
        const rows = [
            ['Barcode_FNSKU', 'Product_Title', 'Condition', 'Stickers_Quantity', 'Source_Files']
        ];

        Object.values(skuData).forEach(item => {
            const cleanTitle = (item.title || '').replace(/"/g, '""');
            const filesStr = Array.from(item.files).join('; ').replace(/"/g, '""');
            rows.push([
                `"${item.barcode}"`,
                `"${cleanTitle}"`,
                `"${item.condition}"`,
                item.qty,
                `"${filesStr}"`
            ]);
        });

        const csvContent = rows.map(r => r.join(',')).join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Barcode_SKU_Summary_${Date.now()}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // Render Canvas Previews
    async function renderPreviews(pdfBytes) {
        previewGrid.innerHTML = '';
        const loadingTask = pdfjsLib.getDocument({ data: pdfBytes });
        const pdf = await loadingTask.promise;
        const total = pdf.numPages;

        if (previewCountBadge) {
            previewCountBadge.textContent = `${total} Sticker${total !== 1 ? 's' : ''}`;
        }

        // Limit initial DOM cards to 40 for optimal performance, with "Show All" button if > 40
        const maxInitial = 40;
        const renderCount = Math.min(total, maxInitial);

        for (let i = 1; i <= renderCount; i++) {
            await renderSinglePreviewCard(pdf, i, total);
        }

        if (total > maxInitial) {
            const loadMoreCard = document.createElement('div');
            loadMoreCard.style.gridColumn = '1 / -1';
            loadMoreCard.style.textAlign = 'center';
            loadMoreCard.style.padding = '1.5rem';
            loadMoreCard.innerHTML = `
                <button type="button" class="btn btn-secondary" style="margin: 0 auto; display: inline-flex;" id="barcodeLoadAllPreviewsBtn">
                    Load All ${total} Previews (+ ${total - maxInitial} more)
                </button>
            `;
            previewGrid.appendChild(loadMoreCard);

            loadMoreCard.querySelector('#barcodeLoadAllPreviewsBtn').addEventListener('click', async () => {
                loadMoreCard.remove();
                for (let i = maxInitial + 1; i <= total; i++) {
                    await renderSinglePreviewCard(pdf, i, total);
                }
            });
        }
    }

    async function renderSinglePreviewCard(pdfDoc, pageNum, totalPages) {
        const page = await pdfDoc.getPage(pageNum);
        const stickerMeta = extractedStickers[pageNum - 1] || {};

        const card = document.createElement('div');
        card.className = 'preview-card';

        const canvasWrapper = document.createElement('div');
        canvasWrapper.className = 'preview-canvas-wrapper';

        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');

        const viewport = page.getViewport({ scale: 2.0 });
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        canvasWrapper.appendChild(canvas);
        card.appendChild(canvasWrapper);

        const info = document.createElement('div');
        info.className = 'preview-info';
        info.innerHTML = `
            <div style="display: flex; align-items: center; gap: 0.4rem; overflow: hidden;">
                <span class="page-number">#${pageNum}</span>
                <span class="barcode-badge-pill">${stickerMeta.barcode || 'STICKER'}</span>
            </div>
            <span class="file-source-pill" title="${stickerMeta.fileName || ''}">${stickerMeta.fileName || 'PDF'}</span>
        `;
        card.appendChild(info);
        previewGrid.appendChild(card);

        const renderContext = {
            canvasContext: context,
            viewport: viewport
        };
        await page.render(renderContext).promise;
    }

    function showLoading(msg) {
        statusBadge.className = 'status-badge loading';
        statusText.textContent = msg;
        statusBadge.style.display = 'flex';
    }

    function showSuccess(msg) {
        statusBadge.className = 'status-badge success';
        statusText.innerHTML = `<span>✓</span> ${msg}`;
        statusBadge.style.display = 'flex';
    }

    function showError(msg) {
        statusBadge.className = 'status-badge';
        statusBadge.style.backgroundColor = '#fef2f2';
        statusBadge.style.borderColor = '#fecaca';
        statusBadge.style.color = '#b91c1c';
        statusBadge.innerHTML = `<span>⚠️</span> <span>${msg}</span>`;
        statusBadge.style.display = 'flex';
    }

    function reset() {
        uploadedFiles = [];
        mergedThermalPdfBytes = null;
        extractedStickers = [];
        skuData = {};
        isProcessing = false;

        renderFilesQueue();

        statusBadge.style.display = 'none';
        downloadBtn.disabled = true;
        printBtn.disabled = true;
        resetBtn.disabled = true;
        searchBar.disabled = true;
        searchBar.value = '';
        if (exportCsvBtn) exportCsvBtn.style.display = 'none';

        if (summaryMeta) {
            summaryMeta.textContent = 'Upload barcode PDFs to analyze SKUs & counts';
        }
        if (previewCountBadge) {
            previewCountBadge.textContent = '0 Stickers';
        }

        reportTableBody.innerHTML = `
            <tr>
                <td colspan="4">
                    <div class="empty-state">
                        <div class="empty-state-icon">🏷️</div>
                        <div>Upload one or more barcode sticker PDFs to view the SKU summary report</div>
                    </div>
                </td>
            </tr>
        `;

        previewGrid.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1; width: 100%;">
                <div class="empty-state-icon">👁️</div>
                <div>Cropped thermal sticker previews will appear here</div>
            </div>
        `;
    }

    return { init, reset };
})();

// Initialize all portals
AmazonPortal.init();
MeeshoPortal.init();
FlipkartPortal.init();
BarcodePortal.init();

// =========================================================================
// CHROME EXTENSION BRIDGE (Phase 1: Easy Ship Auto Label Crop & Print)
// =========================================================================
(() => {
    const extBadge = document.getElementById('amzExtensionBadge');

    window.addEventListener('message', (event) => {
        if (event.source !== window || event.origin !== window.location.origin) return;
        const data = event.data;
        if (!data || typeof data !== 'object') return;

        if (data.type === 'AMZ_EXTENSION_CONNECTED') {
            if (extBadge) extBadge.style.display = 'inline-flex';
            return;
        }

        if (data.type === 'AMZ_EXTENSION_LOAD_PDF' && data.buffer) {
            try {
                window.postMessage({ type: 'AMZ_CROPPER_ACK' }, window.location.origin);
                const filename = typeof data.filename === 'string' && data.filename.trim()
                    ? data.filename.trim()
                    : `Amazon_EasyShip_Labels_${Date.now()}.pdf`;
                const file = new File([data.buffer], filename, { type: 'application/pdf' });
                setActiveTab('amazon');
                AmazonPortal.handleFile(file, {
                    autoPrint: Boolean(data.autoPrint),
                    cropPercent: Number(data.cropPercent) || 100,
                    source: 'extension'
                });
            } catch (err) {
                console.error('Extension PDF load error:', err);
            }
        }
    });

    // Notify cropper-bridge.js that the web app listener is ready
    window.postMessage({ type: 'AMZ_CROPPER_READY' }, window.location.origin);
})();