/**
 * Catálogo por espécie: receita do desafio para desbloquear cada ninho daquela espécie.
 * Espécies sem entrada usam o default do resolver.
 */
import { TIPO_DESAFIO } from "./tipos.js";

/** @typedef {{ tipo: string, berryKey?: string, materialKey?: string, quantidade?: number, esperaMs?: number, incluirPreEvo?: boolean }} DesafioNinhoDef */

/**
 * Seeds de conteúdo (loop jogável nos 3 tipos).
 * @type {Readonly<Record<string, DesafioNinhoDef>>}
 */
export const DESAFIOS_POR_ESPECIE = Object.freeze({
  rattata: {
    tipo: TIPO_DESAFIO.DERROTAR_GUARDIOES,
    quantidade: 3,
    incluirPreEvo: true,
  },
  pidgey: {
    tipo: TIPO_DESAFIO.BERRY_ESPERA,
    berryKey: "oran",
    quantidade: 3,
    esperaMs: 90_000,
  },
  caterpie: {
    tipo: TIPO_DESAFIO.BERRY_ESPERA,
    berryKey: "oran",
    quantidade: 2,
    esperaMs: 60_000,
  },
  weedle: {
    tipo: TIPO_DESAFIO.DERROTAR_GUARDIOES,
    quantidade: 2,
    incluirPreEvo: true,
  },
  oddish: {
    tipo: TIPO_DESAFIO.MATERIAL_ESPERA,
    materialKey: "oddLeaf",
    quantidade: 3,
    esperaMs: 120_000,
  },
  pikachu: {
    tipo: TIPO_DESAFIO.BERRY_ESPERA,
    berryKey: "oran",
    quantidade: 5,
    esperaMs: 150_000,
  },
  geodude: {
    tipo: TIPO_DESAFIO.MATERIAL_ESPERA,
    materialKey: "rockChip",
    quantidade: 4,
    esperaMs: 120_000,
  },
  magikarp: {
    tipo: TIPO_DESAFIO.DERROTAR_GUARDIOES,
    quantidade: 2,
    incluirPreEvo: true,
  },
  zubat: {
    tipo: TIPO_DESAFIO.DERROTAR_GUARDIOES,
    quantidade: 3,
    incluirPreEvo: true,
  },
  eevee: {
    tipo: TIPO_DESAFIO.BERRY_ESPERA,
    berryKey: "sitrus",
    quantidade: 3,
    esperaMs: 180_000,
  },
  abra: {
    tipo: TIPO_DESAFIO.MATERIAL_ESPERA,
    materialKey: "psyShard",
    quantidade: 2,
    esperaMs: 150_000,
  },
  meowth: {
    tipo: TIPO_DESAFIO.MATERIAL_ESPERA,
    materialKey: "catClaw",
    quantidade: 3,
    esperaMs: 120_000,
  },
});
