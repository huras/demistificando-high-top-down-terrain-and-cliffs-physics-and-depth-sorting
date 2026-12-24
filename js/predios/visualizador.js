import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { MTLLoader } from "three/addons/loaders/MTLLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { urlDoModelo } from "../mundo/cidade/catalogoCasas.js";
import { PREDIOS } from "./catalogo.js";

const LARGURA = 6;
const AFASTAMENTO = 4;

const statusEl = document.getElementById("status");
const listaEl = document.getElementById("lista");
const notaEl = document.getElementById("nota-predio");
const canvas = document.getElementById("vista");
const girarEl = document.getElementById("girar");
const arameEl = document.getElementById("arame");
const rotOriginal = document.getElementById("rotulo-original");
const rotNovo = document.getElementById("rotulo-novo");

const sombraDuplaEl = document.getElementById("sombra-dupla");

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x121814, 1);
const cena = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 200);
const controles = new OrbitControls(camera, canvas);
controles.enableDamping = true;
controles.target.set(0, 1.4, 0);

cena.add(new THREE.HemisphereLight(0xe8f4ff, 0x3a3128, 1.6));
const sol = new THREE.DirectionalLight(0xfff4e0, 1.4);
sol.position.set(-7, 12, -5);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.5, far: 40 });
sol.shadow.bias = -0.0005;
sol.shadow.normalBias = 0.02;
cena.add(sol);
const chao = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.45 }));
chao.rotation.x = -Math.PI / 2;
chao.position.y = 0.002;
chao.receiveShadow = true;
cena.add(chao);
const contraluz = new THREE.DirectionalLight(0xcfe0ff, 0.6);
contraluz.position.set(-6, 8, -10);
cena.add(contraluz);
cena.add(new THREE.GridHelper(40, 40, 0x3d5248, 0x243028));

const palco = new THREE.Group();
cena.add(palco);

let modo = "ambos";
let atual = null;
const cacheModelos = new Map();

function sanitizarMtl(texto) {
  return String(texto || "")
    .split(/\r?\n/)
    .filter((linha) => !/^map_d\s/i.test(linha))
    .join("\n");
}

function carregarObj({ base, arquivo }) {
  const chave = base + arquivo;
  if (cacheModelos.has(chave)) return cacheModelos.get(chave);
  const urlBase = urlDoModelo(base);
  const promessa = fetch(urlBase + urlDoModelo(arquivo.replace(/\.obj$/i, ".mtl")))
    .then((res) => (res.ok ? res.text() : ""))
    .then((texto) => {
      const mats = new MTLLoader().parse(sanitizarMtl(texto), urlBase);
      mats.preload();
      return new Promise((resolve, reject) => {
        new OBJLoader().setMaterials(mats).load(urlBase + urlDoModelo(arquivo), resolve, undefined, reject);
      });
    })
    .then(prepararModelo);
  cacheModelos.set(chave, promessa);
  return promessa;
}

function nomeDoMaterial(mesh) {
  const m = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  return String(m?.name || "").toLowerCase();
}

function materialDoJogo(m) {
  const novo = new THREE.MeshLambertMaterial({
    name: m?.name || "",
    map: m?.map || null,
    color: 0xffffff,
    alphaTest: 0.2,
    side: THREE.FrontSide,
    shadowSide: THREE.DoubleSide,
  });
  if (novo.map) {
    novo.map.colorSpace = THREE.SRGBColorSpace;
    novo.map.magFilter = THREE.NearestFilter;
    novo.map.minFilter = THREE.NearestFilter;
    novo.map.generateMipmaps = false;
  }
  return novo;
}

/** Mesmo tratamento do jogo: tira o kage, face única, escala pra pegada. */
function prepararModelo(raiz) {
  const lixo = [];
  raiz.traverse((filho) => {
    if (!filho.isMesh) return;
    if (nomeDoMaterial(filho).includes("kage")) {
      lixo.push(filho);
      return;
    }
    filho.material = Array.isArray(filho.material)
      ? filho.material.map(materialDoJogo)
      : materialDoJogo(filho.material);
    filho.castShadow = true;
    filho.receiveShadow = true;
  });
  for (const mesh of lixo) mesh.parent?.remove(mesh);
  const caixa = new THREE.Box3().setFromObject(raiz);
  const escala = LARGURA / (caixa.max.x - caixa.min.x);
  raiz.position.set(
    -((caixa.min.x + caixa.max.x) * 0.5) * escala,
    -caixa.min.y * escala,
    -((caixa.min.z + caixa.max.z) * 0.5) * escala,
  );
  raiz.scale.setScalar(escala);
  const grupo = new THREE.Group();
  grupo.add(raiz);
  grupo.userData.altura = (caixa.max.y - caixa.min.y) * escala;
  return grupo;
}

