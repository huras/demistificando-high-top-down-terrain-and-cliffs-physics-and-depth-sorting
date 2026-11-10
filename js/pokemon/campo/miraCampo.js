/**
 * Mira compartilhada do overworld: marca → hover mon → bloco → chão.
 * Zero alloc no ponto reutilizado (campo e simbiose).
 */
import { alturaSobPes } from "../../fisica/colisao.js";
import { atualizarHoverBloco, obterHoverBloco, obterPonteiroCanvas } from "../../entrada/hoverBloco.js";
import { raioDoPonteiro } from "../../render/3d/camera3d.js";
import { obterCenario3d } from "../../render/3d/cenario3d.js";
import { atorSobPonteiro } from "../clique.js";
import { projetar3d, projetarChao3d } from "../hud.js";
import { alcanceCorpo, alcanceTiro } from "../ia/espaco.js";
import { alvoDeOrdem } from "../party.js";

/** Ponto de mira reutilizado. Não é ator: fora de sólidos, party e save. */
export const pontoMira = {
  _pontoOrdem: true,
  faccao: "ponto",
  invulneravel: true,
  hp: 1,
  hpMax: 1,
  morto: false,
  capturado: false,
  x: 0,
  y: 0,
  z: 0,
  elevacao: 0,
};

/** Destino mutável reutilizado por resolverDestinoCampo. */
const destino = {
  alvo: null,
  x: 0,
  y: 0,
  z: 0,
};

export function atorUtilMira(mon, ator) {
  if (!ator || ator === mon || ator._pontoOrdem) return false;
  if (ator.morto || ator.capturado || !(ator.hp > 0)) return false;
  if (ator.faccao === "party" || ator.faccao === "treinador") return false;
  return true;
}

function pontoNoChao(raio, z) {
  const dz = raio.dz;
  if (Math.abs(dz) < 1e-6) return { x: raio.ox, y: raio.oy, z };
  const t = (z - raio.oz) / dz;
  if (!(t >= 0)) return { x: raio.ox, y: raio.oy, z };
  return { x: raio.ox + raio.dx * t, y: raio.oy + raio.dy * t, z };
}

function pisoEm(x, y, z) {
  const h = alturaSobPes(x, y, z + 8);
  return h > 0 ? h : z;
}

function preencherDestino(alvo, x, y, z) {
  destino.alvo = alvo;
  destino.x = x;
  destino.y = y;
  destino.z = z;
  return destino;
}

/** Marca do jogador, senão o mon sob o mouse, senão o voxel, senão o chão do raio. */
export function resolverDestinoCampo(mon) {
  const marcado = alvoDeOrdem();
  if (atorUtilMira(mon, marcado)) {
    return preencherDestino(
      marcado,
      marcado.x,
      marcado.y,
      marcado.elevacao ?? marcado.z ?? 0,
    );
  }

  const canvas = document.getElementById("canvas-3d");
  const cen = obterCenario3d();
  const ptr = canvas ? obterPonteiroCanvas(canvas) : null;
  if (!ptr || !cen?.camera3d || !canvas?.width || !canvas?.height) return null;

  const cam = cen.camera3d.cam || cen.camera3d;
  const hover = atorSobPonteiro(
    ptr.x,
    ptr.y,
    projetar3d(cam, canvas.width, canvas.height),
    projetarChao3d(cam, canvas.width, canvas.height),
  );
  if (atorUtilMira(mon, hover)) {
    return preencherDestino(
      hover,
      hover.x,
      hover.y,
      hover.elevacao ?? hover.z ?? 0,
    );
  }

  atualizarHoverBloco();
  const bloco = obterHoverBloco();
  if (bloco && bloco.id > 0) {
    const x = bloco.x + 0.5;
    const y = bloco.y + 0.5;
    return preencherDestino(null, x, y, pisoEm(x, y, bloco.z));
  }

  const ndcX = (ptr.x / canvas.width) * 2 - 1;
  const ndcY = -((ptr.y / canvas.height) * 2 - 1);
  const raio = raioDoPonteiro(cen.camera3d, ndcX, ndcY);
  const base = mon.elevacao ?? mon.z ?? 0;
  const chao = pontoNoChao(raio, base);
  return preencherDestino(null, chao.x, chao.y, pisoEm(chao.x, chao.y, base));
}

/** Materializa o ponto reutilizado nas coordenadas pedidas. */
export function materializarPonto(x, y, z) {
  pontoMira.x = x;
  pontoMira.y = y;
  pontoMira.z = z;
  pontoMira.elevacao = z;
  pontoMira.hp = 1;
  pontoMira.morto = false;
  pontoMira.capturado = false;
  return pontoMira;
}

export function alcanceDaOrdem(def) {
  if (!def) return 2.5;
  if (def.debuff?.target === "self" && !def.ailment) return 0;
  if (def.forma === "projectile" || def.forma === "arc") return alcanceTiro(def);
  if (def.forma === "radius") return Math.max(2.2, def.alcance || 2.2);
  if (def.forma === "contact") return alcanceCorpo(def);
  const lista = Number(def.alcance);
  return Number.isFinite(lista) && lista > 0 ? lista : 8;
}

export function golpeEhSelf(def) {
  return !!(def && def.debuff?.target === "self" && !def.ailment);
}

export function golpePrecisaAtor(def) {
  if (!def) return true;
  if (golpeEhSelf(def)) return false;
  if (def.forma === "contact") return true;
  if ((def.poder || 0) <= 0 && (def.ailment || (def.debuff && def.debuff.target !== "self"))) {
    return true;
  }
  return false;
}
