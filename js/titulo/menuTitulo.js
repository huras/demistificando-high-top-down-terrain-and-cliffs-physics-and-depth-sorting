/**
 * Menu do título: views "home" (continuar / novo / carregar) e "saves"
 * (personagens → cartões). Confirmações destrutivas usam o alertdialog comum.
 * Resolve com o slot escolhido; quem chama faz a saída e o boot.
 */

import { aoMudarIdioma, definirIdioma, idiomaAtual, t } from "../jogo/i18n.js";
import {
  alocarProximoSlot,
  excluirSlots,
  exportarSlot,
  exportarTodos,
  importarArquivo,
  listarPersonagens,
  ultimoSlotJogado,
} from "../save/index.js";
import { formatarTempoJogo } from "../save/formato.js";
import { confirmarAcao } from "../ui/confirmar.js";
import { hidratarCartoes, htmlCartaoSlot, textoLocal } from "./cartaoSlot.js";
import { criarLeitorPad } from "../ui/leitorPad.js";

const IDIOMAS = Object.freeze([
  Object.freeze({ id: "pt-BR", chave: "lang.ptBR" }),
  Object.freeze({ id: "en", chave: "lang.en" }),
  Object.freeze({ id: "ja", chave: "lang.ja" }),
]);

function escHtml(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => {
    if (c === "&") return "&amp;";
    if (c === "<") return "&lt;";
    if (c === ">") return "&gt;";
    if (c === '"') return "&quot;";
    return "&#39;";
  });
}

function nomeEspecie(chave) {
  if (!chave) return "";
  return chave.charAt(0).toUpperCase() + chave.slice(1);
}

/**
 * @param {HTMLElement} palco `[data-titulo-palco]`
 * @param {{ viewInicial?: "home" | "saves", aviso: (msg: string) => void }} opts
 * @returns {{ escolha: Promise<{ slot: number, idPersonagem?: string }>, liberar: () => void }}
 */
