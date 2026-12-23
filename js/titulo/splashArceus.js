/**
 * Abertura pulável: Arceus no espaço + logo, depois cede para o menu.
 * Usa o renderer próprio da cinemática e solta o contexto WebGL no fim
 * (o jogo cria o dele logo em seguida).
 */

import {
  avancarAbertura,
  desenharAbertura,
  ligarAbertura,
  liberarAbertura,
  obterAbertura,
} from "../cinematica/abertura/index.js";
import { criarLeitorPad } from "../ui/leitorPad.js";

const DURACAO_S = 7.2;
const FADE_SAIDA_S = 0.9;
const FADE_PULO_S = 0.35;
/** Se o Arceus não ficar pronto nesse tempo, segue direto pro título. */
const LIMITE_PREPARO_MS = 4500;

function comLimite(promessa, ms) {
  return Promise.race([
    promessa,
    new Promise((_, reject) => setTimeout(() => reject(new Error("abertura-lenta")), ms)),
  ]);
}

/**
 * @param {HTMLElement} raiz `#titulo`
 * @param {{ aoPrimeiroInput?: () => void }} [opts]
 * @returns {Promise<void>} resolve quando a abertura terminou ou foi pulada
 */
export async function rodarSplashArceus(raiz, opts = {}) {
  const canvas = raiz.querySelector("[data-titulo-arceus]");
  const camada = raiz.querySelector("[data-titulo-abertura]");
  if (!canvas || !camada) return;

  raiz.classList.add("is-abertura");
  try {
    await comLimite(ligarAbertura(canvas), LIMITE_PREPARO_MS);
  } catch (erro) {
    console.warn("[titulo] abertura indisponível", erro);
    soltar();
    raiz.classList.remove("is-abertura");
    return;
  }

  const lerPad = criarLeitorPad();
  lerPad();
  await new Promise((resolve) => {
    let tempo = 0;
    let saindo = 0;
    let fimSaida = FADE_SAIDA_S;
    let ultimo = 0;
    let raf = 0;

    function pular() {
      opts.aoPrimeiroInput?.();
      if (saindo) return;
      saindo = tempo;
      fimSaida = FADE_PULO_S;
      raiz.style.setProperty("--abertura-fade-s", `${FADE_PULO_S}s`);
      raiz.classList.add("is-abertura-saindo");
    }

    function aoTecla(ev) {
      if (ev.repeat) return;
      pular();
    }

    function quadro(agora) {
      const dt = ultimo ? Math.min(0.05, (agora - ultimo) / 1000) : 0.016;
      ultimo = agora;
      tempo += dt;
      avancarAbertura(dt);
      desenharAbertura();
      raiz.style.setProperty("--abertura-t", tempo.toFixed(3));
      if (!saindo && tempo >= DURACAO_S) {
        saindo = tempo;
        raiz.style.setProperty("--abertura-fade-s", `${FADE_SAIDA_S}s`);
        raiz.classList.add("is-abertura-saindo");
      }
      if (lerPad().qualquer) pular();
      if (saindo && tempo - saindo >= fimSaida) {
        fechar();
        return;
      }
      raf = requestAnimationFrame(quadro);
    }

    function fechar() {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", aoTecla, true);
      camada.removeEventListener("pointerdown", pular);
      resolve();
    }

    window.addEventListener("keydown", aoTecla, true);
    camada.addEventListener("pointerdown", pular);
    raiz.classList.add("is-abertura-ativa");
    raf = requestAnimationFrame(quadro);
  });

  soltar();
  raiz.classList.remove("is-abertura", "is-abertura-ativa", "is-abertura-saindo");
}

function soltar() {
  const renderer = obterAbertura()?.renderer;
  liberarAbertura();
  try {
    renderer?.forceContextLoss?.();
  } catch {
    /* contexto já perdido */
  }
}
