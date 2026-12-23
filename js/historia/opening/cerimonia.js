/**
 * Laboratório: Maya, falas do Carvalho por estágio, Pacote do Carvalho,
 * mesa com as 12 bolas e a cerimônia em que Red, Blue e Leaf escolhem.
 */
import { CAMERA3D_DIST_PADRAO } from "../../config.js";
import { avisar, darChave, estado, marcarQuest, salvarCheckpoint, temChave } from "../../jogo/estado.js";
import { tocarRecolherBola } from "../../jogo/audio.js";
import { tocarObtido } from "../../jogo/som/mundoSfx.js";
import { especie } from "../../pokemon/dados.js";
import { receberEspecie } from "../../pokemon/party.js";
import { ORIGEM_LAB_Y, plantaLaboratorio } from "../../mundo/cidade/laboratorio.js";
import { OPENING_STAGE } from "../flags.js";
import { garantirHistoria } from "../persistencia.js";
import { abrirDialogoHistoria, encadearDialogos } from "../sequenciador.js";
import { travarHistoria, liberarHistoria } from "../travas.js";
import { definirBgmHistoria } from "../bgmHistoria.js";
import { limparAtoresScriptados } from "../atoresScriptados.js";
import { cenaRodando, rodarCena } from "../roteiro.js";
import { ID } from "./atores.js";
import { caminhoAteBola, locaisLab } from "./locais.js";
import { resolveOpeningRivalStarters } from "./starters.js";
import { fala, nomeOpening, retratoMaya, retratoOak, retratoRival, texto } from "./textos.js";

const PACOTE = "oakParcel";

const oak = (emocao = "frontal") => ({ nome: nomeOpening("oak"), retrato: retratoOak(emocao) });
const rival = (quem, emocao) => ({ nome: nomeOpening(quem), retrato: retratoRival(quem, emocao) });

function op() {
  return garantirHistoria().opening;
}

function nomeEspecie(sp) {
  return especie(sp)?.nome || sp || "";
}

/* ---------- Maya ---------- */

/** @returns {boolean} se a Maya tem fala de história agora */
export function falarMayaOpening(stage, aoAvancar) {
  const S = OPENING_STAGE;
  if (stage === S.CHECK_LAB || stage === S.VISIT_LAB) {
    abrirDialogoHistoria({
      nome: nomeOpening("maya"),
      retrato: retratoMaya(),
      linhas: [...fala("labScientist"), ...fala("labScientistMarker")],
      onClose: () => aoAvancar(S.RESCUE_ROUTE),
    });
    return true;
  }
  if (stage === S.RESCUE_ROUTE || stage === S.RESCUE_BATTLE) {
    abrirDialogoHistoria({ nome: nomeOpening("maya"), retrato: retratoMaya(), linhas: fala("labScientistDone") });
    return true;
  }
  return false;
}

/* ---------- Carvalho no lab ---------- */

function falaPadraoOak() {
  const npc = plantaLaboratorio().npcs.find((n) => n.id === "oak");
  return npc?.fala ? [...npc.fala] : ["…"];
}

/** Fala do Carvalho animado do lab conforme o estágio. */
export function falarOakNoLab(stage, aoAvancar) {
  const S = OPENING_STAGE;
  if (stage === S.SCENE_THREE) {
    encadearDialogos(
      [
        { ...oak("frontal"), linhas: fala("returnThanks") },
        { ...oak("serious"), linhas: [...fala("sceneThreeProfessor"), texto("questOffer")] },
      ],
      () => {
        darChave(PACOTE);
        tocarObtido();
        estado.itemGet = texto("avisos.pacoteRecebido");
        aoAvancar(S.PARCEL);
      },
    );
    return;
  }
  if (stage === S.PARCEL) {
    abrirDialogoHistoria({ ...oak("thinking"), linhas: [texto("questReminder")] });
    return;
  }
  if (stage === S.FINAL_STARTER) {
    abrirDialogoHistoria({
      ...oak("frontal"),
      linhas: [texto("questComplete"), ...fala("finalChoicePrompt"), texto("choosePrompt")],
    });
    return;
  }
  abrirDialogoHistoria({ ...oak("frontal"), linhas: falaPadraoOak() });
}

/* ---------- Pacote ---------- */

/** Atendente do Poké Mart de Viridian recebe o pacote. */
export function entregarPacote(aoAvancar) {
  if (!temChave(PACOTE)) darChave(PACOTE);
  abrirDialogoHistoria({
    nome: nomeOpening("atendente"),
    linhas: [texto("parcelDelivered")],
    onClose: () => {
      estado.chaves = estado.chaves.filter((k) => k !== PACOTE);
      tocarObtido();
      aoAvancar(OPENING_STAGE.FINAL_STARTER);
    },
  });
  return true;
}

/* ---------- Mesa ---------- */

