/** Pessoas da abertura (folhas wergan 4x4) e quem aparece em cada estágio. */

import { ALTURA_PRACA } from "../../mundo/regiao/amostraKanto.js";
import { definirNpcLabOculto } from "../../mundo/cidade/laboratorio.js";
import { OPENING_STAGE } from "../flags.js";
import {
  adicionarAtorScriptado,
  limparAtoresScriptados,
  obterAtorScriptado,
} from "../atoresScriptados.js";
import { locaisLab, locaisOpening, trioForaDoLab } from "./locais.js";
import { nomeOpening, retratoOak, retratoRival } from "./textos.js";

const PASTA = "/assets/people/logic 1";
export const FOLHAS = Object.freeze({
  red: `${PASTA}/kanto___red_by_wergan_dm1wxre.png`,
  blue: `${PASTA}/kanto___blue_by_wergan_dm15jld.png`,
  leaf: `${PASTA}/kanto___leaf_by_wergan_dm15lch.png`,
  oak: `${PASTA}/kanto___professeur_chen_by_wergan_dm1xxed.png`,
});

export const ID = Object.freeze({
  red: "opening-red",
  blue: "opening-blue",
  leaf: "opening-leaf",
  oakRota: "opening-oak",
  oakLab: "lab-oak",
  bolsa: "opening-bag",
});

/**
 * @param {"red"|"blue"|"leaf"|"oak"} quem
 * @param {string} id
 * @param {{ x: number, y: number, facing?: { x: number, y: number } }} pos
 * @param {object} [extra]
 */
export function criarPessoa(quem, id, pos, extra = {}) {
  const existente = obterAtorScriptado(id);
  if (existente) return existente;
  return adicionarAtorScriptado({
    id,
    openingActor: true,
    role: quem === "oak" ? "professor" : `rival-${quem}`,
    quem,
    nome: nomeOpening(quem),
    retrato: quem === "oak" ? retratoOak("frontal") : retratoRival(quem),
    folha4x4: FOLHAS[quem],
    x: pos.x,
    y: pos.y,
    z: extra.z ?? 0,
    facing: { ...(pos.facing || { x: 0, y: 1 }) },
    ...extra,
  });
}

const TRIO = ["red", "blue", "leaf"];

function removerTrio() {
  limparAtoresScriptados((a) => a.id === ID.red || a.id === ID.blue || a.id === ID.leaf);
}

/** Trio em Pallet, na porta do lab. */
function garantirTrioPallet() {
  const pos = trioForaDoLab();
  if (!pos) return;
  for (const quem of TRIO) {
    const a = obterAtorScriptado(ID[quem]);
    if (a && a.cena !== "pallet") removerTrio();
  }
  for (const quem of TRIO) criarPessoa(quem, ID[quem], pos[quem], { cena: "pallet" });
}

/** Trio esperando dentro do lab (Red e Leaf no fundo, Blue no saguão). */
function garantirTrioLab() {
  const L = locaisLab();
  for (const quem of TRIO) {
    const a = obterAtorScriptado(ID[quem]);
    if (a && a.cena !== "lab") removerTrio();
  }
  const facing = { x: 0, y: -1 };
  criarPessoa("red", ID.red, { ...L.esperaRed, facing }, { cena: "lab", z: ALTURA_PRACA, _noChao: true });
  criarPessoa("leaf", ID.leaf, { ...L.esperaLeaf, facing: { x: -1, y: 0 } }, { cena: "lab", z: ALTURA_PRACA, _noChao: true });
  criarPessoa("blue", ID.blue, { ...L.esperaBlue, facing: { x: 0, y: 1 } }, { cena: "lab", z: ALTURA_PRACA, _noChao: true });
}

/** Carvalho animado no lugar do Carvalho fixo da planta. */
function garantirOakLab(presente) {
  definirNpcLabOculto("oak", true);
  if (!presente) {
    limparAtoresScriptados((a) => a.id === ID.oakLab);
    return;
  }
  const L = locaisLab();
  criarPessoa("oak", ID.oakLab, { ...L.oak, facing: { x: 0, y: 1 } }, {
    role: "labOak",
    z: ALTURA_PRACA,
    _noChao: true,
  });
}

function garantirOakRota() {
  const loc = locaisOpening();
  criarPessoa("oak", ID.oakRota, { ...loc.professor, facing: { x: 0, y: 1 } }, {
    retrato: retratoOak("pinch"),
    invulneravel: true,
  });
}

/** Ajusta quem existe no mundo para o estágio atual (idempotente; roda todo frame). */
export function sincronizarAtoresDoEstagio(stage, { emCena = false } = {}) {
  if (emCena) return;
  const S = OPENING_STAGE;
  const oakNaRota = stage === S.RESCUE_ROUTE || stage === S.RESCUE_BATTLE;
  const oakSumido = stage === S.VISIT_LAB || stage === S.CHECK_LAB || oakNaRota;
  garantirOakLab(!oakSumido);
  if (oakNaRota) garantirOakRota();
  else limparAtoresScriptados((a) => a.id === ID.oakRota);

  if (stage === S.VISIT_LAB || stage === S.CHECK_LAB || stage === S.RESCUE_ROUTE) {
    garantirTrioPallet();
  } else if (
    stage === S.RESCUE_BATTLE ||
    stage === S.SCENE_THREE ||
    stage === S.PARCEL ||
    stage === S.FINAL_STARTER ||
    stage === S.TRIO_CEREMONY
  ) {
    garantirTrioLab();
  } else {
    removerTrio();
  }
}
