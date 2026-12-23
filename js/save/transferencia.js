/** Exportar / importar saves em JSON (backup manual — IndexedDB pode sumir). */

import { FORMATO_EXPORT, VERSAO_FORMATO_EXPORT } from "./constantes.js";
import { gerarNamespaceEdits } from "./personagem.js";
import { alocarSlots, gravarSlots, lerSlot, listarRegistros } from "./slots.js";

function carimboData(ms = Date.now()) {
  const d = new Date(ms);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
}

function envelope(registros) {
  return {
    formato: FORMATO_EXPORT,
    versaoFormato: VERSAO_FORMATO_EXPORT,
    exportadoEm: Date.now(),
    slots: registros.filter(Boolean).map((r) => ({ ...r })),
  };
}

function baixarJson(obj, nome) {
  const blob = new Blob([JSON.stringify(obj)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function registroValido(r) {
  return !!(
    r &&
    typeof r === "object" &&
    Number.isInteger(Number(r.slot)) &&
    Number(r.slot) >= 1 &&
    r.dados &&
    typeof r.dados === "object"
  );
}

/** @returns {ReturnType<typeof envelope>} */
export function lerEnvelope(bruto) {
  const dados = typeof bruto === "string" ? JSON.parse(bruto) : bruto;
  if (!dados || typeof dados !== "object") throw new Error("export-invalido");
  if (dados.formato !== FORMATO_EXPORT) throw new Error("formato-invalido");
  const versao = Number(dados.versaoFormato);
  if (!Number.isFinite(versao) || versao < 1 || versao > VERSAO_FORMATO_EXPORT) {
    throw new Error("versao-nao-suportada");
  }
  if (!Array.isArray(dados.slots) || !dados.slots.length) throw new Error("sem-slots");
  if (!dados.slots.every(registroValido)) throw new Error("slot-invalido");
  return dados;
}

export async function exportarSlot(slot) {
  const registro = await lerSlot(slot);
  if (!registro) throw new Error("slot-inexistente");
  baixarJson(envelope([registro]), `pokemon-botw-save-${registro.slot}-${carimboData(registro.salvoEm)}.json`);
}

export async function exportarTodos() {
  const registros = await listarRegistros();
  if (!registros.length) throw new Error("sem-slots");
  baixarJson(envelope(registros), `pokemon-botw-saves-${carimboData()}.json`);
}

/**
 * Cada registro vai para um slot novo (nunca sobrescreve), numa transação só.
 * Edits de voxel não viajam no JSON: o slot importado ganha namespace próprio.
 * @param {File | Blob} arquivo
 * @returns {Promise<number[]>} slots criados
 */
export async function importarArquivo(arquivo) {
  const env = lerEnvelope(await arquivo.text());
  const novos = await alocarSlots(env.slots.length);
  const registros = env.slots.map((r, i) => ({
    ...r,
    slot: novos[i],
    namespaceEdits: gerarNamespaceEdits(novos[i]),
  }));
  await gravarSlots(registros);
  return novos;
}
