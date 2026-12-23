/** Âncoras da abertura: Pallet (porta do lab), Rota 1 e pontos de cena dentro do lab. */

import { AREA_KANTO, zonaNoMundo } from "../../mundo/regiao/grafoKanto.js";
import { deLocalKanto } from "../../mundo/bounds.js";
import { CIDADES_KANTO } from "../../mundo/regiao/kantoCidades.js";
import { saidaDaPorta } from "../../mundo/regiao/volumesCidade.js";
import { portaDoModelo } from "../../mundo/cidade/cascaCasa.js";
import { ORIGEM_LAB_X, ORIGEM_LAB_Y, plantaLaboratorio } from "../../mundo/cidade/laboratorio.js";

const CENTRO = AREA_KANTO * 0.5;

function cidade(key) {
  return CIDADES_KANTO.find((c) => c.key === key) || null;
}

/** Centro mundial de uma área (ax, ay). */
export function mundoDaArea(ax, ay, lx = CENTRO, ly = CENTRO) {
  return deLocalKanto(ax * AREA_KANTO + lx, ay * AREA_KANTO + ly);
}

let cacheRota = null;

export function locaisOpening() {
  if (cacheRota) return cacheRota;
  const pallet = cidade("pallet-town");
  const viridian = cidade("viridian");
  // Rota 1: primeira área ao norte de Pallet, logo depois da saída da cidade.
  const routeAx = pallet?.ax ?? 10;
  const routeAy = (pallet?.ay ?? 17) - 1;
  const professor = mundoDaArea(routeAx, routeAy, CENTRO, CENTRO + 24);
  // A bolsa caiu no caminho de quem vem de Pallet (sul), antes do Carvalho cercado.
  const bag = mundoDaArea(routeAx, routeAy, CENTRO + 1.5, CENTRO + 36);
  cacheRota = {
    palletAx: pallet?.ax ?? 10,
    palletAy: pallet?.ay ?? 17,
    viridianAx: viridian?.ax ?? 10,
    viridianAy: viridian?.ay ?? 11,
    routeAx,
    routeAy,
    professor,
    bag,
    /** Ponto onde o jogador para ao lado da bolsa (ao sul, olhando o Carvalho). */
    jogadorBolsa: { x: bag.x, y: bag.y + 1.3 },
    /** Gatilho do resgate: chegar perto da bolsa vindo do sul. */
    raioGatilho: 13,
    rattata: [
      { x: professor.x - 1.8, y: professor.y + 1.2 },
      { x: professor.x + 1.9, y: professor.y + 0.9 },
    ],
  };
  return cacheRota;
}

/** @type {Map<string, { x: number, y: number } | null>} */
const cachePortas = new Map();

/** Saída (mundo) da porta do primeiro prédio com esse papel na cidade, ou null. */
export function portaDaCidade(cidadeKey, papel) {
  const chave = `${cidadeKey}:${papel}`;
  if (cachePortas.has(chave)) return cachePortas.get(chave);
  const c = cidade(cidadeKey);
  if (!c) return null;
  const centro = mundoDaArea(c.ax, c.ay);
  const zona = zonaNoMundo(centro.x, centro.y);
  const volumes = zona?.layout?.volumes;
  if (!volumes) return null;
  const predio = volumes.find((v) => v.papel === papel);
  let saida = null;
  if (predio) {
    const origem = deLocalKanto(c.ax * AREA_KANTO, c.ay * AREA_KANTO);
    saida = saidaDaPorta(predio, origem.x, origem.y, portaDoModelo(predio.modelo));
  }
  cachePortas.set(chave, saida);
  return saida;
}

export function portaLabPallet() {
  return portaDaCidade("pallet-town", "lab");
}

/** Trio do lado de fora, flanqueando a porta sem bloquear a entrada. */
export function trioForaDoLab() {
  const p = portaLabPallet();
  if (!p) return null;
  return {
    red: { x: p.x - 2.6, y: p.y + 1.4, facing: { x: 1, y: 0 } },
    leaf: { x: p.x - 1.9, y: p.y + 2.9, facing: { x: 1, y: 0 } },
    blue: { x: p.x + 2.7, y: p.y + 1.7, facing: { x: -1, y: 0 } },
  };
}

/** Pontos de cena dentro do lab (mundo). */
let cacheLab = null;
export function locaisLab() {
  if (cacheLab) return cacheLab;
  const planta = plantaLaboratorio();
  const { b, d } = planta.salas;
  const bx = (b.x0 + b.x1) / 2;
  const oakNpc = planta.npcs.find((n) => n.id === "oak");
  const mesas = planta.moveis.filter((m) => m.id === "mesa");
  const topoMesas = Math.min(...mesas.map((m) => m.y - m.halfH));
  const fundoLinha1 = Math.min(...mesas.map((m) => m.footY));
  const topoLinha2 = Math.max(...mesas.map((m) => m.y - m.halfH));
  const yCerimonia = topoMesas - 1.15;
  const w = (x, y) => ({ x: ORIGEM_LAB_X + x, y: ORIGEM_LAB_Y + y });
  const corredorEsq = b.x0 + 2.0;
  const corredorDir = b.x1 - 2.0;
  cacheLab = {
    oak: w(oakNpc.x, oakNpc.y),
    jogador: w(bx, yCerimonia),
    red: w(bx - 1.7, yCerimonia + 0.2),
    leaf: w(bx + 1.7, yCerimonia + 0.2),
    blue: w(bx + 3.3, yCerimonia),
    /** Red e Leaf esperam no fundo da sala principal; Blue no saguão de entrada. */
    esperaRed: w(bx - 3.2, b.y1 - 2.6),
    esperaLeaf: w(bx - 1.6, b.y1 - 2.1),
    esperaBlue: w(bx + 1.7, d.y0 + 1.7),
    /** Corredores laterais (fora das mesas) e central (entre as colunas de mesa). */
    corredorEsq: ORIGEM_LAB_X + corredorEsq,
    corredorDir: ORIGEM_LAB_X + corredorDir,
    corredorMesas: ORIGEM_LAB_X + bx,
    yCerimonia: ORIGEM_LAB_Y + yCerimonia,
    yEntreLinhas: ORIGEM_LAB_Y + (fundoLinha1 + topoLinha2) / 2,
    saidaPorta: w(bx, planta.rows - 1.3),
    topoMesasLocal: topoMesas,
    mesas,
  };
  return cacheLab;
}

/**
 * Onde um rival para na frente da bola (mundo), e o caminho saindo do ponto da cerimônia.
 * @param {{ x: number, y: number, mesaI: number }} bola coords locais da planta
 */
export function caminhoAteBola(bola, de) {
  const L = locaisLab();
  const mesa = L.mesas[bola.mesaI | 0];
  const bx = ORIGEM_LAB_X + bola.x;
  const linhaDeCima = mesa && Math.abs(mesa.y - mesa.halfH - L.topoMesasLocal) < 0.05;
  if (linhaDeCima) {
    const y = ORIGEM_LAB_Y + mesa.y - mesa.halfH - 0.55;
    return [
      { x: de.x, y },
      { x: bx, y },
    ];
  }
  return [
    { x: L.corredorMesas, y: de.y },
    { x: L.corredorMesas, y: L.yEntreLinhas },
    { x: bx, y: L.yEntreLinhas },
  ];
}