export function montarMenuTitulo(palco, opts) {
  /** @type {Awaited<ReturnType<typeof listarPersonagens>>} */
  let grupos = [];
  let view = opts.viewInicial === "saves" ? "saves" : "home";
  let ocupado = false;
  let raf = 0;
  let resolver = null;
  const lerPad = criarLeitorPad();
  lerPad();
  const entradaImport = palco.ownerDocument.querySelector("[data-titulo-importar]");

  const escolha = new Promise((resolve) => {
    resolver = resolve;
  });

  function todosSaves() {
    return grupos.flatMap((g) => g.saves);
  }

  function ultimoSave() {
    const saves = todosSaves();
    if (!saves.length) return null;
    const preferido = ultimoSlotJogado();
    return saves.find((s) => s.slot === preferido) || grupos[0]?.ultimo || null;
  }

  async function recarregar() {
    try {
      grupos = await listarPersonagens();
    } catch (erro) {
      console.error("[titulo] falha ao listar saves", erro);
      grupos = [];
      opts.aviso(t("titulo.erroListar"));
    }
    if (view === "saves" && !grupos.length) view = "home";
    pintar();
  }

  function htmlHome() {
    const ultimo = ultimoSave();
    const total = todosSaves().length;
    const resumoContinuar = ultimo
      ? `<span class="titulo-menu__sub">${escHtml(
          `${textoLocal(ultimo.resumo?.local)} · ${formatarTempoJogo(ultimo.tempoJogoMs || 0)}`,
        )}</span>`
      : "";
    const itens = [];
    if (ultimo) {
      itens.push(`<button type="button" class="titulo-menu__item is-principal" data-acao="continuar" data-nav>
        <span class="titulo-menu__rotulo">${escHtml(t("titulo.home.continuar"))}</span>${resumoContinuar}
      </button>`);
    }
    itens.push(`<button type="button" class="titulo-menu__item${ultimo ? "" : " is-principal"}" data-acao="novo" data-nav>
      <span class="titulo-menu__rotulo">${escHtml(t("titulo.home.novoJogo"))}</span>
    </button>`);
    if (total) {
      itens.push(`<button type="button" class="titulo-menu__item" data-acao="ver-saves" data-nav>
        <span class="titulo-menu__rotulo">${escHtml(t("titulo.home.carregar"))}</span>
        <span class="titulo-menu__sub">${escHtml(t("titulo.home.qtdSaves", { n: total }))}</span>
      </button>`);
    }
    itens.push(`<button type="button" class="titulo-menu__item is-discreto" data-acao="importar" data-nav>
      <span class="titulo-menu__rotulo">${escHtml(t("titulo.home.importar"))}</span>
    </button>`);
    const idiomas = IDIOMAS.map(
      ({ id, chave }) =>
        `<option value="${id}"${id === idiomaAtual() ? " selected" : ""}>${escHtml(t(chave))}</option>`,
    ).join("");
    return `<section class="titulo-home" data-view="home">
      <header class="titulo-logo">
        <p class="titulo-logo__pre">${escHtml(t("titulo.logo.pre"))}</p>
        <h1 class="titulo-logo__nome">${escHtml(t("titulo.nomeJogo"))}</h1>
        <p class="titulo-logo__sub">${escHtml(t("titulo.logo.sub"))}</p>
      </header>
      <nav class="titulo-menu" aria-label="${escHtml(t("titulo.home.aria"))}">${itens.join("")}</nav>
      <footer class="titulo-rodape">
        <label class="titulo-rodape__idioma">
          <span>${escHtml(t("lang.label"))}</span>
          <select data-acao="idioma" data-nav>${idiomas}</select>
        </label>
        <span class="titulo-rodape__dica">${escHtml(t("titulo.home.dica"))}</span>
      </footer>
    </section>`;
  }

  function htmlSaves() {
    const ultimo = ultimoSave();
    const secoes = grupos
      .map((g, i) => {
        const inicial = g.ultimo?.resumo?.inicial || g.saves.find((s) => s.resumo?.inicial)?.resumo?.inicial;
        const titulo = t("titulo.saves.personagem", { n: i + 1 });
        const detalhe = [
          inicial ? t("titulo.saves.parceiro", { nome: nomeEspecie(inicial) }) : "",
          t("titulo.saves.qtd", { n: g.saves.length }),
        ]
          .filter(Boolean)
          .join(" · ");
        const cartoes = g.saves
          .map((s) => htmlCartaoSlot(s, { destaque: s.slot === ultimo?.slot }))
          .join("");
        return `<section class="titulo-grupo" data-personagem="${escHtml(g.idPersonagem)}">
          <header class="titulo-grupo__topo">
            <div>
              <h2 class="titulo-grupo__nome">${escHtml(titulo)}</h2>
              <p class="titulo-grupo__detalhe">${escHtml(detalhe)}</p>
            </div>
            <button type="button" class="titulo-grupo__excluir" data-acao="excluir-personagem" data-personagem="${escHtml(g.idPersonagem)}" data-nav>
              ${escHtml(t("titulo.saves.excluirPersonagem"))}
            </button>
          </header>
          <div class="titulo-grupo__cartoes">${cartoes}</div>
        </section>`;
      })
      .join("");
    return `<section class="titulo-saves" data-view="saves">
      <header class="titulo-saves__topo">
        <button type="button" class="titulo-saves__voltar" data-acao="voltar" data-nav aria-label="${escHtml(t("titulo.saves.voltar"))}">
          ‹ ${escHtml(t("titulo.saves.voltar"))}
        </button>
        <h1 class="titulo-saves__titulo">${escHtml(t("titulo.saves.titulo"))}</h1>
        <div class="titulo-saves__ferramentas">
          <button type="button" data-acao="importar" data-nav>${escHtml(t("titulo.saves.importar"))}</button>
          <button type="button" data-acao="exportar-todos" data-nav>${escHtml(t("titulo.saves.exportarTodos"))}</button>
        </div>
      </header>
      <div class="titulo-saves__lista">${secoes}</div>
    </section>`;
  }

  function pintar(focarPrimeiro = true) {
    palco.dataset.view = view;
    palco.innerHTML = view === "saves" ? htmlSaves() : htmlHome();
    hidratarCartoes(palco);
    if (focarPrimeiro) {
      const destaque = palco.querySelector(".cartao-slot.is-destaque [data-acao='jogar']");
      (destaque || palco.querySelector("[data-nav]"))?.focus({ preventScroll: false });
    }
  }

  function navegaveis() {
    return [...palco.querySelectorAll("[data-nav]")].filter(
      (el) => !el.disabled && el.offsetParent !== null,
    );
  }

  function moverFoco(passo) {
    const lista = navegaveis();
    if (!lista.length) return;
    const i = lista.indexOf(palco.ownerDocument.activeElement);
    const prox = i < 0 ? 0 : (i + passo + lista.length) % lista.length;
    lista[prox].focus();
    lista[prox].scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function voltar() {
    if (view === "saves") {
      view = "home";
      pintar();
    }
  }

  function concluir(resultado) {
    if (!resolver) return;
    const r = resolver;
    resolver = null;
    r(resultado);
  }

  async function executar(acao, alvo) {
    if (ocupado) return;
    ocupado = true;
    try {
      if (acao === "continuar") {
        const ultimo = ultimoSave();
        if (ultimo) concluir({ slot: ultimo.slot });
      } else if (acao === "novo") {
        concluir({ slot: await alocarProximoSlot() });
      } else if (acao === "ver-saves") {
        view = "saves";
        pintar();
      } else if (acao === "voltar") {
        voltar();
      } else if (acao === "jogar") {
        concluir({ slot: Number(alvo.dataset.slot) });
      } else if (acao === "exportar") {
        await exportarSlot(Number(alvo.dataset.slot));
        opts.aviso(t("titulo.avisos.exportado"));
      } else if (acao === "exportar-todos") {
        await exportarTodos();
        opts.aviso(t("titulo.avisos.exportado"));
      } else if (acao === "importar") {
        entradaImport?.click();
      } else if (acao === "excluir") {
        const slot = Number(alvo.dataset.slot);
        const ok = await confirmarAcao({
          titulo: t("titulo.confirmar.excluirSlotTitulo"),
          texto: t("titulo.confirmar.excluirSlotTexto", { n: slot }),
          confirmar: t("titulo.confirmar.excluir"),
          cancelar: t("titulo.confirmar.nao"),
          perigo: true,
        });
        if (ok) {
          await excluirSlots([slot]);
          opts.aviso(t("titulo.avisos.excluido"));
          await recarregar();
        } else {
          alvo.focus();
        }
      } else if (acao === "excluir-personagem") {
        const grupo = grupos.find((g) => g.idPersonagem === alvo.dataset.personagem);
        if (!grupo) return;
        const ok = await confirmarAcao({
          titulo: t("titulo.confirmar.excluirPersonagemTitulo"),
          texto: t("titulo.confirmar.excluirPersonagemTexto", { n: grupo.saves.length }),
          confirmar: t("titulo.confirmar.excluir"),
          cancelar: t("titulo.confirmar.nao"),
          perigo: true,
        });
        if (ok) {
          await excluirSlots(grupo.saves.map((s) => s.slot));
          opts.aviso(t("titulo.avisos.excluido"));
          await recarregar();
        } else {
          alvo.focus();
        }
      }
    } catch (erro) {
      console.error("[titulo] ação falhou", acao, erro);
      opts.aviso(t("titulo.avisos.falha"));
    } finally {
      ocupado = false;
    }
  }

  function aoClicar(ev) {
    const alvo = ev.target.closest("[data-acao]");
    if (!alvo || alvo.tagName === "SELECT") return;
    void executar(alvo.dataset.acao, alvo);
  }

  function aoMudarCampo(ev) {
    if (ev.target.dataset?.acao === "idioma") definirIdioma(ev.target.value);
  }

  function aoTecla(ev) {
    if (palco.ownerDocument.querySelector(".confirmar")) return;
    const k = ev.key;
    if (k === "ArrowDown" || k === "ArrowRight" || k === "s" || k === "S") {
      if (ev.target.tagName === "SELECT" && (k === "ArrowDown" || k === "ArrowRight")) return;
      ev.preventDefault();
      moverFoco(1);
    } else if (k === "ArrowUp" || k === "ArrowLeft" || k === "w" || k === "W") {
      if (ev.target.tagName === "SELECT" && (k === "ArrowUp" || k === "ArrowLeft")) return;
      ev.preventDefault();
      moverFoco(-1);
    } else if (k === "Escape" || k === "Backspace") {
      if (view !== "home") {
        ev.preventDefault();
        voltar();
      }
    }
  }

  async function aoImportar() {
    const arquivo = entradaImport?.files?.[0];
    if (!arquivo) return;
    entradaImport.value = "";
    try {
      const novos = await importarArquivo(arquivo);
      opts.aviso(t("titulo.avisos.importado", { n: novos.length }));
      view = "saves";
      await recarregar();
    } catch (erro) {
      console.error("[titulo] importação falhou", erro);
      opts.aviso(t("titulo.avisos.importInvalido"));
    }
  }

  function quadroPad() {
    if (!palco.ownerDocument.querySelector(".confirmar")) {
      const p = lerPad();
      if (p.baixo || p.dir) moverFoco(1);
      else if (p.cima || p.esq) moverFoco(-1);
      if (p.a) {
        const ativo = palco.ownerDocument.activeElement;
        if (ativo && palco.contains(ativo)) ativo.click();
      }
      if (p.b) voltar();
    }
    raf = requestAnimationFrame(quadroPad);
  }

  const soltarIdioma = aoMudarIdioma(() => pintar(false));
  palco.addEventListener("click", aoClicar);
  palco.addEventListener("change", aoMudarCampo);
  palco.ownerDocument.addEventListener("keydown", aoTecla);
  entradaImport?.addEventListener("change", aoImportar);
  raf = requestAnimationFrame(quadroPad);
  void recarregar();

  return {
    escolha,
    liberar() {
      cancelAnimationFrame(raf);
      soltarIdioma();
      palco.removeEventListener("click", aoClicar);
      palco.removeEventListener("change", aoMudarCampo);
      palco.ownerDocument.removeEventListener("keydown", aoTecla);
      entradaImport?.removeEventListener("change", aoImportar);
    },
  };
}
