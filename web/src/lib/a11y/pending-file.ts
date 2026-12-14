/**
 * The file waiting to be fixed, kept in the visitor's browser (IndexedDB) while they sign in and
 * pay. Nothing reaches the server until the pages are paid for. One file at a time; it is cleared
 * once its job starts.
 */

import type { BrowserCheckResult } from "./browser-check";

export const CHECK_RESULT_VERSION = 7;

export interface PendingChoice {
  /** Pages to fix, 1-based and inclusive. */
  start: number;
  end: number;
  /** The visitor confirmed they may change a PDF its owner locked against copying. */
  ownerAck: boolean;
}

export interface PendingFile {
  file: File;
  choice: PendingChoice | null;
  result: BrowserCheckResult | null;
  resultVersion: number | null;
  savedAt: number;
  checkoutId?: string;
}

const DB_NAME = "pdftoua";
const STORE = "pending";
const KEY = "file";
/** A file left waiting this long is dropped. */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

interface StoredRecord {
  blob: Blob;
  name: string;
  type: string;
  lastModified: number;
  choice: PendingChoice | null;
  result?: BrowserCheckResult | null;
  resultVersion?: number | null;
  savedAt: number;
  accountId?: string;
  checkoutId?: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB is not available"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB failed to open"));
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
    });
  } finally {
    db.close();
  }
}

export async function savePendingFile(accountId: string, file: File, choice: PendingChoice | null = null,
  result: BrowserCheckResult | null = null, checkoutId?: string): Promise<void> {
  const record: StoredRecord = {
    accountId,
    checkoutId,
    blob: file,
    name: file.name,
    type: file.type || "application/pdf",
    lastModified: file.lastModified,
    choice,
    result,
    resultVersion: result ? CHECK_RESULT_VERSION : null,
    savedAt: Date.now(),
  };
  await withStore("readwrite", (s) => s.put(record, KEY));
}

const CHECKOUT_KEY = "pdftoua:waiting-checkout";

/** IndexedDB is shared across tabs. Bind the entire selection to this tab before redirecting. */
export async function prepareCheckout(accountId: string, file: File, choice: PendingChoice, result: BrowserCheckResult) {
  const checkoutId = crypto.randomUUID();
  await savePendingFile(accountId, file, choice, result, checkoutId);
  sessionStorage.setItem(CHECKOUT_KEY, checkoutId);
  return checkoutId;
}

export function matchesCheckout(pending: PendingFile | null, returnedId: string | null): boolean {
  try {
    return !!returnedId && pending?.checkoutId === returnedId && returnedId === sessionStorage.getItem(CHECKOUT_KEY);
  } catch {
    return false;
  }
}

export async function loadPendingFile(accountId: string): Promise<PendingFile | null> {
  try {
    const rec = await withStore<StoredRecord | undefined>("readonly", (s) => s.get(KEY));
    if (!rec?.blob) return null;
    if (Date.now() - rec.savedAt > MAX_AGE_MS) {
      await clearPendingFile();
      return null;
    }
    if (rec.accountId !== accountId) return null;
    const file = new File([rec.blob], rec.name, { type: rec.type, lastModified: rec.lastModified });
    return {
      file,
      choice: rec.choice ?? null,
      result: rec.result ?? null,
      resultVersion: typeof rec.resultVersion === "number" ? rec.resultVersion : null,
      savedAt: rec.savedAt,
      checkoutId: rec.checkoutId,
    };
  } catch {
    return null;
  }
}

export async function clearPendingFile(): Promise<void> {
  try {
    await withStore("readwrite", (s) => s.delete(KEY));
  } catch {}
}
