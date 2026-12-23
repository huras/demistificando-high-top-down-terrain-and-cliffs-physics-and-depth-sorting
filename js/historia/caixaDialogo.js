/**
 * Caixa de diálogo de história (estilo VN): retrato, placa de nome,
 * texto em máquina de escrever e escolhas. Lê `estado.dialogo` quando
 * `historia === true`; balões de NPC continuam no dialogoBalao.
 */

import { estado, avisar } from "../jogo/estado.js";

const CHARS_POR_S = 52;
const PAUSA_FORTE_S = 0.2;
const PAUSA_FRACA_S = 0.08;
const FORTES = new Set([".", "!", "?", "…"]);
const FRACAS = new Set([",", ";", ":", "—"]);
/** A mesma tecla que confirmou a escolha não pode avançar a fala seguinte. */
const ENGOLIR_MS = 160;

/** @type {HTMLElement | null} */
let raiz = null;
let els = null;
let assinatura = "";
let linha = "";
let mostrados = 0;
let acumulado = 0;
let pausa = 0;
let escolhaIdx = 0;
let escolhasVisiveis = false;
let engolirAte = 0;

function garantirDom() {
  if (raiz) return raiz;
  const host = document.getElementById("jogo-hud") || document.body;
  raiz = document.createElement("div");
  raiz.className = "hist-dlg";
  raiz.hidden = true;
  raiz.setAttribute("role", "dialog");
  raiz.setAttribute("aria-live", "polite");
  raiz.innerHTML = `
    <div class="hist-dlg__retrato" data-hd-retrato hidden><img alt="" draggable="false" /></div>
    <div class="hist-dlg__caixa">
      <p class="hist-dlg__nome" data-hd-nome></p>
      <p class="hist-dlg__texto" data-hd-texto></p>
      <div class="hist-dlg__escolhas" data-hd-escolhas role="listbox" hidden></div>
      <span class="hist-dlg__seta" data-hd-seta aria-hidden="true"></span>
    </div>`;
  host.appendChild(raiz);
  const letterbox = document.createElement("div");
  letterbox.className = "hist-letterbox";
  letterbox.setAttribute("aria-hidden", "true");
  letterbox.innerHTML = "<i></i><i></i>";
  host.appendChild(letterbox);
  els = {
    retrato: raiz.querySelector("[data-hd-retrato]"),
    img: raiz.querySelector("[data-hd-retrato] img"),
    nome: raiz.querySelector("[data-hd-nome]"),
    texto: raiz.querySelector("[data-hd-texto]"),
    escolhas: raiz.querySelector("[data-hd-escolhas]"),
    seta: raiz.querySelector("[data-hd-seta]"),
  };
  raiz.addEventListener("click", aoClicar);
  window.addEventListener("keydown", aoTecla, true);
  return raiz;
}

function dialogoAtivo() {
  const dlg = estado.dialogo;
  return dlg?.historia ? dlg : null;
}

function naUltimaLinha(dlg) {
  return (dlg.i | 0) >= (dlg.linhas?.length || 1) - 1;
}

function temEscolhas(dlg) {
  return !!(dlg.escolhas?.length && naUltimaLinha(dlg));
}

function aoClicar(ev) {
  const dlg = dialogoAtivo();
  if (!dlg) return;
  const btn = ev.target.closest("[data-hd-escolha]");
  if (btn) {
    escolher(Number(btn.dataset.hdEscolha));
    return;
  }
  avancarCaixaDialogo();
}

function aoTecla(ev) {
  const dlg = dialogoAtivo();
  if (!dlg || !escolhasVisiveis) return;
  const k = ev.code;
  if (k === "ArrowUp" || k === "KeyW") {
    mudarEscolha(-1);
  } else if (k === "ArrowDown" || k === "KeyS") {
    mudarEscolha(1);
  } else if (k === "Enter" || k === "Space" || k === "KeyE" || k === "KeyR") {
    escolher(escolhaIdx);
  } else {
    return;
  }
  ev.preventDefault();
  ev.stopPropagation();
}

function mudarEscolha(passo) {
  const dlg = dialogoAtivo();
  const n = dlg?.escolhas?.length || 0;
  if (!n) return;
  escolhaIdx = (escolhaIdx + passo + n) % n;
  pintarEscolhas(dlg);
}

