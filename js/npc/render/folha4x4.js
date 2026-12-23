/**
 * Folhas de gente 4x4 (wergan / manifest do Pokemon AI):
 * linhas = baixo, esquerda, direita, cima; colunas = quadros do walk (0 = parado).
 */

const DISPLAY_SCALE = 0.5;

/** @type {Map<string, { img: HTMLImageElement, pronta: boolean }>} */
const cache = new Map();

/** @returns {{ img: HTMLImageElement, pronta: boolean }} */
export function folha4x4(url) {
  let f = cache.get(url);
  if (f) return f;
  const img = new Image();
  img.decoding = "async";
  f = { img, pronta: false };
  img.onload = () => {
    f.pronta = true;
  };
  img.onerror = () => console.warn("[npc] folha 4x4 não carregou", url);
  img.src = encodeURI(url);
  cache.set(url, f);
  return f;
}

export function ladoQuadro4x4(img) {
  return Math.floor(img.width / 4);
}

export const ESCALA_FOLHA_4X4 = DISPLAY_SCALE;

/**
 * @param {HTMLImageElement} img
 * @param {number} dir 0 baixo, 1 esquerda, 2 direita, 3 cima
 * @param {number} frame 0..3
 * @param {HTMLCanvasElement} [destino] reaproveita o canvas
 */
export function quadro4x4(img, dir, frame, destino) {
  const lado = ladoQuadro4x4(img);
  const tela = destino || document.createElement("canvas");
  if (tela.width !== lado) tela.width = lado;
  if (tela.height !== lado) tela.height = lado;
  const ctx = tela.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, lado, lado);
  const linha = ((dir | 0) % 4 + 4) % 4;
  const col = ((frame | 0) % 4 + 4) % 4;
  ctx.drawImage(img, col * lado, linha * lado, lado, lado, 0, 0, lado, lado);
  return tela;
}
