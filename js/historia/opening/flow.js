/** Máquina de estágios da abertura e ponte com o resto do jogo (lab, Mart, quests). */

import { estado, avisar, salvar } from "../../jogo/estado.js";
import { definirEspeciesRetiradas } from "../../mundo/cidade/laboratorio.js";
import { OPENING_STAGE, OPENING_TRANSITIONS } from "../flags.js";
import { garantirHistoria } from "../persistencia.js";
import { cancelarCameraEvento } from "../cameraEvento.js";
import { liberarHistoria } from "../travas.js";
import { abrirDialogoHistoria } from "../sequenciador.js";
import { limparAtoresScriptados } from "../atoresScriptados.js";
import { cenaRodando } from "../roteiro.js";
import { sincronizarAtoresDoEstagio } from "./atores.js";
import { faseResgate, tickResgate } from "./resgate.js";
import {
  cerimoniaRodando,
  entregarPacote,
  escolherNaMesa,
  falarMayaOpening,
  falarOakNoLab,
  iniciarCerimonia,
} from "./cerimonia.js";
import { locaisOpening, portaDaCidade, portaLabPallet } from "./locais.js";
import { fala, nomeOpening, retratoOak, retratoRival, texto } from "./textos.js";

const S = OPENING_STAGE;

export function openingAtiva() {
  const op = garantirHistoria().opening;
  return !!(op?.active && op.stage !== S.COMPLETE && op.stage !== S.LEGACY);
}

export function openingStage() {
  return garantirHistoria().opening?.stage || S.COMPLETE;
}

export function avancarOpening(next) {
  const op = garantirHistoria().opening;
  if (!op || op.stage === next) return false;
  if (op.stage !== S.LEGACY && OPENING_TRANSITIONS[op.stage] !== next) return false;
  op.stage = next;
  if (next === S.COMPLETE) {
    op.active = false;
    liberarHistoria();
    cancelarCameraEvento(null);
    limparAtoresScriptados((a) => a.openingActor && a.role !== "labOak");
  }
  sincronizarQuestHud();
  salvar({ silencioso: true });
  avisar();
  return true;
}

const QUEST_POR_ESTAGIO = Object.freeze({
  [S.VISIT_LAB]: "visitLab",
  [S.CHECK_LAB]: "checkLab",
  [S.RESCUE_ROUTE]: "rescueRoute",
  [S.RESCUE_BATTLE]: "rescueBattle",
  [S.SCENE_THREE]: "sceneThree",
  [S.PARCEL]: "parcel",
  [S.FINAL_STARTER]: "finalStarter",
  [S.TRIO_CEREMONY]: "trioCeremony",
});

let questVista = "";

function sincronizarQuestHud() {
  const stage = openingStage();
  const feita = stage === S.COMPLETE || stage === S.LEGACY;
  const chave = QUEST_POR_ESTAGIO[stage];
  const assinatura = `${stage}|${feita}`;
  let q = estado.quests.find((item) => item.id === "opening");
  if (q && assinatura === questVista) return;
  questVista = assinatura;
  if (!chave && !q) return;
  if (!q) {
    q = { id: "opening", titulo: "", texto: "", feita: false, progresso: 0, meta: 1 };
    estado.quests.unshift(q);
  }
  q.titulo = texto("quest.titulo");
  if (chave) q.texto = texto(`quest.${chave}`);
  q.feita = feita;
  q.progresso = feita ? 1 : 0;
}

/* ---------- Compat com o lab e o Mart ---------- */

export function mesaIniciaisLiberada() {
  if (!openingAtiva()) return true;
  return openingStage() === S.FINAL_STARTER;
}

export function podeEscolherTrial() {
  return openingStage() === S.RESCUE_ROUTE && faseResgate() === "cinema";
}

export function podeEscolherFinal() {
  return openingStage() === S.FINAL_STARTER || !openingAtiva();
}

/**
 * Bola da mesa do lab. Durante a abertura a mesa é da história.
 * @returns {boolean} true se a abertura cuidou da interação
 */
export function tentarMesaOpening(chave) {
  if (!openingAtiva()) return false;
  const stage = openingStage();
  if (stage === S.FINAL_STARTER) return escolherNaMesa(chave, avancarOpening);
  estado.itemGet =
    stage === S.RESCUE_ROUTE || stage === S.RESCUE_BATTLE
      ? texto("avisos.bolasNaRota")
      : texto("avisos.mesaTrancada");
  avisar();
  return true;
}

