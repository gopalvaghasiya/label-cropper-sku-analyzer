# E-Commerce Shipping Label Cropper, SKU Picklist & Product Barcode Sticker Hub (Amazon, Meesho & Flipkart)

🔗 **Live Tool**: [https://gopalvaghasiya.github.io/label-cropper-sku-analyzer/](https://gopalvaghasiya.github.io/label-cropper-sku-analyzer/)

A secure, high-performance, and **100% client-side web tool** designed for **Amazon, Meesho & Flipkart/Shopsy Sellers** to streamline their packaging, shipping, and dispatch workflows through a single unified URL.

No need to open multiple websites or tools—switch seamlessly between **Amazon Portal**, **Meesho Portal**, **Flipkart Portal**, and **Barcode Sticker Portal** tabs, crop thermal shipping labels, filter tax invoices, generate SKU-wise dispatch picklists, and launch seller panels with 1 click.

---

## 🚀 Key Features

### 📦 Amazon Portal
* **1-Click Easy Ship Chrome Extension (`v1.4.0`)**: Automatically opens Easy Ship handover-ready orders, selects **Ship today**, switches `results per page` to max (handles 15+ / up to 100 orders), tracks printed Order IDs so **only NEW orders** print on repeat runs (with toggle + 1-click Reset for reprints), triggers **Print shipping label(s)**, polls `schedulePickup` every 30 seconds, downloads the PDF, removes Tax Invoices, compiles the SKU report, crops to 4x6, and opens Print Preview.
  * **Download Extension (`.zip`)**: [amz-easyship-label-extension.zip](https://gopalvaghasiya.github.io/label-cropper-sku-analyzer/downloads/amz-easyship-label-extension.zip) (or use the [`chrome-extension/`](chrome-extension/) folder)
  * **Install on any PC**: Extract the zip → open `chrome://extensions/` → turn **Developer mode ON** → click **Load unpacked** → select the extracted folder → Pin the icon!
* **Direct Thermal Printing**: Print clean Amazon shipping label stickers directly to your thermal printer with 1 click without downloading files.
* **Invoice Auto-Exclusion**: Automatically identifies and filters out Tax Invoice pages, leaving only clean shipping labels in the final PDF.
* **SKU-wise Summary Report**: Parses invoice sheets to extract Amazon ASINs/Seller SKUs (e.g. `SD-MIX-1000`) and order quantities (`Qty`) for dispatch.
* **Customer List Breakdown**: Click any SKU name to open a popup with customer names and Amazon Order IDs.

### 🛍️ Meesho Portal
* **Meesho Label Processing**: Upload Meesho shipping label PDFs to automatically parse Sub-Order IDs, Product SKUs, Quantities, and Customer details.
* **SKU Sort & Picklist**: Sorts Meesho labels alphabetically by SKU and compiles picklists for fast packing.
* **Thermal Label Margin Cropper**: Adjust label cutoff height slider to fit 4x6 inch thermal roll formats.
* **1-Click Thermal Print & PDF Download**: Send Meesho stickers straight to thermal printers (Zebra, Xprinter, TSC, etc.).

### 🏷️ Flipkart & Shopsy Portal
* **Automatic Invoice Cropper**: Automatically crops the top shipping label sticker from Flipkart/Shopsy A4 PDF sheets (default 48% height) and removes the bottom Tax Invoice half.
* **SKU Extraction**: Extracts Flipkart Seller SKU ID (e.g. `SD-SANDALWOOD-250`), Description, and Total Qty.
* **Order & Customer Breakdown**: Captures Flipkart Order IDs (`OD...`) and Customer names for the dispatch report.
* **Thermal Print & Download**: Ready for standard 4x6 thermal barcode stickers.


### 🖨️ Product Barcode Sticker Portal (Amazon FNSKU & Thermal Cropper)
* **Multi-PDF Batch Merge**: Upload and merge multiple barcode PDF sheets downloaded for different SKUs or batch orders into a single unified thermal print stream.
* **Intelligent Grid Cropper**: Auto-crops standard sheet templates including **30-up (3x10)**, **27-up (3x9)**, **24-up (3x8)**, **21-up (3x7)**, **40-up (4x10)**, and **44-up (4x11)** A4/Letter formats into individual sticker pages.
* **Auto-Skip Empty / Blank Slots**: Only crops slots containing actual barcode stickers. Blank spaces on partial sheets (e.g. 9 stickers on a 30-up sheet) are automatically excluded so no physical thermal roll labels are wasted.
* **Thermal Roll Sizing**: Tailor-fit stickers for **50x25mm (2"x1" Amazon FBA Standard)**, **50x30mm**, **50x38mm**, **57x32mm**, **40x20mm**, **75x50mm**, **4x6"**, or custom dimensions.
* **Barcode & FNSKU Extractor**: Automatically parses Amazon FNSKU/ASIN codes (`X00...`), product titles, conditions (`New`), and compiles an instant SKU picklist with sticker counts.
* **1-Click Thermal Print & CSV Export**: Send directly to thermal printers (Zebra, TSC, Xprinter, Rollo, etc.) or export barcode summary to CSV with 1 click.

### 📑 All-in-One Multi-Portal Hub
* **Tab-Wise Navigation**: Switch between Amazon, Meesho, and Flipkart workspaces on one URL with URL hash routing (`#amazon`, `#meesho`, `#flipkart`, `#barcode`).
* **Quick Seller Panel Launch**: Direct 1-click launch links for **Amazon Seller Central**, **Meesho Supplier Panel**, and **Flipkart Seller Hub**.
* **100% Client-Side (Zero Server Uploads)**: All PDF parsing, text extraction, and cropping run entirely within your local browser. Customer and invoice data stay 100% private.

---

## 🛠️ Technology Stack

* **Frontend**: Vanilla HTML5, CSS3, ES6 JavaScript
* **Theme**: Glassmorphism dark-theme styled with **Outfit** and **Plus Jakarta Sans** typography
* **PDF Engine**:
  * [pdf-lib](https://github.com/Hopding/pdf-lib) (For page extraction and label cropping)
  * [pdf.js](https://mozilla.github.io/pdf.js/) (For in-browser PDF rendering and text parsing)

---

## 📦 Deployment to GitHub Pages

Since this application runs entirely in the browser and requires no server-side backend (no Node.js, PHP, or Python), it is perfectly suited for **GitHub Pages**.

1. **Initialize Git**:
   ```bash
   git add .
   git commit -m "Add Flipkart portal tab and invoice cropper"
   ```
2. **Push to Remote**:
   ```bash
   git push origin main
   ```
3. Your site will be live at `https://gopalvaghasiya.github.io/label-cropper-sku-analyzer/`!

---

## 💻 Running Locally

Open `index.html` directly in your web browser or serve it through your local XAMPP/Apache server (`http://localhost/Amzone_SKUwise_Report_And_Crop/`).

---

## 🛡️ License

Distributed under the MIT License. See `LICENSE` for more information.