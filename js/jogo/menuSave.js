/** Página "Salvar" do menu do jogo: salvar, salvar como novo, carregar outro, voltar ao título. */

import { estado, salvar, salvarComoNovo } from "./estado.js";
import { t } from "./i18n.js";
import { confirmarAcao } from "../ui/confirmar.js";
import { formatarDataSave, formatarTempoJogo } from "../save/formato.js";
import { esvaziarFilaSaves, sessaoAtiva } from "../save/sessao.js";
import { flushEditsIdb } from "../mundo/voxel/storeMundo.js";

function escHtml(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function htmlMenuSave() {
  const s = sessaoAtiva();
  const info = s
    ? `<p class="menu-save__info">${escHtml(
        t("titulo.menuJogo.slotInfo", {
          n: s.slot,
          tempo: formatarTempoJogo(estado.tempoJogoMs),
          quando: s.salvoEm ? formatarDataSave(s.salvoEm) : t("titulo.menuJogo.nuncaSalvo"),
        }),
      )}</p>`
    : "";
  return `<div class="menu-save">
    ${info}
    <p class="menu-save__nota">${escHtml(t("titulo.menuJogo.nota"))}</p>
    <div class="menu-save__acoes">
      <button type="button" data-act="salvar">${escHtml(t("titulo.menuJogo.salvar"))}</button>
      <button type="button" data-act="salvar-novo">${escHtml(t("titulo.menuJogo.salvarNovo"))}</button>
      <button type="button" data-act="carregar-outro">${escHtml(t("titulo.menuJogo.carregarOutro"))}</button>
      <button type="button" data-act="voltar-titulo">${escHtml(t("titulo.menuJogo.voltarTitulo"))}</button>
    </div>
  </div>`;
}

async function sairParaTitulo(view) {
  const ok = await confirmarAcao({
    titulo: t(view === "saves" ? "titulo.menuJogo.confirmarCarregar" : "titulo.menuJogo.confirmarTitulo"),
    texto: t("titulo.menuJogo.confirmarTexto"),
    confirmar: t("titulo.confirmar.sim"),
    cancelar: t("titulo.confirmar.nao"),
  });
  if (!ok) return;
  salvar({ silencioso: true });
  await Promise.all([esvaziarFilaSaves(), flushEditsIdb()]);
  const url = new URL(location.href);
  url.searchParams.delete("slot");
  if (view) url.searchParams.set("titulo", view);
  else url.searchParams.delete("titulo");
  location.href = url.toString();
}

/**
 * @param {string} act
 * @returns {boolean} true se tratou
 */
export function tratarAcaoMenuSave(act) {
  if (act === "salvar") {
    salvar();
    return true;
  }
  if (act === "salvar-novo") {
    void salvarComoNovo();
    return true;
  }
  if (act === "carregar-outro") {
    void sairParaTitulo("saves");
    return true;
  }
  if (act === "voltar-titulo") {
    void sairParaTitulo(null);
    return true;
  }
  return false;
}