function aplicarArame() {
  palco.traverse((filho) => {
    if (!filho.isMesh) return;
    const lista = Array.isArray(filho.material) ? filho.material : [filho.material];
    for (const m of lista) {
      m.wireframe = arameEl.checked;
      const lado = sombraDuplaEl.checked ? THREE.DoubleSide : null;
      if (m.shadowSide !== lado) {
        m.shadowSide = lado;
        m.needsUpdate = true;
      }
    }
  });
}

function montarPalco() {
  palco.clear();
  if (!atual) return;
  const { original, novo } = atual;
  const metade = (LARGURA + AFASTAMENTO) * 0.5;
  if (modo === "ambos") {
    original.position.set(-metade, 0, 0);
    novo.position.set(metade, 0, 0);
    palco.add(original, novo);
  } else if (modo === "original") {
    original.position.set(0, 0, 0);
    palco.add(original);
  } else {
    novo.position.set(0, 0, 0);
    palco.add(novo);
  }
  rotOriginal.hidden = modo === "novo";
  rotNovo.hidden = modo === "original";
  aplicarArame();
}

const VISTAS = {
  frente: [0, 0.35, 1],
  tras: [0, 0.35, -1],
  esquerda: [-1, 0.35, 0],
  direita: [1, 0.35, 0],
  topo: [0, 1, 0.001],
  jogo: [0, 1.1, 1],
  "jogo-tras": [0, 1.1, -1],
};

function irParaVista(nome) {
  redimensionar();
  const dir = new THREE.Vector3(...VISTAS[nome]).normalize();
  const altura = atual?.novo?.userData.altura || 3;
  const dist = (modo === "ambos" ? 20 : 11) * Math.max(1, 1.5 / camera.aspect);
  controles.target.set(0, altura * 0.45, 0);
  camera.position.copy(controles.target).addScaledVector(dir, dist);
  controles.update();
  for (const b of document.querySelectorAll("[data-vista]")) b.classList.toggle("ativo", b.dataset.vista === nome);
}

async function abrirPredio(item) {
  statusEl.textContent = `Carregando ${item.nome}…`;
  for (const b of listaEl.querySelectorAll("button")) b.classList.toggle("ativo", b.dataset.id === item.id);
  notaEl.textContent = item.nota || "";
  try {
    const [original, novo] = await Promise.all([carregarObj(item.original), carregarObj(item.novo)]);
    atual = { item, original, novo: novo === original ? novo.clone(true) : novo };
    montarPalco();
    statusEl.textContent = item.nome;
  } catch (erro) {
    console.error(erro);
    statusEl.textContent = `Falhou ao carregar ${item.nome}`;
  }
}

for (const item of PREDIOS) {
  const li = document.createElement("li");
  const botao = document.createElement("button");
  botao.type = "button";
  botao.dataset.id = item.id;
  botao.textContent = item.nome;
  botao.addEventListener("click", () => abrirPredio(item));
  li.appendChild(botao);
  listaEl.appendChild(li);
}

for (const b of document.querySelectorAll("[data-modo]")) {
  b.addEventListener("click", () => {
    modo = b.dataset.modo;
    for (const o of document.querySelectorAll("[data-modo]")) o.classList.toggle("ativo", o === b);
    montarPalco();
  });
}
for (const b of document.querySelectorAll("[data-vista]")) {
  b.addEventListener("click", () => irParaVista(b.dataset.vista));
}
arameEl.addEventListener("change", aplicarArame);
sombraDuplaEl.addEventListener("change", aplicarArame);

const _proj = new THREE.Vector3();
function posicionarRotulo(el, x, y) {
  if (el.hidden) return;
  _proj.set(x, y, 0).project(camera);
  const r = canvas.getBoundingClientRect();
  el.style.transform = `translate(${(_proj.x * 0.5 + 0.5) * r.width}px, ${(-_proj.y * 0.5 + 0.5) * r.height}px) translate(-50%, -100%)`;
}

function redimensionar() {
  const r = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.floor(r.width));
  const h = Math.max(1, Math.floor(r.height));
  if (canvas.width !== w * devicePixelRatio || canvas.height !== h * devicePixelRatio) {
    renderer.setPixelRatio(devicePixelRatio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}

let antes = performance.now();
function quadro(agora) {
  const dt = (agora - antes) / 1000;
  antes = agora;
  redimensionar();
  if (girarEl.checked) palco.rotation.y += dt * 0.5;
  controles.update();
  if (atual) {
    const topo = (atual.novo.userData.altura || 3) + 0.4;
    posicionarRotulo(rotOriginal, modo === "ambos" ? atual.original.position.x : 0, topo);
    posicionarRotulo(rotNovo, modo === "ambos" ? atual.novo.position.x : 0, topo);
  }
  renderer.render(cena, camera);
  requestAnimationFrame(quadro);
}

const inicial = PREDIOS.find((p) => p.id === new URLSearchParams(location.search).get("predio")) || PREDIOS[0];
const vistaInicial = new URLSearchParams(location.search).get("vista");
abrirPredio(inicial).then(() => irParaVista(VISTAS[vistaInicial] ? vistaInicial : "tras"));
requestAnimationFrame(quadro);