/** Bola da mesa na fase final: confirma e entrega o inicial. */
export function escolherNaMesa(chave, aoAvancar) {
  const o = op();
  if ((o.claimedLabStarters || []).includes(chave)) {
    estado.itemGet = texto("avisos.bolaOcupada");
    avisar();
    return true;
  }
  const nome = nomeEspecie(chave);
  abrirDialogoHistoria({
    ...oak("frontal"),
    linhas: [texto("confirmFinalPrompt", { name: nome })],
    escolhas: [
      { id: "sim", rotulo: texto("confirmYes") },
      { id: "nao", rotulo: texto("confirmNo") },
    ],
    aoEscolher: (id) => {
      if (id !== "sim") return;
      const mon = receberEspecie(chave, 5);
      if (!mon) return;
      mon._pedidoEnvio = true;
      o.starterSpecies = chave;
      o.claimedLabStarters = [chave];
      o.rivalStarters = resolveOpeningRivalStarters(chave);
      tocarObtido();
      estado.itemGet = texto("avisos.parceiroRecebido", { name: mon.especie?.nome || nome });
      avisar();
      encadearDialogos([{ ...oak("serious"), linhas: fala("finalChoiceDone") }], () =>
        aoAvancar(OPENING_STAGE.TRIO_CEREMONY),
      );
    },
  });
  return true;
}

/* ---------- Cerimônia ---------- */

function bolaDaEspecie(sp) {
  return plantaLaboratorio().bolas.find((b) => b.especie === sp) || null;
}

function retirarDaMesa(sp) {
  const o = op();
  if (!sp) return;
  if (!o.claimedLabStarters.includes(sp)) o.claimedLabStarters.push(sp);
  tocarRecolherBola();
}

/** Ida até a bola, pega, fala, e volta pelo mesmo caminho. */
function passosRivalPegaBola(quem, sp, chaveFala, emocao) {
  const L = locaisLab();
  const id = ID[quem];
  const bola = bolaDaEspecie(sp);
  const casa = L[quem];
  if (!bola) {
    return [{ falar: { ...rival(quem, emocao), linhas: fala(chaveFala, { name: nomeEspecie(sp) }) } }];
  }
  const ida = caminhoAteBola(bola, casa);
  const volta = [...ida].reverse().slice(1).concat([casa]);
  return [
    { andar: id, pontos: ida, olhar: { x: 0, y: 1 }, vel: 2.6 },
    { esperar: 0.25 },
    { chamar: () => retirarDaMesa(sp) },
    { falar: { ...rival(quem, emocao), linhas: fala(chaveFala, { name: nomeEspecie(sp) }) } },
    { andar: id, pontos: volta, olhar: { x: 0, y: -1 }, vel: 2.6 },
  ];
}

function corredorMaisPerto(x) {
  const L = locaisLab();
  const opcoes = [L.corredorEsq, L.corredorMesas, L.corredorDir];
  let melhor = opcoes[0];
  for (const c of opcoes) if (Math.abs(c - x) < Math.abs(melhor - x)) melhor = c;
  return melhor;
}

function fundoSalaPrincipal() {
  return ORIGEM_LAB_Y + plantaLaboratorio().salas.b.y1;
}

export function cerimoniaRodando() {
  return cenaRodando("cerimonia");
}

