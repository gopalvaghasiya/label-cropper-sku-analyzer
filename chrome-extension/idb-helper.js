// IndexedDB helper for storing captured Amazon Easy Ship PDF binaries cleanly
// (avoids chrome.storage.local 10MB quota limitations on large multi-order label PDFs)

const AMZ_IDB_NAME = 'amz_easyship_cropper_db';
const AMZ_IDB_VERSION = 1;
const AMZ_IDB_STORE = 'pdfs';
const AMZ_LATEST_KEY = 'latest_pdf';

function openAmzDb() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(AMZ_IDB_NAME, AMZ_IDB_VERSION);
        req.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(AMZ_IDB_STORE)) {
                db.createObjectStore(AMZ_IDB_STORE);
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

async function saveLatestPdf(record) {
    const db = await openAmzDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(AMZ_IDB_STORE, 'readwrite');
        tx.objectStore(AMZ_IDB_STORE).put(record, AMZ_LATEST_KEY);
        tx.oncomplete = () => {
            db.close();
            resolve(true);
        };
        tx.onerror = () => {
            db.close();
            reject(tx.error);
        };
    });
}

async function getLatestPdf() {
    const db = await openAmzDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(AMZ_IDB_STORE, 'readonly');
        const req = tx.objectStore(AMZ_IDB_STORE).get(AMZ_LATEST_KEY);
        req.onsuccess = () => {
            db.close();
            resolve(req.result || null);
        };
        req.onerror = () => {
            db.close();
            reject(req.error);
        };
    });
}

async function clearLatestPdf() {
    const db = await openAmzDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(AMZ_IDB_STORE, 'readwrite');
        tx.objectStore(AMZ_IDB_STORE).delete(AMZ_LATEST_KEY);
        tx.oncomplete = () => {
            db.close();
            resolve(true);
        };
        tx.onerror = () => {
            db.close();
            reject(tx.error);
        };
    });
}
