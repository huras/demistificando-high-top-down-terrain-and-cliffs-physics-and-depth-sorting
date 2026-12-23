/**
 * Billboards 3D para NPCs overworld / indoor dinâmicos.
 * Crop + flip column9 = paridade Pokemon AI (`bakeColumn9PersonSheet`).
 * Luz de poste/cidade: mesmo caminho do jogador (`amostrarLuzCidade` + `aplicarCorSprite`).
 */
import * as THREE from "three";
import { ALTURA_SPRITE_JOGADOR } from "../../config.js";
import { ALTURA_PRACA } from "../../mundo/regiao/amostraKanto.js";
import {
  moldePe,
  porBillboard,
  quadroGente,
  soltarCartao,
} from "../../render/3d/cartaoPe.js";
import {
  aplicarCorSprite,
  aplicarLuzBillboard,
  FOLGA_ATOR,
  FOLGA_CHAO,
} from "../../render/3d/ceu/luzBillboard.js";
import { fatorSombraMundo } from "../../render/3d/ceu/mapaNuvem.js";
import { amostrarLuzCidade } from "../../render/3d/luzes/mapaChao.js";
import { alfaFadeVis, FADE_VIS_LIMIAR } from "../../render/fadeVis.js";
import { criarSombraContato3d } from "../../render/3d/sombraContato3d.js";
import { FOLHA_PLATINUM } from "../catalogo/carregar.js";
import { ESCALA_FOLHA_4X4, folha4x4, ladoQuadro4x4, quadro4x4 } from "./folha4x4.js";
import {
  bobPxWalkLateral,
  facingToDirPeople,
  precisaEspelharDir,
  srcRowColumn9,
} from "./peopleAnim.js";

const ALPHA_TEST_CHEIO = 0.12;
const ALPHA_TEST_FADE = 0.02;

/** Mesma altura de amostra do jogador (`personagem3d`). */
const LUZ_Y_PEITO = ALTURA_SPRITE_JOGADOR * 0.56;
const _luzCidade = new THREE.Color();
const _corBase = new THREE.Color(1, 1, 1);

/** @type {THREE.Group|null} */
let raiz = null;
/** @type {HTMLImageElement|null} */
let folha = null;
let folhaPronta = false;
/** @type {Map<number, object>} */
const moldes = new Map();
/** @type {Map<string, object>} */
const inst = new Map();

function carregarFolha() {
  if (folha) return;
  folha = new Image();
  folha.decoding = "async";
  folha.onload = () => {
    folhaPronta = true;
  };
  folha.onerror = () => {
    console.warn("NPC: falha ao carregar folha Platinum");
  };
  folha.src = FOLHA_PLATINUM;
}

function moldeDaColuna(coluna) {
  if (!folhaPronta || !folha) return null;
  let m = moldes.get(coluna);
  if (m) return m;
  m = moldePe(quadroGente(folha, coluna));
  moldes.set(coluna, m);
  return m;
}

/** Atores de história usam folha 4x4 própria (`npc.folha4x4` = URL). */
function moldeDoNpc(npc) {
  if (!npc.folha4x4) return moldeDaColuna(npc.coluna | 0);
  const f = folha4x4(npc.folha4x4);
  if (!f.pronta) return null;
  let m = moldes.get(npc.folha4x4);
  if (m) return m;
  m = moldePe(quadro4x4(f.img, 0, 0), ESCALA_FOLHA_4X4);
  moldes.set(npc.folha4x4, m);
  return m;
}

/** Recorta frame column9 (dir people + frame walk 0..3). */
function pintarFrame(coluna, dir, frame, andando) {
  if (!folhaPronta || !folha) return null;
  const faixa = 17;
  const lado = 32;
  const quadros = 9;
  const col = coluna % faixa;
  const banda = Math.floor(coluna / faixa);
  const srcRow = srcRowColumn9(dir, frame, andando);
  const tela = document.createElement("canvas");
  tela.width = lado;
  tela.height = lado;
  const ctx = tela.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  if (precisaEspelharDir(dir)) {
    ctx.translate(lado, 0);
    ctx.scale(-1, 1);
  }
  // Hop lateral: pivô já é do idle; sobe 1px nos strides pra bater com frente/costas.
  const bobPx = bobPxWalkLateral(dir, frame, andando);
  ctx.drawImage(
    folha,
    col * lado,
    (banda * quadros + srcRow) * lado,
    lado,
    lado,
    0,
    -bobPx,
    lado,
    lado,
  );
  return tela;
}

export function ligarNpc3d(cena) {
  if (raiz) return raiz;
  carregarFolha();
  raiz = new THREE.Group();
  raiz.name = "npcs-overworld";
  cena.add(raiz);
  return raiz;
}

