/**
 * Os 2 Rattata que cercam o Carvalho na Rota 1. Selvagens reais (mesmo padrão
 * dos guardiões de santuário): parados em volta dele até a batalha começar.
 */
import { CHUNK_Y } from "../../config.js";
import { estado } from "../../jogo/estado.js";
import { alturaSobPes } from "../../fisica/colisao.js";
import { criarAtor } from "../../pokemon/ator.js";
import { especie } from "../../pokemon/dados.js";
import { PERFIL_A_PE } from "../../navegacao/perfilMovimento.js";
import { OPENING_STAGE } from "../flags.js";
import { locaisOpening } from "./locais.js";

const NIVEL = 3;
const RAIO_CERCO = 1.9;
/** Raio sem ninho/grama em volta do Carvalho: cobre a bolsa, a arena e o agro dos selvagens. */
const RAIO_SEM_SELVAGEM = 56;

const ESTAGIOS_ATE_RESGATE = new Set([
  OPENING_STAGE.VISIT_LAB,
  OPENING_STAGE.CHECK_LAB,
  OPENING_STAGE.RESCUE_ROUTE,
  OPENING_STAGE.RESCUE_BATTLE,
]);

/** Selvagens comuns ficam longe do Carvalho até o resgate terminar. */
export function zonaSemSelvagemOpening(x, y) {
  const op = estado.historia?.opening;
  if (!op?.active || !ESTAGIOS_ATE_RESGATE.has(op.stage)) return false;
  const p = locaisOpening().professor;
  const dx = x - p.x;
  const dy = y - p.y;
  return dx * dx + dy * dy < RAIO_SEM_SELVAGEM * RAIO_SEM_SELVAGEM;
}

/** @type {object[]} */
const rattatas = [];
let tCerco = 0;

export function rattatasOpening() {
  return rattatas;
}

export function limparRattatasOpening() {
  rattatas.length = 0;
}

export function garantirRattatasOpening(zChao = 0) {
  if (rattatas.length) return rattatas;
  const esp = especie("rattata");
  if (!esp) return rattatas;
  const loc = locaisOpening();
  for (let i = 0; i < loc.rattata.length; i++) {
    const p = loc.rattata[i];
    const ator = criarAtor({
      id: `opening-rattata-${i}`,
      especie: esp,
      nivel: NIVEL,
      faccao: "selvagem",
      x: p.x,
      y: p.y,
      z: zChao,
      casaX: loc.professor.x,
      casaY: loc.professor.y,
      casaZ: zChao,
      hostil: false,
      efemero: true,
      dormindo: 0,
      raioTerritorio: 18,
    });
    ator.perfil = PERFIL_A_PE;
    ator._stageParked = true;
    ator._cercoAng = i === 0 ? Math.PI * 0.85 : Math.PI * 0.15;
    ator._openingRattata = true;
    rattatas.push(ator);
  }
  return rattatas;
}

/** Antes da batalha: rondam o Carvalho, sempre olhando pra ele. */
export function tickCercoRattatas(dt) {
  if (!rattatas.length) return;
  tCerco += dt;
  const oak = locaisOpening().professor;
  for (let i = 0; i < rattatas.length; i++) {
    const a = rattatas[i];
    if (!a._stageParked || a.morto) continue;
    const ang = a._cercoAng + Math.sin(tCerco * 1.6 + i * 2.1) * 0.45;
    const nx = oak.x + Math.cos(ang) * RAIO_CERCO;
    const ny = oak.y + Math.sin(ang) * RAIO_CERCO * 0.8;
    a.andando = Math.hypot(nx - a.x, ny - a.y) > 0.002;
    a.x = nx;
    a.y = ny;
    const z = alturaSobPes(nx, ny, a.z > 0 ? a.z + 2 : CHUNK_Y);
    if (z > 0) {
      a.z = z;
      a.elevacao = z;
    }
    a.vx = 0;
    a.vy = 0;
    const dx = oak.x - a.x;
    const dy = oak.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    a.dirX = dx / d;
    a.dirY = dy / d;
  }
}

/** Libera os Rattata para lutar contra o parceiro provisório. */
export function soltarRattatasNaBatalha(alvo) {
  for (let i = 0; i < rattatas.length; i++) {
    const a = rattatas[i];
    a._stageParked = false;
    a.hostil = true;
    a.agroPersistente = true;
    a.prefereParty = true;
    a.modo = "agro";
    a.alvo = alvo || null;
    a.raioAgro = 18;
  }
}

/** Remove os que já sumiram (capturados ou cadáver expirado). */
export function tickRattatasOpening() {
  for (let i = rattatas.length - 1; i >= 0; i--) {
    const a = rattatas[i];
    if (a.capturado || (a.morto && a.mortoAte && performance.now() >= a.mortoAte)) {
      a._derrotado = true;
      rattatas.splice(i, 1);
    }
  }
}

export function rattatasDerrotados() {
  for (let i = 0; i < rattatas.length; i++) {
    const a = rattatas[i];
    if (!a.morto && !a.capturado && a.hp > 0) return false;
  }
  return true;
}