function escolher(i) {
  const dlg = dialogoAtivo();
  const opcao = dlg?.escolhas?.[i];
  if (!opcao) return;
  estado.dialogo = null;
  escolhasVisiveis = false;
  engolirAte = performance.now() + ENGOLIR_MS;
  dlg.aoEscolher?.(opcao.id);
  avisar();
}

function pintarEscolhas(dlg) {
  const lista = dlg.escolhas || [];
  els.escolhas.innerHTML = lista
    .map(
      (e, i) =>
        `<button type="button" role="option" class="hist-dlg__escolha${i === escolhaIdx ? " is-ativa" : ""}" aria-selected="${i === escolhaIdx}" data-hd-escolha="${i}"></button>`,
    )
    .join("");
  const botoes = els.escolhas.querySelectorAll("button");
  for (let i = 0; i < botoes.length; i++) botoes[i].textContent = lista[i].rotulo;
}

function linhaCompleta() {
  return mostrados >= linha.length;
}

/** Primeiro toque completa a linha; o segundo avança (ou não, se há escolhas). */
export function avancarCaixaDialogo() {
  const dlg = dialogoAtivo();
  if (!dlg) return false;
  if (performance.now() < engolirAte) return true;
  if (!linhaCompleta()) {
    mostrados = linha.length;
    pausa = 0;
    els.texto.textContent = linha;
    return true;
  }
  return false;
}

/** true enquanto a máquina de escrever ainda não terminou a linha atual. */
export function caixaDialogoDigitando() {
  return !!dialogoAtivo() && !linhaCompleta();
}

function abrirLinha(dlg) {
  linha = String(dlg.linhas?.[dlg.i | 0] ?? "");
  mostrados = 0;
  acumulado = 0;
  pausa = 0;
  els.nome.textContent = dlg.nome || "";
  els.nome.hidden = !dlg.nome;
  els.texto.textContent = "";
  if (dlg.retrato) {
    if (els.img.getAttribute("src") !== dlg.retrato) els.img.src = dlg.retrato;
    els.retrato.hidden = false;
  } else {
    els.retrato.hidden = true;
  }
  raiz.classList.toggle("tem-retrato", !!dlg.retrato);
  escolhasVisiveis = false;
  els.escolhas.hidden = true;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) mostrados = linha.length;
}

function digitar(dt) {
  if (linhaCompleta()) return;
  if (pausa > 0) {
    pausa -= dt;
    return;
  }
  acumulado += dt * CHARS_POR_S;
  let mudou = false;
  while (acumulado >= 1 && mostrados < linha.length) {
    acumulado -= 1;
    const c = linha[mostrados++];
    mudou = true;
    const prox = linha[mostrados];
    if (FORTES.has(c) && prox !== c && prox !== undefined) {
      pausa = PAUSA_FORTE_S;
      acumulado = 0;
      break;
    }
    if (FRACAS.has(c)) {
      pausa = PAUSA_FRACA_S;
      acumulado = 0;
      break;
    }
  }
  if (mudou) els.texto.textContent = linha.slice(0, mostrados);
}

/** Chamar todo frame (tick leve da UI). */
export function tickCaixaDialogo(dt) {
  const dlg = dialogoAtivo();
  if (!dlg) {
    if (raiz && !raiz.hidden) {
      raiz.hidden = true;
      raiz.classList.remove("is-aberta");
      assinatura = "";
      escolhasVisiveis = false;
    }
    return;
  }
  garantirDom();
  const sig = `${dlg.nome}|${dlg.i}|${dlg.linhas?.[dlg.i | 0] ?? ""}|${dlg.retrato || ""}`;
  if (sig !== assinatura) {
    const abrindo = !assinatura;
    assinatura = sig;
    abrirLinha(dlg);
    if (abrindo) {
      escolhaIdx = 0;
      raiz.hidden = false;
      raiz.classList.remove("is-aberta");
      void raiz.offsetWidth;
      raiz.classList.add("is-aberta");
    }
  }
  digitar(Math.max(0, dt || 0));
  const completa = linhaCompleta();
  const mostrarEscolhas = completa && temEscolhas(dlg);
  if (mostrarEscolhas && !escolhasVisiveis) {
    escolhasVisiveis = true;
    escolhaIdx = Math.min(escolhaIdx, dlg.escolhas.length - 1);
    pintarEscolhas(dlg);
    els.escolhas.hidden = false;
  }
  els.seta.classList.toggle("is-visivel", completa && !mostrarEscolhas);
}
