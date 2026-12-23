/** Fachada do sistema de saves (slots em IndexedDB agrupados por personagem). */

import { limparEditsSavesIdb } from "../mundo/voxel/cacheEditsIdb.js";
import { garantirArmazenamentoPersistente } from "./idb.js";
import { migrarSaveLegado } from "./migracao.js";
import { agruparPorPersonagem } from "./personagem.js";
import { reconciliarPendentes } from "./sessao.js";
import { apagarSlots, listarMetadados } from "./slots.js";

export * from "./sessao.js";
export { agruparPorPersonagem } from "./personagem.js";
export { alocarProximoSlot } from "./slots.js";
export { exportarSlot, exportarTodos, importarArquivo } from "./transferencia.js";
export { montarResumoSlot } from "./resumo.js";
export { garantirArmazenamentoPersistente };

/**
 * Boot do sistema: sobe backups pendentes e migra o save antigo.
 * @param {Parameters<typeof migrarSaveLegado>[0]} [ctxResumo]
 */
export async function iniciarSistemaSaves(ctxResumo) {
  try {
    await reconciliarPendentes();
    await migrarSaveLegado(ctxResumo);
  } catch (erro) {
    console.error("[save] falha ao iniciar saves", erro);
  }
}

/** Grupos de personagem para o título. */
export async function listarPersonagens() {
  return agruparPorPersonagem(await listarMetadados());
}

/**
 * Apaga slots e os edits de voxel deles (namespace só some se nenhum
 * slot restante ainda apontar para ele).
 * @param {number[]} slots
 */
export async function excluirSlots(slots) {
  const alvo = new Set(slots.map(Number));
  const metas = await listarMetadados();
  const apagar = metas.filter((m) => alvo.has(m.slot));
  const restantes = metas.filter((m) => !alvo.has(m.slot));
  const emUso = new Set(restantes.map((m) => m.namespaceEdits));
  const namespaces = apagar
    .map((m) => m.namespaceEdits)
    .filter((ns) => ns && !emUso.has(ns));
  await apagarSlots([...alvo]);
  await limparEditsSavesIdb(namespaces);
}
