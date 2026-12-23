/** Leitura de gamepad por borda (apertou neste frame) com auto-repeat no direcional. */

const ATRASO_REPETE_MS = 380;
const INTERVALO_REPETE_MS = 120;
const ZONA_MORTA = 0.55;

export function criarLeitorPad() {
  /** @type {Map<string, { desde: number, ultimo: number }>} */
  const segurando = new Map();

  function lerBruto() {
    const pads = navigator.getGamepads?.() || [];
    const out = { cima: false, baixo: false, esq: false, dir: false, a: false, b: false, qualquer: false };
    for (const pad of pads) {
      if (!pad) continue;
      const b = pad.buttons;
      const ay = pad.axes[1] || 0;
      const ax = pad.axes[0] || 0;
      out.cima ||= !!b[12]?.pressed || ay < -ZONA_MORTA;
      out.baixo ||= !!b[13]?.pressed || ay > ZONA_MORTA;
      out.esq ||= !!b[14]?.pressed || ax < -ZONA_MORTA;
      out.dir ||= !!b[15]?.pressed || ax > ZONA_MORTA;
      out.a ||= !!b[0]?.pressed;
      out.b ||= !!b[1]?.pressed;
      for (let i = 0; i < b.length; i++) if (b[i]?.pressed) out.qualquer = true;
    }
    return out;
  }

  /** @returns {{ cima: boolean, baixo: boolean, esq: boolean, dir: boolean, a: boolean, b: boolean, qualquer: boolean }} */
  return function lerBorda() {
    const agora = performance.now();
    const bruto = lerBruto();
    const out = {};
    for (const k of Object.keys(bruto)) {
      if (!bruto[k]) {
        segurando.delete(k);
        out[k] = false;
        continue;
      }
      const s = segurando.get(k);
      if (!s) {
        segurando.set(k, { desde: agora, ultimo: agora });
        out[k] = true;
        continue;
      }
      const direcional = k === "cima" || k === "baixo" || k === "esq" || k === "dir";
      if (direcional && agora - s.desde > ATRASO_REPETE_MS && agora - s.ultimo > INTERVALO_REPETE_MS) {
        s.ultimo = agora;
        out[k] = true;
      } else {
        out[k] = false;
      }
    }
    return out;
  };
}
