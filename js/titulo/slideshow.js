/**
 * Slideshow de artes atrás do menu (port de loginSplash do Pokemon AI):
 * duas <img> empilhadas, crossfade por classe, pré-carrega as próximas.
 */

const PASTA = "assets/splash/";
const SLIDE_MS = 11000;
const CROSSFADE_MS = 1400;
const PRE_CARGA = 3;

function embaralhar(lista) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function preCarregar(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

async function lerManifesto() {
  try {
    const res = await fetch(`${PASTA}manifest.json`);
    if (!res.ok) throw new Error(String(res.status));
    const lista = await res.json();
    if (Array.isArray(lista) && lista.length) return lista.map(String);
  } catch (erro) {
    console.warn("[titulo] manifesto de splash indisponível", erro);
  }
  return [];
}

const url = (nome) => PASTA + encodeURIComponent(nome);

/**
 * @param {{ quadro: HTMLElement, imgA: HTMLImageElement, imgB: HTMLImageElement }} els
 */
export function criarSlideshow({ quadro, imgA, imgB }) {
  const reduzir = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  let slides = [];
  let indice = 0;
  let frenteA = true;
  let timer = 0;
  let girando = false;
  let liberado = false;

  quadro.style.setProperty("--splash-crossfade-ms", `${CROSSFADE_MS}ms`);

  function mostrar(i, instantaneo = false) {
    if (!slides.length || liberado) return;
    indice = ((i % slides.length) + slides.length) % slides.length;
    const src = url(slides[indice]);
    if (instantaneo) {
      imgA.src = src;
      imgA.classList.add("is-visivel");
      imgB.classList.remove("is-visivel");
      frenteA = true;
      return;
    }
    const frente = frenteA ? imgA : imgB;
    const tras = frenteA ? imgB : imgA;
    tras.src = src;
    tras.classList.add("is-visivel");
    frente.classList.remove("is-visivel");
    frenteA = !frenteA;
    const prox = slides[(indice + PRE_CARGA) % slides.length];
    if (prox) void preCarregar(url(prox));
  }

  function agendar() {
    if (liberado || !girando || reduzir || slides.length < 2) return;
    timer = window.setTimeout(() => {
      mostrar(indice + 1);
      agendar();
    }, SLIDE_MS);
  }

  const pronto = (async () => {
    slides = embaralhar(await lerManifesto());
    if (!slides.length || liberado) return;
    await preCarregar(url(slides[0]));
    if (liberado) return;
    mostrar(0, true);
    slides.slice(1, 1 + PRE_CARGA).forEach((n) => void preCarregar(url(n)));
  })();

  return {
    pronto,
    iniciar() {
      if (girando || liberado) return;
      girando = true;
      agendar();
    },
    liberar() {
      liberado = true;
      girando = false;
      clearTimeout(timer);
    },
  };
}
