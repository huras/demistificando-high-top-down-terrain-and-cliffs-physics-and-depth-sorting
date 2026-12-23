/** Migra o save único antigo (localStorage) para um slot e normaliza versões. */

import {
  CHAVE_MIGRADO_LEGADO,
  CHAVE_SAVE_LEGADO,
  CHAVE_ULTIMO_SLOT,
  VERSAO_SAVE,
} from "./constantes.js";
import { gerarIdPersonagem } from "./personagem.js";
import { montarResumoSlot } from "./resumo.js";
import { alocarProximoSlot, gravarSlot } from "./slots.js";

function lerLegado() {
  try {
    if (localStorage.getItem(CHAVE_MIGRADO_LEGADO)) return null;
    return JSON.parse(localStorage.getItem(CHAVE_SAVE_LEGADO) || "null");
  } catch {
    return null;
  }
}

/**
 * Importa o `demo-jogo-v1` para o próximo slot livre, uma vez só.
 * Os edits de voxel continuam no namespace antigo (`namespaceEdits`).
 * A chave antiga fica intacta como backup.
 * @param {Parameters<typeof montarResumoSlot>[1]} [ctxResumo]
 * @returns {Promise<number | null>} slot criado
 */
export async function migrarSaveLegado(ctxResumo = {}) {
  const dados = lerLegado();
  if (!dados) return null;
  const slot = await alocarProximoSlot();
  const agora = Date.now();
  await gravarSlot({
    slot,
    idPersonagem: gerarIdPersonagem(),
    nomeSave: null,
    namespaceEdits: CHAVE_SAVE_LEGADO,
    criadoEm: agora,
    salvoEm: agora,
    tempoJogoMs: Number(dados.tempoJogoMs) || 0,
    resumo: montarResumoSlot(dados, ctxResumo),
    dados,
  });
  try {
    localStorage.setItem(CHAVE_MIGRADO_LEGADO, String(slot));
    if (!localStorage.getItem(CHAVE_ULTIMO_SLOT)) localStorage.setItem(CHAVE_ULTIMO_SLOT, String(slot));
  } catch {
    /* sem armazenamento */
  }
  return slot;
}

/**
 * Upgrade de registro antigo para VERSAO_SAVE (passos encadeados por versão).
 * @param {object} registro
 */
export function migrarRegistro(registro) {
  if (!registro) return registro;
  const versao = Number(registro.versao) || 1;
  if (versao > VERSAO_SAVE) {
    console.warn("[save] registro de versão mais nova que o jogo", versao);
  }
  return registro;
}