/** Pesquisadores do lab: a Maya conduz o checkLab. */
export function falarNpcLabOpening(npc) {
  if (!openingAtiva() || npc?.id !== "maya") return false;
  return falarMayaOpening(openingStage(), (next) => {
    const op = garantirHistoria().opening;
    if (op.stage === S.VISIT_LAB) avancarOpening(S.CHECK_LAB);
    avancarOpening(next);
  });
}

/** Carvalho do lab (ator animado). */
export function falarOakLab() {
  falarOakNoLab(openingAtiva() ? openingStage() : S.COMPLETE, avancarOpening);
  return true;
}

function noMartDeViridian() {
  const int = estado.interior;
  if (int?.papel !== "loja") return false;
  const loc = locaisOpening();
  return int.ax === loc.viridianAx && int.ay === loc.viridianAy;
}

/** Balcão do Poké Mart: se for Viridian com o pacote, a entrega vem antes da loja. */
export function tentarEntregarPacoteNaLoja() {
  if (openingStage() !== S.PARCEL || !noMartDeViridian()) return false;
  return entregarPacote(avancarOpening);
}

export function entregarParcelaViridian() {
  if (openingStage() !== S.PARCEL) return false;
  return entregarPacote(avancarOpening);
}

/* ---------- Tick ---------- */

let retiradasVistas = "";

function sincronizarMesa() {
  const lista = garantirHistoria().opening?.claimedLabStarters || [];
  const assinatura = lista.join(",");
  if (assinatura === retiradasVistas) return;
  retiradasVistas = assinatura;
  definirEspeciesRetiradas(lista);
}

export function tickOpening(corpo, dt) {
  sincronizarMesa();
  if (!openingAtiva()) {
    sincronizarAtoresDoEstagio(S.COMPLETE);
    sincronizarQuestHud();
    return;
  }
  const stage = openingStage();
  sincronizarAtoresDoEstagio(stage, { emCena: cenaRodando() });
  sincronizarQuestHud();
  if (stage === S.VISIT_LAB && estado.interior?.papel === "lab") {
    avancarOpening(S.CHECK_LAB);
    return;
  }
  if (stage === S.RESCUE_ROUTE || stage === S.RESCUE_BATTLE) {
    if (!estado.interior) tickResgate(corpo, dt, stage);
    return;
  }
  if (stage === S.TRIO_CEREMONY && estado.interior?.papel === "lab" && !cerimoniaRodando() && !estado.dialogo) {
    iniciarCerimonia(corpo, () => avancarOpening(S.COMPLETE));
  }
}

/* ---------- Interação com atores ---------- */

const FALA_TRIO = Object.freeze({
  [S.VISIT_LAB]: "SceneOne",
  [S.CHECK_LAB]: "SceneOne",
  [S.RESCUE_ROUTE]: "SceneOne",
  [S.RESCUE_BATTLE]: "SceneThree",
  [S.SCENE_THREE]: "SceneThree",
  [S.PARCEL]: "SceneThree",
  [S.FINAL_STARTER]: "SceneThree",
});

export function interagirAtorOpening(ator) {
  if (!ator?.openingActor) return false;
  if (ator.role === "labOak") return falarOakLab();
  if (ator.role === "professor") {
    abrirDialogoHistoria({ nome: nomeOpening("oak"), retrato: retratoOak("pinch"), linhas: fala("professorRescue") });
    return true;
  }
  if (ator.role?.startsWith("rival-")) {
    const sufixo = FALA_TRIO[openingStage()];
    const linhas = sufixo ? fala(`${ator.quem}${sufixo}`) : [texto("cannotLeaveTrioCeremony")];
    abrirDialogoHistoria({
      nome: nomeOpening(ator.quem),
      retrato: retratoRival(ator.quem),
      linhas,
      npcRef: ator,
    });
    return true;
  }
  return false;
}

/** Ponto do mapa para o objetivo atual da abertura (mundo) ou null. */
export function alvoMapaOpening() {
  if (!openingAtiva()) return null;
  const stage = openingStage();
  if (stage === S.RESCUE_ROUTE || stage === S.RESCUE_BATTLE) return locaisOpening().professor;
  if (stage === S.PARCEL) return portaDaCidade("viridian", "loja");
  if (stage === S.CHECK_LAB && estado.interior?.papel === "lab") return null;
  return portaLabPallet();
}
