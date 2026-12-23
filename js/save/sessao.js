/**
 * Slot ativo da partida. Escolhido no título ANTES do boot do mundo
 * (spawn e edits de voxel dependem dele). Trocar de slot = recarregar a página.
 */

import { CHAVE_ULTIMO_SLOT, PREFIXO_PENDENTE } from "./constantes.js";
import { criarFilaEscrita } from "./gerenciador.js";
import { migrarRegistro } from "./migracao.js";
import { gerarIdPersonagem, gerarNamespaceEdits } from "./personagem.js";
import { alocarProximoSlot, gravarSlots, lerSlot, listarMetadados } from "./slots.js";

/**
 * @typedef {{
 *   slot: number,
 *   idPersonagem: string,
 *   nomeSave: string | null,
 *   namespaceEdits: string,
 *   criadoEm: number,
 *   salvoEm: number,
 *   tempoJogoMs: number,
 *   dados: object | null,
 * }} Sessao
 */

/** @type {Sessao | null} */
let sessao = null;
/** @type {object | null} último registro montado (backup síncrono no unload) */
let ultimoRegistro = null;
const ouvintesFalha = new Set();

const fila = criarFilaEscrita({
  aoFalhar(erro) {
    for (const fn of ouvintesFalha) fn(erro);
  },
});

export function aoFalharGravacao(fn) {
  ouvintesFalha.add(fn);
  return () => ouvintesFalha.delete(fn);
}

function lembrarUltimoSlot(slot) {
  try {
    localStorage.setItem(CHAVE_ULTIMO_SLOT, String(slot));
  } catch {
    /* sem armazenamento */
  }
}

export function ultimoSlotJogado() {
  try {
    const n = Number(localStorage.getItem(CHAVE_ULTIMO_SLOT));
    return Number.isInteger(n) && n >= 1 ? n : 0;
  } catch {
    return 0;
  }
}

/**
 * Carrega o slot na memória. Slot vazio/inexistente = novo jogo (personagem novo,
 * a menos que `idPersonagem` venha de "novo save do mesmo personagem").
 * @param {number} slot
 * @param {{ idPersonagem?: string }} [opts]
 * @returns {Promise<Sessao>}
 */
export async function prepararSessao(slot, opts = {}) {
  const registro = migrarRegistro(await lerSlot(slot));
  const agora = Date.now();
  sessao = registro
    ? {
        slot: registro.slot,
        idPersonagem: registro.idPersonagem || gerarIdPersonagem(),
        nomeSave: registro.nomeSave || null,
        namespaceEdits: registro.namespaceEdits || gerarNamespaceEdits(registro.slot),
        criadoEm: registro.criadoEm || registro.salvoEm || agora,
        salvoEm: registro.salvoEm || agora,
        tempoJogoMs: Number(registro.tempoJogoMs) || 0,
        dados: registro.dados || null,
      }
    : {
        slot: slot | 0,
        idPersonagem: opts.idPersonagem || gerarIdPersonagem(),
        nomeSave: null,
        namespaceEdits: gerarNamespaceEdits(slot),
        criadoEm: agora,
        salvoEm: 0,
        tempoJogoMs: 0,
        dados: null,
      };
  lembrarUltimoSlot(sessao.slot);
  return sessao;
}

/** @returns {Sessao | null} */
export function sessaoAtiva() {
  return sessao;
}

export function dadosDaSessao() {
  return sessao?.dados || null;
}

export function namespaceEditsDaSessao() {
  return sessao?.namespaceEdits || null;
}

function montarRegistro(dados, resumo) {
  const agora = Date.now();
  return {
    slot: sessao.slot,
    idPersonagem: sessao.idPersonagem,
    nomeSave: sessao.nomeSave,
    namespaceEdits: sessao.namespaceEdits,
    criadoEm: sessao.criadoEm,
    salvoEm: agora,
    tempoJogoMs: Number(dados?.tempoJogoMs) || 0,
    resumo,
    dados,
  };
}

/**
 * Atualiza a memória e enfileira a escrita no IndexedDB.
 * @returns {boolean} false se não há sessão
 */
export function gravarNaSessao(dados, resumo) {
  if (!sessao) {
    console.warn("[save] gravar sem sessão ativa");
    return false;
  }
  const registro = montarRegistro(dados, resumo);
  sessao.dados = dados;
  sessao.salvoEm = registro.salvoEm;
  sessao.tempoJogoMs = registro.tempoJogoMs;
  ultimoRegistro = registro;
  void fila.enfileirar(registro);
  return true;
}

/**
 * Grava num slot novo do mesmo personagem e passa a jogar nele.
 * Quem chama copia os edits de voxel para o namespace novo.
 * @returns {Promise<{ slot: number, namespaceAntigo: string, namespaceNovo: string } | null>}
 */
export async function salvarComoNovoNaSessao(dados, resumo) {
  if (!sessao) return null;
  await fila.esvaziar();
  const slot = await alocarProximoSlot();
  const namespaceAntigo = sessao.namespaceEdits;
  sessao.slot = slot;
  sessao.namespaceEdits = gerarNamespaceEdits(slot);
  sessao.criadoEm = Date.now();
  sessao.nomeSave = null;
  lembrarUltimoSlot(slot);
  gravarNaSessao(dados, resumo);
  await fila.esvaziar();
  return { slot, namespaceAntigo, namespaceNovo: sessao.namespaceEdits };
}

export function esvaziarFilaSaves() {
  return fila.esvaziar();
}

/** Backup síncrono no beforeunload; reconciliado no próximo boot. */
export function gravarPendenteSincrono() {
  if (!ultimoRegistro || !fila.temPendente()) return;
  try {
    localStorage.setItem(PREFIXO_PENDENTE + ultimoRegistro.slot, JSON.stringify(ultimoRegistro));
  } catch (erro) {
    console.warn("[save] backup pendente não coube no localStorage", erro);
  }
}

/** Sobe backups pendentes mais novos que o IndexedDB (uma leitura + uma transação). */
export async function reconciliarPendentes() {
  const pendentes = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const chave = localStorage.key(i);
      if (chave?.startsWith(PREFIXO_PENDENTE)) pendentes.push(chave);
    }
  } catch {
    return 0;
  }
  if (!pendentes.length) return 0;
  const metas = await listarMetadados();
  const salvoPorSlot = new Map(metas.map((m) => [m.slot, m.salvoEm || 0]));
  const subir = [];
  for (const chave of pendentes) {
    try {
      const registro = JSON.parse(localStorage.getItem(chave) || "null");
      if (registro?.slot && (registro.salvoEm || 0) > (salvoPorSlot.get(registro.slot) || 0)) {
        subir.push(registro);
      }
    } catch {
      /* backup corrompido: descarta */
    }
  }
  if (subir.length) await gravarSlots(subir);
  for (const chave of pendentes) {
    try {
      localStorage.removeItem(chave);
    } catch {
      /* ignore */
    }
  }
  return subir.length;
}
