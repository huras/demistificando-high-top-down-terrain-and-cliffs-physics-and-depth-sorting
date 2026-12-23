/**
 * Rota 1: Carvalho cercado, cena do resgate (pans, bolsa, 3 bolas), batalha real
 * contra os Rattata com o parceiro provisório e o desfecho com o Carvalho.
 */
import { CAMERA3D_DIST_PADRAO } from "../../config.js";
import { estado, avisar, salvar, salvarCheckpoint } from "../../jogo/estado.js";
import { tocarEnvioBola, tocarRecolherBola } from "../../jogo/audio.js";
import { tocarObtido } from "../../jogo/som/mundoSfx.js";
import { especie, golpe } from "../../pokemon/dados.js";
import { equiparGolpes } from "../../pokemon/ator.js";
import {
  curarParty,
  definirDeployado,
  listaParty,
  ordenarAtaque,
  pokemonNoCampo,
  receberEspecie,
  recolherDoCampo,
  substituirParty,
} from "../../pokemon/party.js";
import { definirInvulneravel } from "../../pokemon/sistema.js";
import { OPENING_STAGE } from "../flags.js";
import { garantirHistoria } from "../persistencia.js";
import { travarHistoria, liberarHistoria } from "../travas.js";
import { definirBgmHistoria } from "../bgmHistoria.js";
import {
  adicionarAtorScriptado,
  limparAtoresScriptados,
  obterAtorScriptado,
} from "../atoresScriptados.js";
import { rodarCena } from "../roteiro.js";
import { ID } from "./atores.js";
import { locaisOpening } from "./locais.js";
import {
  garantirRattatasOpening,
  limparRattatasOpening,
  rattatasDerrotados,
  rattatasOpening,
  soltarRattatasNaBatalha,
  tickCercoRattatas,
} from "./rattatas.js";
import { OPENING_KANTO_STARTERS, OPENING_TRIAL_BONUS_MOVES } from "./starters.js";
import { fala, nomeOpening, retratoOak, texto } from "./textos.js";

const DIST_SPAWN = 70;
const RAIO_ARENA = 20;
const ATRASO_BONUS = 3;
const ATRASO_REENVIO = 1.4;

/** Estado efêmero da Rota 1 (não vai pro save: a cena recomeça do checkpoint). */
const rota = {
  fase: "idle",
  tBatalha: 0,
  tDesmaio: 0,
  bonusDado: false,
};

const oak = () => ({ nome: nomeOpening("oak") });

function bolaId(sp) {
  return `opening-ball-${sp}`;
}

function garantirBolsa() {
  const loc = locaisOpening();
  if (obterAtorScriptado(ID.bolsa)) return;
  adicionarAtorScriptado({
    id: ID.bolsa,
    openingActor: true,
    role: "bag",
    nome: texto("checkBag"),
    x: loc.bag.x,
    y: loc.bag.y,
    z: 0,
    semInteracao: true,
  });
}

function revelarBola(i) {
  const loc = locaisOpening();
  const sp = OPENING_KANTO_STARTERS[i];
  adicionarAtorScriptado({
    id: bolaId(sp),
    openingActor: true,
    role: "trialBall",
    species: sp,
    nome: especie(sp)?.nome || sp,
    origemX: loc.bag.x,
    origemY: loc.bag.y,
    popT: 0,
    fase: i * 0.7,
    x: loc.bag.x + (i - 1) * 0.95,
    y: loc.bag.y - 1.0,
    z: obterAtorScriptado(ID.bolsa)?.z || 0,
    semInteracao: true,
  });
  tocarEnvioBola();
}

function esconderBolas() {
  limparAtoresScriptados((a) => a.role === "trialBall");
}

function zChao() {
  return obterAtorScriptado(ID.oakRota)?.z || 0;
}

export function faseResgate() {
  return rota.fase;
}

/** Chamado todo frame nos estágios da rota. */
export function tickResgate(corpo, dt, stage) {
  const loc = locaisOpening();
  const dOak = Math.hypot(corpo.x - loc.professor.x, corpo.y - loc.professor.y);
  if (stage === OPENING_STAGE.RESCUE_ROUTE) {
    if (dOak < DIST_SPAWN) {
      garantirBolsa();
      garantirRattatasOpening(zChao());
    }
    tickCercoRattatas(dt);
    if (rota.fase === "idle" && !estado.interior && !estado.dialogo) {
      const dBolsa = Math.hypot(corpo.x - loc.bag.x, corpo.y - loc.bag.y);
      if (dBolsa <= loc.raioGatilho) iniciarCinemaResgate(corpo);
    }
    return;
  }
  if (stage === OPENING_STAGE.RESCUE_BATTLE) tickBatalha(corpo, dt, dOak);
}

