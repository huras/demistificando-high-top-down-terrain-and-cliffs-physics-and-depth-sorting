/**
 * Proximidade e rótulo do prompt E para depósito / consulta de desafio.
 */
import { t } from "../../jogo/i18n.js";
import { desafioDaEspecie, desafioEhDeposito } from "./resolver.js";
import {
  garantirEntrada,
  ninhoDesbloqueado,
  statusDoNinho,
} from "./estadoDesafio.js";
import { formatarTempo, textoProgressoNinho } from "./runtime.js";
import { STATUS_NINHO, TIPO_DESAFIO } from "./tipos.js";

const RAIO_NINHO = 2.6;
const RAIO2 = RAIO_NINHO * RAIO_NINHO;

/** @type {(() => Iterable<object|null|undefined>) | null} */
let listarLares = null;

/** @param {() => Iterable<object|null|undefined>} fn */
export function definirListarLaresDesafio(fn) {
  listarLares = typeof fn === "function" ? fn : null;
}

/**
 * @param {number} x
 * @param {number} y
 * @returns {object|null}
 */
export function ninhoDesafioPerto(x, y) {
  if (!listarLares) return null;
  let melhor = null;
  let melhorD = RAIO2;
  for (const lar of listarLares()) {
    if (!lar || !lar.id || !lar.chave) continue;
    if (ninhoDesbloqueado(lar.id)) continue;
    const dx = lar.x - x;
    const dy = lar.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 > melhorD) continue;
    melhorD = d2;
    melhor = lar;
  }
  return melhor;
}

/**
 * Ação de contexto para o chip E (ou null).
 * @param {{ x: number, y: number, z?: number }} corpo
 */
export function promptDesafioNinho(corpo) {
  if (!corpo) return null;
  const lar = ninhoDesafioPerto(corpo.x, corpo.y);
  if (!lar) return null;

  const des = desafioDaEspecie(lar.chave);
  const status = statusDoNinho(lar.id);
  const ancora = { x: lar.x, y: lar.y, z: lar.z || corpo.z || 0 };

  if (des.tipo === TIPO_DESAFIO.DERROTAR_GUARDIOES) {
    const e = garantirEntrada(lar.id);
    const meta = e.metaGuardioes || des.quantidade;
    return {
      id: "desafioNinhoInfo",
      rotulo: t("ninho.desafio.rotuloGuardiao", {
        atual: e.guardioesDerrotados | 0,
        meta,
      }),
      ancora,
      lar,
      soInfo: true,
    };
  }

  if (status === STATUS_NINHO.AGUARDANDO) {
    const e = garantirEntrada(lar.id);
    const resta = Math.max(0, (e.prontoEm || 0) - Date.now());
    return {
      id: "desafioNinhoInfo",
      rotulo: t("ninho.desafio.rotuloEspera", { tempo: formatarTempo(resta) }),
      ancora,
      lar,
      soInfo: true,
    };
  }

  if (desafioEhDeposito(lar.chave)) {
    return {
      id: "desafioNinhoDepositar",
      rotulo: t("ninho.desafio.rotuloOferecer"),
      ancora,
      lar,
    };
  }

  return {
    id: "desafioNinhoInfo",
    rotulo: t("ninho.desafio.rotuloNinho"),
    ancora,
    lar,
    soInfo: true,
  };
}

/**
 * @param {object} lar
 * @returns {string}
 */
export function dicaDesafioNinho(lar) {
  return textoProgressoNinho(lar);
}
