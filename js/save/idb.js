/** Acesso baixo nível ao IndexedDB dos saves. */

import { DB_SAVES, DB_SAVES_VERSAO, STORE_SLOTS } from "./constantes.js";

/** @type {Promise<IDBDatabase> | null} */
let dbPromise = null;

export function abrirDbSaves() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("sem-indexeddb"));
  }
  dbPromise = new Promise((resolve, reject) => {
    let req;
    try {
      req = indexedDB.open(DB_SAVES, DB_SAVES_VERSAO);
    } catch (erro) {
      dbPromise = null;
      reject(erro);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SLOTS)) {
        const store = db.createObjectStore(STORE_SLOTS, { keyPath: "slot" });
        store.createIndex("porSalvoEm", "salvoEm", { unique: false });
        store.createIndex("porPersonagem", "idPersonagem", { unique: false });
      }
    };
    req.onblocked = () => console.warn("[save] IndexedDB bloqueado por outra aba");
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error("idb-open"));
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };
  });
  return dbPromise;
}

/**
 * @template T
 * @param {IDBRequest<T>} req
 * @returns {Promise<T>}
 */
export function requisicao(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("idb-req"));
  });
}

function fimTransacao(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error("idb-abort"));
    tx.onerror = () => reject(tx.error || new Error("idb-tx"));
  });
}

/**
 * Roda `fn` com a store de slots aberta numa única transação.
 * @template T
 * @param {IDBTransactionMode} modo
 * @param {(store: IDBObjectStore) => T | Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function comStoreSlots(modo, fn) {
  const db = await abrirDbSaves();
  const tx = db.transaction(STORE_SLOTS, modo);
  const fim = fimTransacao(tx);
  const resultado = await fn(tx.objectStore(STORE_SLOTS));
  await fim;
  return resultado;
}

/** Pede ao navegador para não despejar o storage (best-effort; chamar em gesto do usuário). */
export async function garantirArmazenamentoPersistente() {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted?.()) return true;
    return !!(await navigator.storage.persist());
  } catch {
    return false;
  }
}