function iniciarCinemaResgate(corpo) {
  const h = garantirHistoria();
  salvarCheckpoint();
  rota.fase = "cinema";
  h.cinemaAtiva = true;
  travarHistoria();
  const loc = locaisOpening();
  const D = CAMERA3D_DIST_PADRAO;
  const escolhas = OPENING_KANTO_STARTERS.map((sp) => ({ id: sp, rotulo: especie(sp)?.nome || sp }));
  rodarCena(
    [
      { bgm: "opening.rescue" },
      { camera: { x: loc.professor.x, y: loc.professor.y, dist: D * 0.72, dur: 1.3 } },
      { falar: { ...oak(), linhas: fala("professorRescue"), retrato: retratoOak("pinch") } },
      { camera: { x: loc.bag.x, y: loc.bag.y, dist: D * 0.58, dur: 1.0 } },
      { falar: { ...oak(), linhas: fala("professorPointBag"), retrato: retratoOak("pinch") } },
      {
        paralelo: [
          { andar: "jogador", para: loc.jogadorBolsa, olhar: { x: 0, y: -1 }, vel: 3.4 },
          { camera: { x: loc.bag.x, y: loc.bag.y - 0.6, dist: D * 0.5, dur: 1.2 } },
        ],
      },
      { esperar: 0.25 },
      { chamar: () => revelarBola(0) },
      { esperar: 0.22 },
      { chamar: () => revelarBola(1) },
      { esperar: 0.22 },
      { chamar: () => revelarBola(2) },
      { esperar: 0.6 },
      {
        falar: {
          ...oak(),
          linhas: [texto("choicePrompt")],
          retrato: retratoOak("pinch"),
          escolhas,
        },
      },
      { chamar: (ctx) => escolherParceiroProvisorio(corpo, ctx.escolha) },
    ],
    { id: "resgate", corpo },
  );
}

function escolherParceiroProvisorio(corpo, sp) {
  const h = garantirHistoria();
  const escolhido = OPENING_KANTO_STARTERS.includes(sp) ? sp : OPENING_KANTO_STARTERS[0];
  const op = h.opening;
  op.trialSpecies = escolhido;
  op.trialBonusMove = null;
  esconderBolas();
  const mon = receberEspecie(escolhido, 5);
  if (mon) mon._pedidoEnvio = true;
  tocarObtido();
  op.stage = OPENING_STAGE.RESCUE_BATTLE;
  rota.fase = "batalha";
  rota.tBatalha = 0;
  rota.tDesmaio = 0;
  rota.bonusDado = false;
  h.cinemaAtiva = false;
  h.batalhaAtiva = true;
  definirInvulneravel(true);
  liberarHistoria();
  rodarCena(
    [{ camera: { x: corpo.x, y: corpo.y, dist: CAMERA3D_DIST_PADRAO, dur: 0.9, modo: "restore" } }],
    { id: "resgate-camera", corpo },
  );
  definirBgmHistoria("opening.battle");
  soltarRattatasNaBatalha(mon);
  const alvo = rattatasOpening()[0];
  if (alvo) ordenarAtaque(alvo);
  estado.itemGet = `${texto("trialReceived", { name: mon?.especie?.nome || escolhido })} ${texto("rattataAttack")}`;
  avisar();
}

function darGolpeBonus(mon) {
  const op = garantirHistoria().opening;
  const chave = OPENING_TRIAL_BONUS_MOVES[op.trialSpecies];
  rota.bonusDado = true;
  if (!chave || !golpe(chave) || !mon) return;
  const atuais = (mon.golpes || []).map((g) => g.chave).filter((k) => k !== chave);
  equiparGolpes(mon, [...atuais.slice(-3), chave]);
  op.trialBonusMove = chave;
}

function tickBatalha(corpo, dt, dOak) {
  if (rota.fase !== "batalha") {
    // Recarregou no meio da luta sem a cena: volta pra escolha.
    if (rota.fase === "idle") {
      garantirHistoria().opening.stage = OPENING_STAGE.RESCUE_ROUTE;
    }
    return;
  }
  rota.tBatalha += dt;
  const mon = pokemonNoCampo();
  if (!rota.bonusDado && rota.tBatalha >= ATRASO_BONUS) darGolpeBonus(mon);
  const desmaiado = !mon || mon.morto || mon.hp <= 0;
  if (desmaiado && listaParty().length) {
    rota.tDesmaio += dt;
    if (rota.tDesmaio >= ATRASO_REENVIO) {
      rota.tDesmaio = 0;
      curarParty();
      definirDeployado(0);
      const novo = pokemonNoCampo();
      soltarRattatasNaBatalha(novo);
      estado.itemGet = fala("professorRescue")[0];
      avisar();
    }
  }
  if (dOak > RAIO_ARENA) {
    const loc = locaisOpening();
    const s = RAIO_ARENA / dOak;
    corpo.x = loc.professor.x + (corpo.x - loc.professor.x) * s;
    corpo.y = loc.professor.y + (corpo.y - loc.professor.y) * s;
    estado.itemGet = texto("cannotLeaveHelpOak");
    avisar();
  }
  if (rattatasDerrotados()) iniciarDesfecho(corpo);
}

