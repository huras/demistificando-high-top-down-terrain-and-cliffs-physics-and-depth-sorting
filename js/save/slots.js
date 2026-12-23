/**
 * CRUD dos slots. Cada registro:
 * { slot, versao, salvoEm, criadoEm, idPersonagem, nomeSave, namespaceEdits, tempoJogoMs, resumo, dados }
 */

import { VERSAO_SAVE } from "./constantes.js";
import { comStoreSlots, requisicao } from "./idb.js";

function idValido(slot) {
  const id = Number(slot);
  return Number.isInteger(id) && id >= 1 ? id : 0;
}

/** @returns {Promise<object | null>} */
export async function lerSlot(slot) {
  const id = idValido(slot);
  if (!id) return null;
  try {
    return (await comStoreSlots("readonly", (store) => requisicao(store.get(id)))) ?? null;
  } catch (erro) {
    console.warn("[save] lerSlot falhou", erro);
    return null;
  }
}

/**
 * @param {object} registro
 * @returns {Promise<object>}
 */
export async function gravarSlot(registro) {
  const id = idValido(registro?.slot);
  if (!id) throw new Error(`slot-invalido:${registro?.slot}`);
  const linha = { ...registro, slot: id, versao: VERSAO_SAVE };
  await comStoreSlots("readwrite", (store) => {
    store.put(linha);
  });
  return linha;
}

/** Grava vários registros numa transação só. */
export async function gravarSlots(registros) {
  const lista = (registros || []).filter((r) => idValido(r?.slot));
  if (!lista.length) return;
  await comStoreSlots("readwrite", (store) => {
    for (let i = 0; i < lista.length; i++) {
      store.put({ ...lista[i], versao: VERSAO_SAVE });
    }
  });
}

/** Apaga vários slots numa transação só. */
export async function apagarSlots(slots) {
  const ids = [...new Set((slots || []).map(idValido).filter(Boolean))];
  if (!ids.length) return;
  await comStoreSlots("readwrite", (store) => {
    for (let i = 0; i < ids.length; i++) store.delete(ids[i]);
  });
}

export function apagarSlot(slot) {
  return apagarSlots([slot]);
}

/**
 * Todos os registros, mas só com metadados (sem o blob `dados`).
 * Um cursor só — a lista do título não desserializa nada além disso.
 * @returns {Promise<object[]>}
 */
export async function listarMetadados() {
  try {
    return await comStoreSlots("readonly", (store) =>
      new Promise((resolve, reject) => {
        const out = [];
        const req = store.openCursor();
        req.onsuccess = () => {
          const cursor = req.result;
          if (!cursor) {
            resolve(out);
            return;
          }
          const { dados: _dados, ...meta } = cursor.value || {};
          if (meta.slot) out.push(meta);
          cursor.continue();
        };
        req.onerror = () => reject(req.error);
      }),
    );
  } catch (erro) {
    console.warn("[save] listarMetadados falhou", erro);
    return [];
  }
}

/** Registros completos (export). */
export async function listarRegistros() {
  try {
    const linhas = await comStoreSlots("readonly", (store) => requisicao(store.getAll()));
    return Array.isArray(linhas) ? linhas.filter(Boolean) : [];
  } catch (erro) {
    console.warn("[save] listarRegistros falhou", erro);
    return [];
  }
}

export async function listarSlotsOcupados() {
  try {
    const chaves = await comStoreSlots("readonly", (store) => requisicao(store.getAllKeys()));
    return (chaves || []).map(Number).filter((n) => Number.isInteger(n) && n >= 1);
  } catch {
    return [];
  }
}

/**
 * Próximos `n` ids livres, preenchendo buracos.
 * @param {number} [n=1]
 * @param {Iterable<number>} [reservados]
 */
export async function alocarSlots(n = 1, reservados = []) {
  const ocupados = new Set([...(await listarSlotsOcupados()), ...reservados]);
  const out = [];
  let slot = 1;
  while (out.length < n) {
    if (!ocupados.has(slot)) out.push(slot);
    slot += 1;
  }
  return out;
}

export async function alocarProximoSlot() {
  return (await alocarSlots(1))[0];
}
