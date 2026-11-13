/**
 * Toco 3D near-field: InstancedMesh só após o corte.
 * Árvore em pé / queimando continua no billboard PNG.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { ALTURA_BLOCO, CHUNK_XZ } from "../../config.js";
import {
  BASE_TRONCO,
  TRONCO_ALTURA_ALVO,
  TRONCO_CAP,
  TRONCO_COR_QUEIMADO,
  TRONCO_COR_VIVO,
  TRONCO_DIAMETRO_ALVO,
  TRONCO_JITTER_ESCALA,
  TRONCO_LIFT_Y,
} from "../../mundo/overworld/catalogoTronco.js";
import { alturaEm } from "../../mundo/altura.js";
import { PROPS } from "../../mundo/mapaDemo.js";
import { visitarVegetacaoNaArea } from "../../mundo/bioma/propsBioma.js";
import { obterRaioStream, onDirty } from "../../mundo/voxel/storeMundo.js";
import { FASE } from "../../campo/estadoProps.js";
import { estado as estadoJogo } from "../../jogo/estado.js";
import { marcarSombraSuja } from "./ceu/sombraEstavel.js";

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _esc = new THREE.Vector3(1, 1, 1);
const _eul = new THREE.Euler(0, 0, 0, "YXZ");
const _mat4 = new THREE.Matrix4();
const _cor = new THREE.Color();
const _lista = [];

/** @type {THREE.Group | null} */
let grupo = null;
/** @type {THREE.InstancedMesh[] | null} */
let malhas = null;
/** @type {Promise<void> | null} */
let pedido = null;
/** @type {THREE.Scene | null} */
let cenaRef = null;
/** Escala base XZ / Y depois do bake. */
let escalaXz = 1;
let escalaY = 1;
let pronto = false;
let assinatura = "";
let focoX = 0;
let focoY = 0;
let sujo = true;
let cancelarDirty = null;
let proximoRecalcMs = 0;
const RECALC_MIN_MS = 100;

function consertarNormais(geo) {
  const normal = geo.getAttribute("normal");
  if (!normal) {
    geo.computeVertexNormals();
    return;
  }
  const arr = normal.array;
  for (let i = 0; i < arr.length; i++) {
    if (Number.isFinite(arr[i])) continue;
    geo.computeVertexNormals();
    return;
  }
}

function ajustarMaterial(mat) {
  const lista = Array.isArray(mat) ? mat : [mat];
  for (let i = 0; i < lista.length; i++) {
    const m = lista[i];
    if (!m) continue;
    const cor = m.color?.isColor ? m.color.getHex() : 0x8b5a2b;
    const novo = new THREE.MeshLambertMaterial({
      name: m.name || "tronco",
      map: m.map || null,
      color: cor,
      side: THREE.FrontSide,
      depthWrite: true,
    });
    if (novo.map) {
      novo.map.colorSpace = THREE.SRGBColorSpace;
      novo.map.magFilter = THREE.NearestFilter;
      novo.map.minFilter = THREE.NearestFilter;
      novo.map.generateMipmaps = false;
      novo.map.needsUpdate = true;
    }
    lista[i] = novo;
    m.dispose();
  }
  return Array.isArray(mat) ? lista : lista[0];
}

function carregarGltf() {
  return new Promise((resolve, reject) => {
    new GLTFLoader().load(BASE_TRONCO, (gltf) => {
      resolve(gltf.scene || gltf.scenes?.[0] || null);
    }, undefined, reject);
  });
}

