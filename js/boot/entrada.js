/**
 * Entrada do boot: saves → título (escolha do slot) → tela de carregamento → mundo.
 * O slot precisa existir antes do mundo: spawn e edits de voxel dependem dele.
 *
 * `?slot=N` pula o título e entra direto no slot; `?titulo=saves` abre a lista
 * de saves sem a abertura (volta do menu do jogo).
 */
import {
  montarTelaCarregamento,
  marcarFase,
  definirStatus,
  falharCarregamento,
} from "./carregamento.js";
import { iniciarSistemaSaves, prepararSessao } from "../save/index.js";
import { desmontarTitulo, rodarTitulo } from "../titulo/index.js";
import { localDoSave } from "../jogo/localDoSave.js";

function lerParametros() {
  const url = new URL(location.href);
  const slot = Number(url.searchParams.get("slot"));
  const titulo = url.searchParams.get("titulo");
  if (url.searchParams.has("slot") || url.searchParams.has("titulo")) {
    url.searchParams.delete("slot");
    url.searchParams.delete("titulo");
    history.replaceState(null, "", url);
  }
  return {
    slotDireto: Number.isInteger(slot) && slot >= 1 ? slot : 0,
    viewInicial: titulo === "saves" ? "saves" : "home",
    voltouDoJogo: !!titulo,
  };
}

let preCarga = null;
/** Começa a baixar/parsear o grafo do jogo enquanto o jogador está no menu. */
function preCarregarJogo() {
  preCarga ||= import("../principal.js");
  return preCarga;
}

async function escolherSlot(params) {
  if (params.slotDireto) return { slot: params.slotDireto };
  return rodarTitulo({
    viewInicial: params.viewInicial,
    pularAbertura: params.voltouDoJogo,
    aoMenuPronto: () => {
      void preCarregarJogo().catch(() => {});
    },
  });
}

let creepTimer = 0;
try {
  const params = lerParametros();
  await iniciarSistemaSaves({ localDe: localDoSave });
  const escolha = await escolherSlot(params);
  await prepararSessao(escolha.slot, { idPersonagem: escolha.idPersonagem });

  montarTelaCarregamento();
  desmontarTitulo();
  definirStatus(
    "Carregando módulos do jogo…",
    "Na 1ª abertura após reiniciar o PC, disco e shaders da GPU demoram mais.",
  );
  marcarFase("modulos", 0.04);

  let creep = 0.04;
  creepTimer = setInterval(() => {
    creep = Math.min(0.82, creep + 0.018);
    marcarFase("modulos", creep);
  }, 180);

  const { iniciar } = await preCarregarJogo();
  clearInterval(creepTimer);
  marcarFase("modulos", 1);
  await iniciar();
} catch (erro) {
  clearInterval(creepTimer);
  console.error(erro);
  montarTelaCarregamento();
  desmontarTitulo();
  falharCarregamento(erro);
}
