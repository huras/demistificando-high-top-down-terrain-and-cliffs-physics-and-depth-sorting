/**
 * Props de história no 3D: bolsa de campo do Carvalho e Pokébolas do resgate.
 * Pessoas (folha 4x4) vão pelo npc3d; aqui só objetos.
 */
import * as THREE from "three";
import { CHUNK_Y } from "../../config.js";
import { alturaSobPes } from "../../fisica/colisao.js";
import { aplicarLuzCidade } from "../../render/3d/luzes/mapaChao.js";
import { devolverInstanciaBola, obterInstanciaBola } from "../../pokemon/malhaBola.js";
import { listarAtoresScriptados } from "../atoresScriptados.js";

const DIAMETRO_BOLA = 0.34;
const DURACAO_POP = 0.5;
const ALTURA_POP = 1.1;

/** @type {THREE.Group | null} */
let raiz = null;
/** @type {Map<string, { grupo: THREE.Group, tipo: string, malha?: THREE.Object3D | null }>} */
const inst = new Map();
let relogio = 0;

const _quatTip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const _quatYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

function material(cor) {
  const mat = new THREE.MeshLambertMaterial({ color: cor });
  aplicarLuzCidade(mat);
  return mat;
}

let geoBolsa = null;
function criarBolsa() {
  if (!geoBolsa) {
    geoBolsa = {
      corpo: new THREE.BoxGeometry(0.62, 0.36, 0.34),
      aba: new THREE.BoxGeometry(0.64, 0.06, 0.26),
      alca: new THREE.TorusGeometry(0.2, 0.025, 6, 16, Math.PI),
      fecho: new THREE.BoxGeometry(0.1, 0.1, 0.03),
      mats: {
        couro: material(0x8a5a2b),
        aba: material(0x6e4520),
        metal: material(0xd8c27a),
      },
    };
  }
  const g = geoBolsa;
  const grupo = new THREE.Group();
  const corpo = new THREE.Mesh(g.corpo, g.mats.couro);
  corpo.position.y = 0.18;
  corpo.castShadow = true;
  const aba = new THREE.Mesh(g.aba, g.mats.aba);
  aba.position.set(0, 0.37, 0.05);
  aba.rotation.x = -0.18;
  const alca = new THREE.Mesh(g.alca, g.mats.aba);
  alca.position.y = 0.36;
  const fecho = new THREE.Mesh(g.fecho, g.mats.metal);
  fecho.position.set(0, 0.28, 0.18);
  grupo.add(corpo, aba, alca, fecho);
  grupo.rotation.y = 0.35;
  return grupo;
}

function criarBola(entry) {
  const grupo = new THREE.Group();
  const ph = new THREE.Mesh(
    new THREE.SphereGeometry(DIAMETRO_BOLA * 0.5, 12, 10),
    material(0xef4444),
  );
  grupo.add(ph);
  obterInstanciaBola("pokeball").then((malha) => {
    if (!malha) return;
    if (!inst.has(entry.id)) {
      devolverInstanciaBola(malha);
      return;
    }
    grupo.remove(ph);
    ph.geometry.dispose();
    if (malha.userData.escalaBase == null) malha.userData.escalaBase = malha.scale.x || 1;
    malha.scale.setScalar(malha.userData.escalaBase * (DIAMETRO_BOLA / 0.5));
    malha.quaternion.copy(_quatYaw).multiply(_quatTip);
    grupo.add(malha);
    entry.malha = malha;
  });
  return grupo;
}

export function ligarAtoresHistoria3d(cena) {
  if (raiz) return raiz;
  raiz = new THREE.Group();
  raiz.name = "historia-props";
  cena.add(raiz);
  return raiz;
}

function soloDe(ator) {
  if (Number.isFinite(ator.z) && ator.z > 0) return ator.z;
  const z = alturaSobPes(ator.x, ator.y, CHUNK_Y);
  if (z > 0) ator.z = z;
  return z > 0 ? z : 0;
}

function liberar(id, entry) {
  if (entry.malha) devolverInstanciaBola(entry.malha);
  raiz?.remove(entry.grupo);
  inst.delete(id);
}

export function sincronizarAtoresHistoria3d(yaw, dt = 0) {
  if (!raiz) return;
  relogio += dt;
  const atores = listarAtoresScriptados();
  const vivos = new Set();
  for (let i = 0; i < atores.length; i++) {
    const a = atores[i];
    const tipo = a.role === "bag" ? "bolsa" : a.role === "trialBall" ? "bola" : null;
    if (!tipo || a.oculto) continue;
    vivos.add(a.id);
    let entry = inst.get(a.id);
    if (!entry) {
      entry = { id: a.id, tipo, grupo: null, malha: null };
      inst.set(a.id, entry);
      entry.grupo = tipo === "bolsa" ? criarBolsa() : criarBola(entry);
      entry.grupo.name = `historia:${a.id}`;
      raiz.add(entry.grupo);
    }
    const solo = soloDe(a);
    if (tipo === "bolsa") {
      entry.grupo.position.set(a.x, solo, a.y);
      continue;
    }
    const raio = DIAMETRO_BOLA * 0.5;
    if (Number.isFinite(a.popT) && a.popT < DURACAO_POP && Number.isFinite(a.origemX)) {
      a.popT += dt;
      const u = Math.min(1, a.popT / DURACAO_POP);
      const x = a.origemX + (a.x - a.origemX) * u;
      const y = a.origemY + (a.y - a.origemY) * u;
      const arco = 4 * u * (1 - u) * ALTURA_POP;
      entry.grupo.position.set(x, solo + 0.35 + arco + raio * u, y);
      entry.grupo.scale.setScalar(0.4 + 0.6 * u);
      entry.grupo.rotation.x = u * Math.PI * 4;
    } else {
      const fase = (a.fase || 0) + relogio * 2.2;
      entry.grupo.position.set(a.x, solo + raio + 0.04 + Math.abs(Math.sin(fase)) * 0.05, a.y);
      entry.grupo.scale.setScalar(a.destaque ? 1.15 : 1);
      entry.grupo.rotation.x = 0;
      entry.grupo.rotation.y = yaw;
    }
  }
  for (const [id, entry] of inst) if (!vivos.has(id)) liberar(id, entry);
}
