/**
 * Modal de confirmação acessível (substitui window.confirm).
 * Foco preso no diálogo, Esc cancela, Enter confirma.
 */

import { criarLeitorPad } from "./leitorPad.js";

let aberto = null;

/**
 * @param {{
 *   titulo: string,
 *   texto?: string,
 *   confirmar?: string,
 *   cancelar?: string,
 *   perigo?: boolean,
 * }} opts
 * @returns {Promise<boolean>}
 */
export function confirmarAcao(opts) {
  if (aberto) aberto.fechar(false);
  return new Promise((resolve) => {
    const anterior = document.activeElement;
    const fundo = document.createElement("div");
    fundo.className = "confirmar";
    fundo.innerHTML = `
      <div class="confirmar__caixa" role="alertdialog" aria-modal="true" aria-labelledby="confirmar-titulo" aria-describedby="confirmar-texto">
        <h2 class="confirmar__titulo" id="confirmar-titulo"></h2>
        <p class="confirmar__texto" id="confirmar-texto"></p>
        <div class="confirmar__acoes">
          <button type="button" class="confirmar__btn" data-r="nao"></button>
          <button type="button" class="confirmar__btn confirmar__btn--sim" data-r="sim"></button>
        </div>
      </div>`;
    fundo.querySelector(".confirmar__titulo").textContent = opts.titulo;
    const texto = fundo.querySelector(".confirmar__texto");
    if (opts.texto) texto.textContent = opts.texto;
    else texto.remove();
    const btnNao = fundo.querySelector('[data-r="nao"]');
    const btnSim = fundo.querySelector('[data-r="sim"]');
    btnNao.textContent = opts.cancelar || "Cancelar";
    btnSim.textContent = opts.confirmar || "Confirmar";
    if (opts.perigo) btnSim.classList.add("is-perigo");

    const lerPad = criarLeitorPad();
    let raf = 0;
    lerPad();

    function quadroPad() {
      const p = lerPad();
      if (p.esq || p.dir || p.cima || p.baixo) {
        (document.activeElement === btnSim ? btnNao : btnSim).focus();
      }
      if (p.a && (document.activeElement === btnSim || document.activeElement === btnNao)) {
        fechar(document.activeElement === btnSim);
        return;
      }
      if (p.b) {
        fechar(false);
        return;
      }
      raf = requestAnimationFrame(quadroPad);
    }

    function fechar(resposta) {
      if (aberto?.fundo !== fundo) return;
      aberto = null;
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", aoTecla, true);
      fundo.classList.add("is-saindo");
      setTimeout(() => fundo.remove(), 160);
      if (anterior instanceof HTMLElement) anterior.focus?.();
      resolve(resposta);
    }

    function aoTecla(ev) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        fechar(false);
      } else if (ev.key === "Tab") {
        ev.preventDefault();
        (document.activeElement === btnSim ? btnNao : btnSim).focus();
      } else if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
        ev.preventDefault();
        (document.activeElement === btnSim ? btnNao : btnSim).focus();
      }
      ev.stopPropagation();
    }

    fundo.addEventListener("click", (ev) => {
      if (ev.target === fundo) fechar(false);
      const r = ev.target.closest?.("[data-r]")?.dataset.r;
      if (r) fechar(r === "sim");
    });
    document.addEventListener("keydown", aoTecla, true);
    document.body.appendChild(fundo);
    aberto = { fundo, fechar };
    (opts.perigo ? btnNao : btnSim).focus();
    raf = requestAnimationFrame(quadroPad);
  });
}
