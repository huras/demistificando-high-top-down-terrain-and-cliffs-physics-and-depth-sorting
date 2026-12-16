/** Enums e helpers de schema dos desafios de ninho. */

export const TIPO_DESAFIO = Object.freeze({
  BERRY_ESPERA: "berry_espera",
  MATERIAL_ESPERA: "material_espera",
  DERROTAR_GUARDIOES: "derrotar_guardioes",
});

export const STATUS_NINHO = Object.freeze({
  TRANCADO: "trancado",
  AGUARDANDO: "aguardando",
  DESBLOQUEADO: "desbloqueado",
});

/** @param {unknown} bruto */
export function normalizarQuantidadeGuardioes(bruto) {
  const n = bruto | 0;
  if (n < 2) return 2;
  if (n > 5) return 5;
  return n;
}

/** @param {unknown} bruto */
export function normalizarEsperaMs(bruto) {
  const n = Number(bruto);
  if (!Number.isFinite(n) || n < 1_000) return 60_000;
  return Math.min(n, 86_400_000);
}
