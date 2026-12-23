/**
 * Cartão de save no título (paridade com saveSlotCard do Pokemon AI):
 * título, local, tempo/data, retratos do time com nível, Pokédex e santuários.
 * Monta só a partir do `resumo` do registro — nunca toca em `dados`.
 */

import { idiomaAtual, t } from "../jogo/i18n.js";
import { criarIconeTipo } from "../jogo/tipoEscudo.js";
import { formatarDataSave, formatarTempoJogo } from "../save/formato.js";

const URL_RETRATO = (dex) => `/ref/sprites/pokemon-portraits/${dex}.png`;

function escHtml(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => {
    if (c === "&") return "&amp;";
    if (c === "<") return "&lt;";
    if (c === ">") return "&gt;";
    if (c === '"') return "&quot;";
    return "&#39;";
  });
}

export function textoLocal(local) {
  if (!local?.chave) return t("titulo.local.desconhecido");
  if (local.chave === "cidade") return local.nome || t("titulo.local.desconhecido");
  if (local.chave === "perto") return t("titulo.local.perto", { nome: local.nome || "" });
  if (local.chave === "interior") return t("titulo.local.interior");
  return t("titulo.local.selvagem");
}

export function textoEstagio(stage) {
  if (!stage) return t("titulo.estagio.complete");
  const chave = `titulo.estagio.${stage}`;
  const texto = t(chave);
  return texto === chave ? t("titulo.estagio.complete") : texto;
}

function htmlParty(party) {
  if (!party?.length) {
    return `<p class="cartao-slot__vazio">${escHtml(t("titulo.cartao.semTime"))}</p>`;
  }
  return `<ul class="cartao-slot__time" aria-label="${escHtml(t("titulo.cartao.time"))}">${party
    .map((m) => {
      const img = m.dex
        ? `<img src="${URL_RETRATO(m.dex)}" alt="" loading="lazy" decoding="async" draggable="false" />`
        : `<span class="cartao-slot__mon-sem">${escHtml((m.especieKey || "?").slice(0, 2))}</span>`;
      return `<li class="cartao-slot__mon${m.shiny ? " is-shiny" : ""}" title="${escHtml(m.especieKey)}">
        ${img}<span class="cartao-slot__nivel">${escHtml(t("titulo.cartao.nivel", { n: m.nivel }))}</span>
      </li>`;
    })
    .join("")}</ul>`;
}

function htmlSantuarios(santuarios) {
  if (!santuarios?.length) return "";
  return `<ul class="cartao-slot__santuarios" aria-label="${escHtml(t("titulo.cartao.santuarios"))}">${santuarios
    .map(
      (s) =>
        `<li class="cartao-slot__santuario" data-tipo="${escHtml(s.tipo)}"><b>${s.qtd | 0}</b></li>`,
    )
    .join("")}</ul>`;
}

/**
 * @param {object} meta registro sem `dados` (listarMetadados)
 * @param {{ indice?: number, destaque?: boolean, acoes?: boolean }} [opts]
 */
export function htmlCartaoSlot(meta, opts = {}) {
  const r = meta.resumo || {};
  const titulo = meta.nomeSave || t("titulo.cartao.titulo", { n: meta.slot });
  const quando = meta.salvoEm ? formatarDataSave(meta.salvoEm, idiomaAtual()) : t("titulo.cartao.nuncaSalvo");
  const tempo = formatarTempoJogo(meta.tempoJogoMs || 0);
  const acoes = opts.acoes === false
    ? ""
    : `<div class="cartao-slot__acoes">
        <button type="button" class="cartao-slot__btn cartao-slot__btn--jogar" data-acao="jogar" data-slot="${meta.slot}" data-nav>
          ${escHtml(t("titulo.cartao.jogar"))}
        </button>
        <button type="button" class="cartao-slot__btn" data-acao="exportar" data-slot="${meta.slot}" data-nav>
          ${escHtml(t("titulo.cartao.exportar"))}
        </button>
        <button type="button" class="cartao-slot__btn cartao-slot__btn--perigo" data-acao="excluir" data-slot="${meta.slot}" data-nav>
          ${escHtml(t("titulo.cartao.excluir"))}
        </button>
      </div>`;
  return `<article class="cartao-slot${opts.destaque ? " is-destaque" : ""}" data-slot="${meta.slot}">
    <header class="cartao-slot__topo">
      <h3 class="cartao-slot__titulo">${escHtml(titulo)}</h3>
      <span class="cartao-slot__estagio">${escHtml(textoEstagio(r.estagioHistoria))}</span>
    </header>
    <p class="cartao-slot__local">${escHtml(textoLocal(r.local))}</p>
    <p class="cartao-slot__vitais">
      <span>${escHtml(t("titulo.cartao.tempo", { tempo }))}</span>
      <span>${escHtml(t("titulo.cartao.dex", { capturados: r.capturados | 0, vistos: r.vistos | 0 }))}</span>
      <span>₽ ${(r.dinheiro | 0).toLocaleString(idiomaAtual())}</span>
    </p>
    ${htmlParty(r.party)}
    ${htmlSantuarios(r.santuarios)}
    <p class="cartao-slot__data">${escHtml(t("titulo.cartao.salvoEm", { quando }))}</p>
    ${acoes}
  </article>`;
}

/** Troca os placeholders de tipo pelos escudos do atlas (canvas). */
export function hidratarCartoes(host) {
  const itens = host.querySelectorAll(".cartao-slot__santuario[data-tipo]:not([data-pronto])");
  for (const li of itens) {
    li.dataset.pronto = "1";
    li.prepend(criarIconeTipo(li.dataset.tipo, 20, "cartao-slot__tipo"));
  }
}
