/**
 * Cópia do sprite com o tronco pintado furado — só no FX de queda,
 * pra a copa cair sem desenhar stump em cima do mesh 3D do toco.
 */

const ALPHA = 24;
/** Fração da altura opaca limpa a partir do pé. */
const FAIXA_TRONCO = 0.22;
/** Pixels de fade no topo do furo (suave pra não cortar a copa). */
const FADE_PX = 6;

/** @type {WeakMap<CanvasImageSource, HTMLCanvasElement>} */
const cache = new WeakMap();

function limites(data, w, h, y0, y1) {
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;
  let algum = false;
  for (let y = y0; y <= y1; y++) {
    const linha = y * w;
    for (let x = 0; x < w; x++) {
      if (data[(linha + x) * 4 + 3] < ALPHA) continue;
      algum = true;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (!algum) return null;
  return { minX, maxX, minY, maxY };
}

function furarTronco(img) {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (!(w > 0 && h > 0)) return null;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const tudo = limites(data, w, h, 0, h - 1);
  if (!tudo) return null;

  const alturaOpaca = tudo.maxY - tudo.minY + 1;
  const faixa = Math.max(4, Math.round(alturaOpaca * FAIXA_TRONCO));
  // PNG: Y cresce pra baixo; pé da árvore = maxY.
  const yCorte = Math.max(tudo.minY, tudo.maxY - faixa + 1);
  const yFade0 = Math.max(tudo.minY, yCorte - FADE_PX);

  for (let y = yCorte; y <= tudo.maxY; y++) {
    const linha = y * w;
    for (let x = 0; x < w; x++) {
      data[(linha + x) * 4 + 3] = 0;
    }
  }
  for (let y = yFade0; y < yCorte; y++) {
    const t = (yCorte - y) / Math.max(1, yCorte - yFade0);
    const linha = y * w;
    for (let x = 0; x < w; x++) {
      const i = (linha + x) * 4 + 3;
      data[i] = Math.round(data[i] * t);
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * @param {CanvasImageSource} img
 * @returns {HTMLCanvasElement | CanvasImageSource}
 */
export function imagemCopa(img) {
  if (!img) return null;
  let copa = cache.get(img);
  if (!copa) {
    copa = furarTronco(img);
    if (!copa) return img;
    cache.set(img, copa);
  }
  return copa;
}
