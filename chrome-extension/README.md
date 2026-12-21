# Amazon Easy Ship Auto Label Crop & Print — Chrome Extension (Phase 1)

A lightweight **Manifest V3 Chrome Extension** that connects **Amazon India Seller Central (`sellercentral.amazon.in`)** directly to your existing **Amazon Label Cropper & SKU Analyzer** web tool (`label-cropper-sku-analyzer`).

---

## How It Works (1-Click Flow)

1. Seller logs into **Amazon Seller Central** (normal login — no passwords stored, zero server uploads).
2. Opens **Orders → Easy Ship → Unshipped / Scheduled**.
3. Clicks Seller Central's **Print Labels** button (or clicks **"🔍 Find & Click Print Labels"** on the floating helper bar).
4. Extension passively captures the Easy Ship shipping label PDF (`fetch`, `XHR`, `<a download>`, `window.open` blob, and `downloads` API fallback).
5. Automatically opens/focuses your **Amazon Label Cropper** tab (`#amazon`), transfers the PDF binary safely in memory chunks, removes Tax Invoice pages, sorts labels by SKU, crops to 4x6 thermal format, and **opens Print Preview automatically**.
6. User just clicks **Print**!

---

## Local Installation (For Testing Right Now)

1. Open Google Chrome and go to `chrome://extensions/`.
2. Turn **ON** **Developer mode** (top-right toggle).
3. Click **Load unpacked**.
4. Select this folder:
   ```
   chrome-extension
   ```
5. Click the extension icon in Chrome toolbar → Pin it for 1-click access.
6. In extension Settings, choose:
   - **Live (GitHub Pages)**: `https://gopalvaghasiya.github.io/label-cropper-sku-analyzer/#amazon`
   - **Localhost (XAMPP)**: `http://localhost/Amzone_SKUwise_Report_And_Crop/#amazon`

---

## Important Note Before Publishing to Chrome Web Store

- Make sure the latest updated [index.html](../index.html) and [app.js](../app.js) (with the `AMZ_EXTENSION_LOAD_PDF` receiver hook) are pushed to GitHub Pages so live sellers receive the auto-load + auto-print bridge!
- **For Multi-Seller Launch (Chrome Web Store)**:
  1. Zip the contents of `chrome-extension/` (so `manifest.json` is at the root of the zip).
  2. Register a Chrome Web Store Developer account (one-time \$5 fee).
  3. Upload the zip, add screenshots & privacy policy (state clearly that PDFs stay 100% client-side / local in browser memory and are never uploaded to any external server).
  4. Submit for review.

---

## Security & Privacy

- **100% Client-Side**: Zero external backend, zero tracking, zero Amazon credentials collected.
- **No Anti-Bot / CAPTCHA Bypass**: Operates only inside the seller's active authenticated Chrome tab.
- **Non-Destructive**: Never blocks or modifies Seller Central's native downloads or requests.
- **Large PDF Safe**: Uses IndexedDB + chunked port streaming so 50+ order Easy Ship PDFs transfer cleanly without Chrome storage quota errors.
