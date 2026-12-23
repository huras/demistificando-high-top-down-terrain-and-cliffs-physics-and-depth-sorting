/** Trilha forçada pela história (cenas da abertura). null = segue o mundo. */

/** @type {string | null} */
let chave = null;

export function definirBgmHistoria(nova) {
  chave = nova || null;
}

export function bgmHistoria() {
  return chave;
}
