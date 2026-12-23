/**
 * Tela de título: abertura do Arceus (uma vez por sessão, pulável) →
 * slideshow de artes atrás do menu → escolha do slot → saída em letterbox.
 * Resolve com o slot escolhido; o boot do mundo começa depois.
 */

import { t } from "../jogo/i18n.js";
import { criarAudioTitulo } from "./audioTitulo.js";
import { montarMenuTitulo } from "./menuTitulo.js";
import { criarSlideshow } from "./slideshow.js";
import { rodarSplashArceus } from "./splashArceus.js";

const CHAVE_ABERTURA_VISTA = "titulo-abertura-vista";
const SAIDA_MS = 950;

function escHtml(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => {
    if (c === "&") return "&amp;";
    if (c === "<") return "&lt;";
    if (c === ">") return "&gt;";
    if (c === '"') return "&quot;";
    return "&#39;";
  });
}

function aberturaJaVista() {
  try {
    return sessionStorage.getItem(CHAVE_ABERTURA_VISTA) === "1";
  } catch {
    return false;
  }
}

function marcarAberturaVista() {
  try {
    sessionStorage.setItem(CHAVE_ABERTURA_VISTA, "1");
  } catch {
    /* sem armazenamento */
  }
}

function montarDom(raiz) {
  raiz.innerHTML = `
    <div class="titulo__splash" data-titulo-splash aria-hidden="true">
      <img class="titulo__splash-img" data-titulo-img-a alt="" decoding="async" draggable="false" />
      <img class="titulo__splash-img" data-titulo-img-b alt="" decoding="async" draggable="false" />
      <div class="titulo__vinheta"></div>
    </div>
    <main class="titulo__palco" data-titulo-palco></main>
    <div class="titulo__abertura" data-titulo-abertura>
      <canvas class="titulo__arceus" data-titulo-arceus></canvas>
      <div class="titulo__abertura-logo">
        <span>${escHtml(t("titulo.logo.pre"))}</span>
        <strong>${escHtml(t("titulo.nomeJogo"))}</strong>
      </div>
      <p class="titulo__pular">${escHtml(t("titulo.pular"))}</p>
    </div>
    <div class="titulo__letterbox" aria-hidden="true"><i></i><i></i></div>
    <p class="titulo__aviso" role="status" aria-live="polite" data-titulo-aviso></p>
    <input type="file" accept="application/json,.json" hidden data-titulo-importar />
  `;
}

function criarAviso(raiz) {
  const el = raiz.querySelector("[data-titulo-aviso]");
  let timer = 0;
  return (msg) => {
    if (!el) return;
    clearTimeout(timer);
    el.textContent = msg;
    el.classList.add("is-visivel");
    timer = window.setTimeout(() => el.classList.remove("is-visivel"), 3200);
  };
}

/**
 * @param {{
 *   viewInicial?: "home" | "saves",
 *   pularAbertura?: boolean,
 *   aoMenuPronto?: () => void,
 * }} [opts]
 * @returns {Promise<{ slot: number, idPersonagem?: string }>}
 */
export async function rodarTitulo(opts = {}) {
  const raiz = document.getElementById("titulo");
  if (!raiz) throw new Error("titulo: #titulo ausente");
  montarDom(raiz);
  raiz.hidden = false;
  document.body.classList.add("esta-no-titulo");

  const audio = criarAudioTitulo();
  const slideshow = criarSlideshow({
    quadro: raiz.querySelector("[data-titulo-splash]"),
    imgA: raiz.querySelector("[data-titulo-img-a]"),
    imgB: raiz.querySelector("[data-titulo-img-b]"),
  });

  if (!opts.pularAbertura && !aberturaJaVista()) {
    marcarAberturaVista();
    await rodarSplashArceus(raiz, { aoPrimeiroInput: audio.destravar });
  }
  raiz.querySelector("[data-titulo-abertura]")?.remove();

  await Promise.race([slideshow.pronto, new Promise((r) => setTimeout(r, 1200))]);
  raiz.classList.add("is-menu");
  slideshow.iniciar();
  audio.tocar();

  const menu = montarMenuTitulo(raiz.querySelector("[data-titulo-palco]"), {
    viewInicial: opts.viewInicial,
    aviso: criarAviso(raiz),
  });
  opts.aoMenuPronto?.();

  const escolha = await menu.escolha;
  menu.liberar();

  raiz.classList.add("is-saindo");
  const fimAudio = audio.encerrar(SAIDA_MS);
  await new Promise((r) => setTimeout(r, SAIDA_MS));
  slideshow.liberar();
  await fimAudio;
  return escolha;
}

/** Remove o título depois que a tela de carregamento assumiu. */
export function desmontarTitulo() {
  const raiz = document.getElementById("titulo");
  document.body.classList.remove("esta-no-titulo");
  if (!raiz) return;
  raiz.hidden = true;
  raiz.innerHTML = "";
  raiz.className = "titulo";
}