export function limparNpc3d() {
  if (!raiz) return;
  for (const [, v] of inst) {
    soltarCartao(v.cartao);
    v.sombra?.liberar?.();
    raiz.remove(v.grupo);
    v.tex?.dispose?.();
    v.mat?.dispose?.();
  }
  inst.clear();
}

/**
 * @param {object[]} npcs
 * @param {number} yawCam
 * @param {number} inclinacao
 */
export function sincronizarNpc3d(npcs, yawCam = 0, inclinacao = 0) {
  if (!raiz) return;
  const vivos = new Set();
  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];
    const alfa = alfaFadeVis(npc);
    if (alfa <= FADE_VIS_LIMIAR) continue;
    vivos.add(npc.id);
    let entry = inst.get(npc.id);
    if (!entry) {
      const molde = moldeDoNpc(npc);
      if (!molde) continue;
      const grupo = porBillboard(molde, npc.x, npc.y, { noCartoes: true });
      if (!grupo) continue;
      grupo.name = `npc:${npc.id}`;
      raiz.add(grupo);
      const cartao = grupo.userData.cartao;
      const lado = npc.folha4x4 ? ladoQuadro4x4(folha4x4(npc.folha4x4).img) : 32;
      const canvas = document.createElement("canvas");
      canvas.width = lado;
      canvas.height = lado;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: ALPHA_TEST_CHEIO,
        depthWrite: true,
        side: THREE.FrontSide,
        color: 0xffffff,
      });
      aplicarLuzBillboard(mat, FOLGA_CHAO + FOLGA_ATOR);
      cartao.material = mat;
      cartao.receiveShadow = true;
      // Mesma sombra de contato do jogador (oval no pé).
      const sombra = criarSombraContato3d();
      grupo.add(sombra.grupo);
      entry = {
        grupo,
        cartao,
        sombra,
        tex,
        mat,
        corBase: mat.color.clone(),
        canvas,
        ctx: canvas.getContext("2d"),
        frameKey: "",
      };
      inst.set(npc.id, entry);
    }
    if (!entry.sombra) {
      entry.sombra = criarSombraContato3d();
      entry.grupo.add(entry.sombra.grupo);
    }
    const elev = Number.isFinite(npc.elevacao)
      ? npc.elevacao
      : Number.isFinite(npc.z)
        ? npc.z
        : ALTURA_PRACA;
    const solo = Number.isFinite(npc.z) ? npc.z : elev;
    entry.grupo.position.set(npc.x, elev, npc.y);
    entry.cartao.rotation.x = inclinacao;
    entry.cartao.rotation.y = yawCam;
    entry.grupo.visible = true;
    entry.mat.opacity = alfa;
    entry.mat.alphaTest = alfa < 0.999 ? ALPHA_TEST_FADE : ALPHA_TEST_CHEIO;
    if (entry.sombra?.grupo) entry.sombra.grupo.visible = alfa > FADE_VIS_LIMIAR;
    entry.sombra.atualizar(
      { x: npc.x, y: npc.y, z: solo, noChao: true },
      elev,
    );

    // Mesma iluminação do jogador: céu + mapa de postes da cidade.
    const px = entry.grupo.position.x;
    const py = entry.grupo.position.y;
    const pz = entry.grupo.position.z;
    amostrarLuzCidade(px, py + LUZ_Y_PEITO, pz, _luzCidade);
    aplicarCorSprite(
      entry.mat,
      entry.corBase || _corBase,
      fatorSombraMundo(px, py, pz),
      _luzCidade,
    );

    if (npc.folha4x4) {
      const dir = facingToDirPeople(npc.facing, yawCam);
      const frame = npc.andando ? npc.frame | 0 : 0;
      const key = `${dir}|${frame}`;
      if (key !== entry.frameKey) {
        entry.frameKey = key;
        quadro4x4(folha4x4(npc.folha4x4).img, dir, frame, entry.canvas);
        entry.tex.needsUpdate = true;
      }
    } else if (entry.ctx && folhaPronta) {
      const dir = facingToDirPeople(npc.facing, yawCam);
      const andando = !!npc.andando;
      const frame = andando ? npc.frame | 0 : 0;
      const key = `${npc.coluna}|${dir}|${frame}|${andando ? 1 : 0}`;
      if (key !== entry.frameKey) {
        entry.frameKey = key;
        const tela = pintarFrame(npc.coluna | 0, dir, frame, andando);
        if (tela) {
          entry.ctx.clearRect(0, 0, 32, 32);
          entry.ctx.drawImage(tela, 0, 0);
          entry.tex.needsUpdate = true;
        }
      }
    }
  }
  for (const [id, entry] of inst) {
    if (vivos.has(id)) continue;
    soltarCartao(entry.cartao);
    entry.sombra?.liberar?.();
    raiz.remove(entry.grupo);
    entry.tex?.dispose?.();
    entry.mat?.dispose?.();
    inst.delete(id);
  }
}