function iniciarDesfecho(corpo) {
  const h = garantirHistoria();
  const op = h.opening;
  rota.fase = "desfecho";
  h.batalhaAtiva = false;
  h.cinemaAtiva = true;
  op.encounterComplete = true;
  definirInvulneravel(false);
  travarHistoria();
  const loc = locaisOpening();
  const D = CAMERA3D_DIST_PADRAO;
  const ator = obterAtorScriptado(ID.oakRota);
  const dx = (ator?.x ?? loc.professor.x) - corpo.x;
  const dy = (ator?.y ?? loc.professor.y) - corpo.y;
  const d = Math.hypot(dx, dy) || 1;
  const pertoJogador = { x: corpo.x + (dx / d) * 1.25, y: corpo.y + (dy / d) * 1.25 };
  const nomeMon = especie(op.trialSpecies)?.nome || op.trialSpecies || "";
  const nomeGolpe = op.trialBonusMove ? golpe(op.trialBonusMove)?.nome || op.trialBonusMove : "";
  const passos = [
    { bgm: "opening.pallet" },
    { camera: { x: loc.bag.x, y: loc.bag.y, dist: D * 0.7, dur: 1.0 }, esperar: false },
    { andar: ID.oakRota, para: { x: loc.bag.x, y: loc.bag.y - 0.7 }, vel: 2.4 },
    {
      chamar: () => {
        limparAtoresScriptados((a) => a.id === ID.bolsa);
        tocarRecolherBola();
      },
    },
    { esperar: 0.3 },
    {
      paralelo: [
        { andar: ID.oakRota, para: pertoJogador, vel: 2.4 },
        { camera: { x: pertoJogador.x, y: pertoJogador.y, dist: D * 0.62, dur: 1.2 } },
      ],
    },
    { virar: "jogador", para: ID.oakRota },
    { virar: ID.oakRota, para: "jogador" },
    { falar: { ...oak(), linhas: fala("outroThanks"), retrato: retratoOak("frontal") } },
    { chamar: () => devolverParceiro() },
    { esperar: 0.6 },
    { falar: { ...oak(), linhas: fala("professorPraise"), retrato: retratoOak("serious") } },
  ];
  if (op.trialBonusMove) {
    passos.push({
      falar: {
        ...oak(),
        linhas: fala("professorMoveAwakening", { name: nomeMon, move: nomeGolpe }),
        retrato: retratoOak("thinking"),
      },
    });
  }
  passos.push(
    { falar: { ...oak(), linhas: fala("professorLabInvite"), retrato: retratoOak("frontal") } },
    {
      paralelo: [
        { andar: ID.oakRota, para: { x: pertoJogador.x, y: pertoJogador.y + 9 }, vel: 3 },
        { camera: { x: corpo.x, y: corpo.y, dist: D, dur: 1.4, modo: "restore" } },
      ],
    },
    { chamar: () => concluirResgate() },
  );
  rodarCena(passos, { id: "resgate-desfecho", corpo });
}

function devolverParceiro() {
  const mon = pokemonNoCampo();
  if (mon && !mon.capturado) recolherDoCampo(mon);
  substituirParty([]);
  tocarRecolherBola();
  estado.itemGet = texto("avisos.parceiroDevolvido");
  avisar();
}

function concluirResgate() {
  const h = garantirHistoria();
  limparAtoresScriptados((a) => a.id === ID.oakRota || a.id === ID.bolsa || a.role === "trialBall");
  limparRattatasOpening();
  rota.fase = "idle";
  h.opening.stage = OPENING_STAGE.SCENE_THREE;
  h.cinemaAtiva = false;
  liberarHistoria();
  definirBgmHistoria(null);
  salvar({ silencioso: true });
  avisar();
}

/** Volta tudo da Rota 1 ao estado inicial (ex.: carregou outro estágio). */
export function resetarResgate() {
  rota.fase = "idle";
  limparRattatasOpening();
  esconderBolas();
}