function hashProp(prop) {
  const id = String(prop.id || `${prop.x},${prop.y}`);
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

function ehTroncoVisivel(prop) {
  if (!prop || prop.tipo !== "arvore") return false;
  if (prop.oculto || prop.ocultoBillboard) return false;
  if (prop.forcaCarregado) return false;
  return (
    prop.fase === FASE.CAINDO ||
    prop.fase === FASE.TOCO ||
    prop.fase === FASE.TOCO_QUEIMADO
  );
}

function corFase(prop) {
  if (prop.fase === FASE.TOCO_QUEIMADO) return TRONCO_COR_QUEIMADO;
  return TRONCO_COR_VIVO;
}

function raioDesenho() {
  return Math.max(1, obterRaioStream() | 0) * CHUNK_XZ;
}

function recolherArvores(px, py) {
  _lista.length = 0;
  const r = raioDesenho();
  const r2 = r * r;
  function por(prop) {
    if (!ehTroncoVisivel(prop)) return;
    if (_lista.length >= TRONCO_CAP) return;
    const dx = prop.x - px;
    const dy = prop.y - py;
    if (dx * dx + dy * dy > r2) return;
    _lista.push(prop);
  }
  for (let i = 0; i < PROPS.length; i++) por(PROPS[i]);
  visitarVegetacaoNaArea(px - r, py - r, px + r, py + r, por);
  return _lista;
}

function prepararPartes(raiz) {
  raiz.updateMatrixWorld(true);
  const caixa = new THREE.Box3().setFromObject(raiz);
  if (caixa.isEmpty()) throw new Error("tronco sem volume");
  const sy = Math.max(0.01, caixa.max.y - caixa.min.y);
  const sx = Math.max(0.01, caixa.max.x - caixa.min.x);
  const sz = Math.max(0.01, caixa.max.z - caixa.min.z);
  const diam = Math.max(sx, sz);
  escalaXz = TRONCO_DIAMETRO_ALVO / diam;
  escalaY = TRONCO_ALTURA_ALVO / sy;
  const cx = (caixa.min.x + caixa.max.x) * 0.5;
  const cz = (caixa.min.z + caixa.max.z) * 0.5;
  const cy = caixa.min.y;

  const partes = [];
  raiz.traverse((filho) => {
    if (!filho.isMesh || !filho.geometry) return;
    consertarNormais(filho.geometry);
    filho.material = ajustarMaterial(filho.material);
    if (filho.material?.visible === false) return;
    const geo = filho.geometry.clone();
    if (geo.getAttribute("uv1")) geo.deleteAttribute("uv1");
    if (geo.getAttribute("uv2")) geo.deleteAttribute("uv2");
    filho.updateWorldMatrix(true, false);
    geo.applyMatrix4(filho.matrixWorld);
    geo.translate(-cx, -cy, -cz);
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const mat = Array.isArray(filho.material) ? filho.material[0] : filho.material;
    if (!mat || mat.visible === false) return;
    partes.push({ geo, mat: mat.clone() });
  });
  if (!partes.length) throw new Error("tronco sem malha");
  return partes;
}

function montarMalhas(raiz) {
  const partes = prepararPartes(raiz);
  grupo = new THREE.Group();
  grupo.name = "tronco-arvore";
  malhas = [];
  for (let i = 0; i < partes.length; i++) {
    const { geo, mat } = partes[i];
    const mesh = new THREE.InstancedMesh(geo, mat, TRONCO_CAP);
    mesh.name = `tronco-parte-${i}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(TRONCO_CAP * 3),
      3,
    );
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    grupo.add(mesh);
    malhas.push(mesh);
  }
  if (cenaRef) cenaRef.add(grupo);
  pronto = true;
  sujo = true;
}

function garantirMalhas(scene) {
  cenaRef = scene;
  if (malhas || pedido) return;
  pedido = carregarGltf()
    .then((raiz) => {
      if (!raiz) throw new Error("tronco sem cena");
      montarMalhas(raiz);
    })
    .catch((err) => {
      console.error("tronco 3d", err);
      pedido = null;
      pronto = false;
      malhas = null;
      grupo = null;
    });
}

export function troncoCarregado() {
  return !!(pronto && malhas && grupo);
}

function limparInstancias() {
  if (!malhas) return;
  for (let m = 0; m < malhas.length; m++) malhas[m].count = 0;
}

function sincronizar(px, py, forcar = false) {
  if (!troncoCarregado()) {
    if (cenaRef && !malhas && !pedido) garantirMalhas(cenaRef);
    return;
  }
  if (estadoJogo.interior?.sala3d) {
    grupo.visible = false;
    limparInstancias();
    assinatura = "";
    return;
  }

  const agora = performance.now();
  if (!forcar && !sujo && agora < proximoRecalcMs) return;
  if (Number.isFinite(px) && Number.isFinite(py)) {
    const dx = px - focoX;
    const dy = py - focoY;
    if (dx * dx + dy * dy > 36) sujo = true;
    focoX = px;
    focoY = py;
  }
  if (!forcar && !sujo) return;
  sujo = false;
  proximoRecalcMs = agora + RECALC_MIN_MS;

  const lista = recolherArvores(focoX, focoY);
  const n = Math.min(lista.length, TRONCO_CAP);
  let marca = `${n}|`;
  grupo.visible = n > 0;

  for (let i = 0; i < n; i++) {
    const prop = lista[i];
    const u = hashProp(prop);
    const jitter = 1 + (u * 2 - 1) * TRONCO_JITTER_ESCALA;
    const sx = escalaXz * jitter;
    const sy = escalaY * jitter;
    const yaw = u * Math.PI * 2;
    const piso = alturaEm(Math.floor(prop.x), Math.floor(prop.y));
    const y = (Number.isFinite(piso) ? piso : 0) * ALTURA_BLOCO + TRONCO_LIFT_Y;
    _pos.set(prop.x, y, prop.y);
    _eul.set(0, yaw, 0);
    _quat.setFromEuler(_eul);
    _esc.set(sx, sy, sx);
    _mat4.compose(_pos, _quat, _esc);
    const tint = corFase(prop);
    _cor.setRGB(tint.r, tint.g, tint.b);
    for (let m = 0; m < malhas.length; m++) {
      malhas[m].setMatrixAt(i, _mat4);
      malhas[m].setColorAt(i, _cor);
    }
    marca += `${prop.id || i}@${prop.fase}@${piso}|`;
  }

  for (let m = 0; m < malhas.length; m++) {
    malhas[m].count = n;
    malhas[m].instanceMatrix.needsUpdate = true;
    if (malhas[m].instanceColor) malhas[m].instanceColor.needsUpdate = true;
    if (n > 0) malhas[m].computeBoundingSphere();
  }

  if (marca !== assinatura) {
    assinatura = marca;
    marcarSombraSuja();
  }
}

/**
 * @param {THREE.Scene} scene
 */
export function criarTroncoArvore3d(scene) {
  garantirMalhas(scene);
  cancelarDirty = onDirty(() => {
    sujo = true;
  });
  return {
    get grupo() {
      return grupo;
    },
    atualizar(px = 0, py = 0) {
      sincronizar(px, py, false);
    },
    forcar(px = 0, py = 0) {
      sujo = true;
      sincronizar(px, py, true);
    },
    liberar() {
      cancelarDirty?.();
      cancelarDirty = null;
      if (grupo && cenaRef) cenaRef.remove(grupo);
      if (malhas) {
        for (let i = 0; i < malhas.length; i++) {
          malhas[i].geometry?.dispose();
          malhas[i].material?.dispose();
          malhas[i].dispose?.();
        }
      }
      malhas = null;
      grupo = null;
      pedido = null;
      pronto = false;
      assinatura = "";
      cenaRef = null;
    },
  };
}
