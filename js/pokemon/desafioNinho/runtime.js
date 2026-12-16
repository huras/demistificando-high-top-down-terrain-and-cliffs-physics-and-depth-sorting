/**
 * Depósito, espera, desbloqueio e progresso de guardiões.
 */
import { ajustarItem, contarItem } from "../party.js";
import { nomeDoItem } from "../../jogo/nomeItem.js";
import { t } from "../../jogo/i18n.js";
import { TIPO_ITEM } from "../../wild/catalogo.js";
import { desafioDaEspecie } from "./resolver.js";
import {
  garantirEntrada,
  listarAguardando,
  ninhoDesbloqueado,
  patchEntrada,
  statusDoNinho,
} from "./estadoDesafio.js";
import { STATUS_NINHO, TIPO_DESAFIO } from "./tipos.js";

/** Evita ciclo de import com estado.js — preenchido em boot. */
let avisarDesbloqueio = null;

/** @param {(msg: string) => void} fn */
export function definirAvisarDesbloqueioNinho(fn) {
  avisarDesbloqueio = typeof fn === "function" ? fn : null;
}

/** @type {((larId: string) => void) | null} */
let aoDesbloquear = null;

/** @param {(larId: string) => void} fn */
export function definirAoDesbloquearNinho(fn) {
  aoDesbloquear = typeof fn === "function" ? fn : null;
}

/**
 * @param {string} larId
 * @param {{ silencioso?: boolean }} [opts]
 */
export function desbloquearNinho(larId, opts = {}) {
  const id = String(larId || "");
  if (!id) return false;
  if (ninhoDesbloqueado(id)) return false;
  patchEntrada(id, {
    status: STATUS_NINHO.DESBLOQUEADO,
    prontoEm: 0,
  });
  if (aoDesbloquear) aoDesbloquear(id);
  if (!opts.silencioso && avisarDesbloqueio) {
    avisarDesbloqueio(t("ninho.desafio.desbloqueado"));
  }
  return true;
}

/**
 * @param {object} lar
 * @returns {{ ok: boolean, msg: string }}
 */
export function depositarNoNinho(lar) {
  if (!lar?.id || !lar.chave) {
    return { ok: false, msg: t("ninho.desafio.falha") };
  }
  if (ninhoDesbloqueado(lar.id)) {
    return { ok: false, msg: t("ninho.desafio.jaDesbloqueado") };
  }
  const status = statusDoNinho(lar.id);
  if (status === STATUS_NINHO.AGUARDANDO) {
    const e = garantirEntrada(lar.id);
    const resta = Math.max(0, (e.prontoEm || 0) - Date.now());
    return {
      ok: false,
      msg: t("ninho.desafio.aguardando", { tempo: formatarTempo(resta) }),
    };
  }

  const des = desafioDaEspecie(lar.chave);
  if (
    des.tipo !== TIPO_DESAFIO.BERRY_ESPERA &&
    des.tipo !== TIPO_DESAFIO.MATERIAL_ESPERA
  ) {
    return { ok: false, msg: t("ninho.desafio.naoDeposito") };
  }

  const itemKey =
    des.tipo === TIPO_DESAFIO.BERRY_ESPERA ? des.berryKey : des.materialKey;
  const meta = Math.max(1, des.quantidade | 0);
  const entrada = garantirEntrada(lar.id);
  const falta = Math.max(0, meta - (entrada.depositado | 0));
  if (falta <= 0) {
    iniciarEspera(lar.id, des.esperaMs);
    return {
      ok: true,
      msg: t("ninho.desafio.esperaIniciada", { tempo: formatarTempo(des.esperaMs) }),
    };
  }

  const tem = contarItem(itemKey);
  if (tem <= 0) {
    const nome = rotuloItem(itemKey, des.tipo);
    return { ok: false, msg: t("ninho.desafio.semItem", { item: nome, qtd: falta }) };
  }

  const usa = Math.min(tem, falta);
  ajustarItem(itemKey, -usa);
  const novo = (entrada.depositado | 0) + usa;
  patchEntrada(lar.id, { depositado: novo });

  if (novo >= meta) {
    iniciarEspera(lar.id, des.esperaMs);
    return {
      ok: true,
      msg: t("ninho.desafio.esperaIniciada", { tempo: formatarTempo(des.esperaMs) }),
    };
  }

  return {
    ok: true,
    msg: t("ninho.desafio.depositou", {
      item: rotuloItem(itemKey, des.tipo),
      atual: novo,
      meta,
    }),
  };
}

/** @param {string} larId @param {number} esperaMs */
function iniciarEspera(larId, esperaMs) {
  const ms = Math.max(1_000, esperaMs | 0);
  patchEntrada(larId, {
    status: STATUS_NINHO.AGUARDANDO,
    prontoEm: Date.now() + ms,
  });
}

/** Conclui esperas vencidas (relógio de parede — sobrevive ao save). */
export function tickDesafiosNinho() {
  const ids = listarAguardando();
  const agora = Date.now();
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    const e = garantirEntrada(id);
    if ((e.prontoEm || 0) > 0 && agora >= e.prontoEm) {
      desbloquearNinho(id);
    }
  }
}

/**
 * Derrota ou captura de guardião do próprio ninho.
 * @param {object} ator
 */
export function registrarGuardiaoRemovido(ator) {
  if (!ator?.guardiaoDesafio || !ator.larId) return false;
  if (ator._desafioContado) return false;
  ator._desafioContado = true;

  const larId = String(ator.larId);
  if (ninhoDesbloqueado(larId)) return false;

  const entrada = garantirEntrada(larId);
  const meta = Math.max(1, entrada.metaGuardioes | 0 || 1);
  const novo = Math.min(meta, (entrada.guardioesDerrotados | 0) + 1);
  patchEntrada(larId, { guardioesDerrotados: novo });

  if (novo >= meta) {
    desbloquearNinho(larId);
    return true;
  }
  return false;
}

/** @param {number} ms */
export function formatarTempo(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m}m ${r}s` : `${m}m`;
}

/** @param {string} key @param {string} tipoDesafio */
function rotuloItem(key, tipoDesafio) {
  const tipo =
    tipoDesafio === TIPO_DESAFIO.BERRY_ESPERA
      ? TIPO_ITEM.BERRY
      : TIPO_ITEM.MATERIAL;
  return nomeDoItem(key, tipo) || key;
}

/**
 * Texto curto de progresso para prompt / toast.
 * @param {object} lar
 */
export function textoProgressoNinho(lar) {
  if (!lar?.id || !lar.chave) return "";
  if (ninhoDesbloqueado(lar.id)) return t("ninho.desafio.jaDesbloqueado");

  const des = desafioDaEspecie(lar.chave);
  const e = garantirEntrada(lar.id);
  const status = e.status;

  if (des.tipo === TIPO_DESAFIO.DERROTAR_GUARDIOES) {
    const meta = e.metaGuardioes || des.quantidade;
    return t("ninho.desafio.progressoGuardiao", {
      atual: e.guardioesDerrotados | 0,
      meta,
    });
  }

  if (status === STATUS_NINHO.AGUARDANDO) {
    const resta = Math.max(0, (e.prontoEm || 0) - Date.now());
    return t("ninho.desafio.aguardando", { tempo: formatarTempo(resta) });
  }

  const itemKey =
    des.tipo === TIPO_DESAFIO.BERRY_ESPERA ? des.berryKey : des.materialKey;
  return t("ninho.desafio.progressoDeposito", {
    item: rotuloItem(itemKey, des.tipo),
    atual: e.depositado | 0,
    meta: des.quantidade,
  });
}