/** Começa (ou recomeça após recarregar) a cerimônia do trio. */
export function iniciarCerimonia(corpo, aoConcluir) {
  if (cerimoniaRodando()) return;
  const h = garantirHistoria();
  const o = h.opening;
  const rivais = o.rivalStarters || resolveOpeningRivalStarters(o.starterSpecies) || {};
  o.rivalStarters = rivais;
  salvarCheckpoint();
  h.cinemaAtiva = true;
  travarHistoria();
  const L = locaisLab();
  const D = CAMERA3D_DIST_PADRAO;
  const centro = { x: L.jogador.x, y: (L.oak.y + L.jogador.y) / 2 + 0.6 };
  const noSaguao = corpo.y > fundoSalaPrincipal();
  const corredorJog = noSaguao ? L.corredorMesas : corredorMaisPerto(corpo.x);
  const ladoEsq = L.corredorEsq;
  const ladoDir = L.corredorDir;
  const yCer = L.yCerimonia;
  const fundo = L.esperaRed.y;
  const corredorBD = L.corredorMesas + 0.5;

  const passos = [
    { bgm: "opening.pallet" },
    {
      paralelo: [
        {
          andar: "jogador",
          pontos: [
            ...(noSaguao ? [{ x: L.corredorMesas, y: corpo.y }] : []),
            { x: corredorJog, y: corpo.y },
            { x: corredorJog, y: yCer },
            L.jogador,
          ],
          olhar: { x: 0, y: -1 },
          vel: 3.2,
        },
        { camera: { x: centro.x, y: centro.y, dist: D * 0.82, dur: 1.4 } },
      ],
    },
    { virar: ID.oakLab, dir: { x: 0, y: 1 } },
    { falar: { ...oak("frontal"), linhas: fala("trioOakCall") } },
    {
      paralelo: [
        {
          andar: ID.red,
          pontos: [{ x: ladoEsq, y: fundo }, { x: ladoEsq, y: yCer + 0.2 }, L.red],
          olhar: { x: 0, y: -1 },
          vel: 3,
        },
        {
          sequencia: [
            { esperar: 0.35 },
            {
              andar: ID.leaf,
              pontos: [{ x: ladoDir, y: L.esperaLeaf.y }, { x: ladoDir, y: yCer + 0.2 }, L.leaf],
              olhar: { x: 0, y: -1 },
              vel: 3,
            },
          ],
        },
      ],
    },
    { camera: { x: L.corredorMesas, y: (yCer + L.esperaBlue.y) / 2, dist: D, dur: 1.1 } },
    {
      paralelo: [
        {
          andar: ID.blue,
          pontos: [
            { x: corredorBD, y: L.esperaBlue.y - 0.6 },
            { x: corredorBD, y: yCer + 0.7 },
            L.blue,
          ],
          olhar: { x: -1, y: 0 },
          vel: 3.4,
        },
        {
          sequencia: [
            { esperar: 1.2 },
            { camera: { x: centro.x + 0.8, y: centro.y, dist: D * 0.82, dur: 1.6 } },
          ],
        },
      ],
    },
    { virar: "jogador", para: ID.blue },
    { falar: { ...rival("blue"), linhas: fala("trioBlueEntrance") } },
    { virar: ID.red, para: ID.blue },
    { falar: { ...rival("red", "smirk"), linhas: fala("trioRedReact") } },
    { virar: ID.leaf, para: ID.blue },
    { falar: { ...rival("leaf"), linhas: fala("trioLeafChideBlue") } },
    { andar: ID.leaf, para: { x: L.jogador.x + 0.95, y: L.jogador.y + 0.25 }, vel: 2.2 },
    { virar: ID.leaf, para: "jogador" },
    { virar: "jogador", para: ID.leaf },
    { falar: { ...rival("leaf"), linhas: fala("trioLeafReact") } },
    { andar: ID.leaf, para: L.leaf, olhar: { x: 0, y: -1 }, vel: 2.2 },
    { virar: "jogador", dir: { x: 0, y: -1 } },
    { virar: ID.blue, dir: { x: 0, y: -1 } },
    { virar: ID.red, dir: { x: 0, y: -1 } },
    { falar: { ...oak("serious"), linhas: fala("trioOakOffer") } },
    ...passosRivalPegaBola("blue", rivais.blue, "trioBlueClaim"),
    ...passosRivalPegaBola("red", rivais.red, "trioRedClaim"),
    { virar: ID.blue, para: ID.red },
    { falar: { ...rival("blue", "uneasy"), linhas: fala("trioBlueUneasy") } },
    ...passosRivalPegaBola("leaf", rivais.leaf, "trioLeafClaim"),
    { virar: ID.blue, para: "jogador" },
    { falar: { ...rival("blue"), linhas: fala("trioBlueVow") } },
    { virar: ID.red, para: "jogador" },
    { falar: { ...rival("red", "up"), linhas: fala("trioRedVow") } },
    { virar: ID.leaf, para: "jogador" },
    { falar: { ...rival("leaf"), linhas: fala("trioLeafVow") } },
    { falar: { ...oak("frontal"), linhas: fala("trioOakSendoff") } },
    {
      paralelo: [
        {
          andar: ID.blue,
          pontos: [{ x: ladoDir, y: yCer }, { x: ladoDir, y: fundo }, { x: corredorBD, y: fundo + 1.6 }, L.saidaPorta],
          vel: 3.4,
        },
        {
          sequencia: [
            { esperar: 0.4 },
            {
              andar: ID.red,
              pontos: [{ x: ladoEsq, y: yCer }, { x: ladoEsq, y: fundo }, { x: corredorBD - 0.6, y: fundo + 1.6 }, L.saidaPorta],
              vel: 3,
            },
          ],
        },
        {
          sequencia: [
            { esperar: 0.8 },
            {
              andar: ID.leaf,
              pontos: [{ x: ladoDir, y: yCer + 0.4 }, { x: ladoDir, y: fundo }, { x: corredorBD + 0.6, y: fundo + 1.6 }, L.saidaPorta],
              vel: 3,
            },
          ],
        },
        {
          sequencia: [
            { esperar: 1.6 },
            { camera: { x: corpo.x, y: corpo.y, dist: D, dur: 1.4, modo: "restore" } },
          ],
        },
      ],
    },
    {
      chamar: () => {
        limparAtoresScriptados((a) => a.id === ID.red || a.id === ID.blue || a.id === ID.leaf);
        h.cinemaAtiva = false;
        liberarHistoria();
        definirBgmHistoria(null);
        marcarQuest("opening");
        aoConcluir();
      },
    },
  ];
  rodarCena(passos, { id: "cerimonia", corpo });
}
