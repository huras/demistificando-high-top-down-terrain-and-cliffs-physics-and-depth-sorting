/**
 * Estado esparso por larId — só entradas tocadas / desbloqueadas entram no save.
 */
import { STATUS_NINHO } from "./tipos.js";

/** @type {Map<string, { status: string, depositado: number, prontoEm: number, guardioesDerrotados: number, metaGuardioes: number }>} */
const porLar = new Map();

function entradaVazia() {
  return {
    status: STATUS_NINHO.TRANCADO,
    depositado: 0,
    prontoEm: 0,
    guardioesDerrotados: 0,
    metaGuardioes: 0,
  };
}

/** @param {string} larId */
export function garantirEntrada(larId) {
  const id = String(larId || "");
  if (!id) return entradaVazia();
  let e = porLar.get(id);
  if (!e) {
    e = entradaVazia();
    porLar.set(id, e);
  }
  return e;
}

/** @param {string} larId */
export function lerEntrada(larId) {
  const id = String(larId || "");
  return porLar.get(id) || null;
}

/** @param {string} larId */
export function statusDoNinho(larId) {
  return lerEntrada(larId)?.status || STATUS_NINHO.TRANCADO;
}

/** @param {string} larId */
export function ninhoDesbloqueado(larId) {
  return statusDoNinho(larId) === STATUS_NINHO.DESBLOQUEADO;
}

/** @param {string} larId @param {Partial<ReturnType<typeof entradaVazia>>} patch */
export function patchEntrada(larId, patch) {
  const e = garantirEntrada(larId);
  if (!patch || typeof patch !== "object") return e;
  if (patch.status != null) e.status = String(patch.status);
  if (patch.depositado != null) e.depositado = Math.max(0, patch.depositado | 0);
  if (patch.prontoEm != null) e.prontoEm = Number(patch.prontoEm) || 0;
  if (patch.guardioesDerrotados != null) {
    e.guardioesDerrotados = Math.max(0, patch.guardioesDerrotados | 0);
  }
  if (patch.metaGuardioes != null) {
    e.metaGuardioes = Math.max(0, patch.metaGuardioes | 0);
  }
  return e;
}

export function resetEstadoDesafioNinhos() {
  porLar.clear();
}

/** Persistência: só entradas não-trancadas (ou com progresso). */
export function serializarDesafioNinhos() {
  /** @type {Record<string, object>} */
  const out = {};
  for (const [id, e] of porLar) {
    if (!e) continue;
    const progresso =
      e.status !== STATUS_NINHO.TRANCADO ||
      e.depositado > 0 ||
      e.guardioesDerrotados > 0 ||
      e.prontoEm > 0;
    if (!progresso) continue;
    out[id] = {
      status: e.status,
      depositado: e.depositado | 0,
      prontoEm: e.prontoEm || 0,
      guardioesDerrotados: e.guardioesDerrotados | 0,
      metaGuardioes: e.metaGuardioes | 0,
    };
  }
  return out;
}

/** @param {unknown} bruto */
export function hidratarDesafioNinhos(bruto) {
  porLar.clear();
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return;
  const chaves = Object.keys(bruto);
  for (let i = 0; i < chaves.length; i++) {
    const id = chaves[i];
    const b = bruto[id];
    if (!b || typeof b !== "object") continue;
    const status = String(b.status || STATUS_NINHO.TRANCADO);
    const ok =
      status === STATUS_NINHO.TRANCADO ||
      status === STATUS_NINHO.AGUARDANDO ||
      status === STATUS_NINHO.DESBLOQUEADO;
    porLar.set(id, {
      status: ok ? status : STATUS_NINHO.TRANCADO,
      depositado: Math.max(0, b.depositado | 0),
      prontoEm: Number(b.prontoEm) || 0,
      guardioesDerrotados: Math.max(0, b.guardioesDerrotados | 0),
      metaGuardioes: Math.max(0, b.metaGuardioes | 0),
    });
  }
}

export function listarAguardando() {
  /** @type {string[]} */
  const ids = [];
  for (const [id, e] of porLar) {
    if (e?.status === STATUS_NINHO.AGUARDANDO) ids.push(id);
  }
  return ids;
}
