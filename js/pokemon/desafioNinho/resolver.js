import { DESAFIOS_POR_ESPECIE } from "./desafiosCatalogo.js";
import {
  normalizarEsperaMs,
  normalizarQuantidadeGuardioes,
  TIPO_DESAFIO,
} from "./tipos.js";

/**
 * Default estável por espécie (hash da chave → 2..4 guardiões).
 * @param {string} chave
 */
function desafioPadrao(chave) {
  const s = String(chave || "pidgey");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const q = 2 + ((h >>> 0) % 3);
  return {
    tipo: TIPO_DESAFIO.DERROTAR_GUARDIOES,
    quantidade: q,
    incluirPreEvo: true,
  };
}

/**
 * @param {string|null|undefined} chave
 * @returns {{ tipo: string, berryKey?: string, materialKey?: string, quantidade: number, esperaMs?: number, incluirPreEvo: boolean }}
 */
export function desafioDaEspecie(chave) {
  const key = String(chave || "");
  const bruto = DESAFIOS_POR_ESPECIE[key] || desafioPadrao(key);
  const tipo = bruto.tipo || TIPO_DESAFIO.DERROTAR_GUARDIOES;

  if (tipo === TIPO_DESAFIO.BERRY_ESPERA) {
    return {
      tipo,
      berryKey: String(bruto.berryKey || "oran"),
      quantidade: Math.max(1, bruto.quantidade | 0 || 1),
      esperaMs: normalizarEsperaMs(bruto.esperaMs),
      incluirPreEvo: true,
    };
  }
  if (tipo === TIPO_DESAFIO.MATERIAL_ESPERA) {
    return {
      tipo,
      materialKey: String(bruto.materialKey || "stone"),
      quantidade: Math.max(1, bruto.quantidade | 0 || 1),
      esperaMs: normalizarEsperaMs(bruto.esperaMs),
      incluirPreEvo: true,
    };
  }
  return {
    tipo: TIPO_DESAFIO.DERROTAR_GUARDIOES,
    quantidade: normalizarQuantidadeGuardioes(bruto.quantidade),
    incluirPreEvo: bruto.incluirPreEvo !== false,
  };
}

/** @param {string|null|undefined} chave */
export function desafioEhDeposito(chave) {
  const d = desafioDaEspecie(chave);
  return (
    d.tipo === TIPO_DESAFIO.BERRY_ESPERA || d.tipo === TIPO_DESAFIO.MATERIAL_ESPERA
  );
}

/** @param {string|null|undefined} chave */
export function desafioEhGuardioes(chave) {
  return desafioDaEspecie(chave).tipo === TIPO_DESAFIO.DERROTAR_GUARDIOES;
}
