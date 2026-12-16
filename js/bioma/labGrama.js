/**
 * Lab interativo da porta de grama + negarGrama (mazes).
 * Usa o mesmo FBM / limiar / densidade / escolha de sprite do jogo.
 */
import {
  amostraPortaGrama,
  carregarDetalhe,
  forcaNegarGramaPreview,
  obterDetalhe,
  refrescarCachesDetalhe,
  spriteGramaPreview,
} from "../mundo/bioma/detalhe.js";
import { carregarKits, obterKit } from "../mundo/bioma/kits.js";

const COR_VAZIO = [14, 18, 16];
const COR_LIMIAR = [48, 140, 78];
const COR_DENS = [72, 190, 96];
const COR_NEGAR_BASE = [28, 20, 14];
const COR_NEGAR = [210, 140, 42];
const COR_MAZE = [86, 210, 120];
const COR_BURACO = [36, 28, 22];

const ZOOM_MIN = 0.35;
const ZOOM_MAX = 10;
const PASSO_PAN = 8;

const LEGENDAS = {
  campo: "Campo FBM assinado (−1…1). Cinza → verde = alto.",
  limiar: "Verde = n ≥ limiar (mancha bruta, sem densidade).",
  densidade: "Verde = passaGrama real (limiar + hash densidade).",
  negar: "Âmbar = zona negarGrama do sprite foco.",
  maze: "Verde = densidade ∩ ¬negar(foco). Buraco = dens + negado.",
  final: "Verde = spriteGramaPreview (jogo). Mostra se outros sprites tapam o buraco.",
};

const PRESETS = {
  atual: {
    limiar: 0.08,
    densidade: 0.5,
    semente: 19,
    escala: 0.0055,
    oitavas: 2,
    persistencia: 0.5,
    lacunaridade: 2,
    negar: { canal: 60, freq: 2.187, limiar: 0.1, oitavas: 2, persistencia: 0.5, lacunaridade: 2 },
  },
  maze: {
    limiar: 0.02,
    densidade: 0.92,
    semente: 19,
    escala: 0.038,
    oitavas: 3,
    persistencia: 0.55,
    lacunaridade: 2.1,
    negar: { canal: 60, freq: 0.028, limiar: 0.12, oitavas: 3, persistencia: 0.5, lacunaridade: 2.15 },
  },
  corredor: {
    limiar: -0.02,
    densidade: 0.95,
    semente: 19,
    escala: 0.055,
    oitavas: 4,
    persistencia: 0.5,
    lacunaridade: 2.2,
    negar: { canal: 71, freq: 0.042, limiar: 0.05, oitavas: 3, persistencia: 0.55, lacunaridade: 2.1 },
  },
  arvore: {
    limiar: 0.08,
    densidade: 0.7,
    semente: 19,
    escala: 0.0452,
    oitavas: 4,
    persistencia: 0.5,
    lacunaridade: 2.1,
    negar: { canal: 60, freq: 0.018, limiar: 0.18, oitavas: 2, persistencia: 0.5, lacunaridade: 2 },
  },
};

/** @type {HTMLCanvasElement} */
const canvas = document.getElementById("vista");
const statusEl = document.getElementById("status");
const biomaEl = document.getElementById("bioma");
const spriteEl = document.getElementById("sprite");
const modosEl = document.getElementById("modos");
const legendaEl = document.getElementById("legenda-modo");
const camposPorta = document.getElementById("campos-porta");
const camposNegar = document.getElementById("campos-negar");
const camposRuido = document.getElementById("campos-ruido");
const negarAtivoEl = document.getElementById("negar-ativo");
const negarTodosEl = document.getElementById("negar-todos");
const ruidoAtivoEl = document.getElementById("ruido-ativo");
const dicaEscalaEl = document.getElementById("dica-escala");
const statsEl = document.getElementById("stats");
const amostraEl = document.getElementById("amostra");

/** @type {"campo"|"limiar"|"densidade"|"negar"|"maze"|"final"} */
let modo = "maze";
/** @type {{ id: string, kit: string, nome?: string }[]} */
let biomas = [];
let biomaId = "light-grass";
let spriteId = "meadow";
let origemX = 0;
let origemY = 0;
let celulasPorPixel = 1.1;
let pedido = 0;
let panRaf = 0;
let arrastando = false;
let ultimoX = 0;
let ultimoY = 0;
const teclas = { w: false, a: false, s: false, d: false };

const CORES_SPRITE = new Map();

function status(msg) {
  statusEl.textContent = msg || "";
}

function focoEmCampo() {
  const tag = document.activeElement?.tagName;
  return tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
}

function misturar(a, b, t) {
  return [
    (a[0] + (b[0] - a[0]) * t) | 0,
    (a[1] + (b[1] - a[1]) * t) | 0,
    (a[2] + (b[2] - a[2]) * t) | 0,
  ];
}

function corSprite(id) {
  if (!id) return COR_DENS;
  if (CORES_SPRITE.has(id)) return CORES_SPRITE.get(id);
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const r = 40 + ((h >>> 0) % 140);
  const g = 90 + ((h >>> 8) % 130);
  const b = 40 + ((h >>> 16) % 90);
  const cor = [r, g, b];
  CORES_SPRITE.set(id, cor);
  return cor;
}

function biomaAtual() {
  return biomas.find((b) => b.id === biomaId) || { id: biomaId, kit: biomaId };
}

function spritesDoBioma() {
  const kit = obterKit(biomaAtual().kit || biomaId);
  return (kit?.grama || []).map((g) => g.id).filter(Boolean);
}

function garantirNegarSpec() {
  const detalhe = obterDetalhe();
  if (!detalhe) return null;
  const mapa = detalhe.negarGrama || (detalhe.negarGrama = {});
  const doBioma = mapa[biomaId] || (mapa[biomaId] = {});
  if (!doBioma[spriteId]) {
    doBioma[spriteId] = {
      canal: 60,
      freq: 0.028,
      limiar: 0.12,
      oitavas: 3,
      persistencia: 0.5,
      lacunaridade: 2.15,
    };
  }
  return doBioma[spriteId];
}

function garantirRuidoSpec() {
  const detalhe = obterDetalhe();
  if (!detalhe) return null;
  const mapa = detalhe.ruidoGrama || (detalhe.ruidoGrama = {});
  const doBioma = mapa[biomaId] || (mapa[biomaId] = {});
  if (!doBioma[spriteId]) {
    doBioma[spriteId] = {
      canal: 30,
      freq: 0.04,
      limiar: 0,
      oitavas: 2,
      persistencia: 0.5,
      lacunaridade: 2,
    };
  }
  return doBioma[spriteId];
}

function propagarNegarSePedido() {
  if (!negarTodosEl.checked || !negarAtivoEl.checked) return;
  const detalhe = obterDetalhe();
  const fonte = detalhe?.negarGrama?.[biomaId]?.[spriteId];
  if (!fonte) return;
  const mapa = detalhe.negarGrama[biomaId];
  const ids = spritesDoBioma();
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    // Não troca a referência do sprite foco — senão o slider escreve em objeto morto.
    if (id === spriteId) continue;
    const alvo = mapa[id] || (mapa[id] = {});
    alvo.canal = fonte.canal;
    alvo.freq = fonte.freq;
    alvo.limiar = fonte.limiar;
    alvo.oitavas = fonte.oitavas;
    alvo.persistencia = fonte.persistencia;
    alvo.lacunaridade = fonte.lacunaridade;
  }
}

function gravarNegar(campoNome, valor) {
  const spec = garantirNegarSpec();
  if (!spec) return;
  spec[campoNome] = valor;
  propagarNegarSePedido();
}

function gravarRuido(campoNome, valor) {
  const spec = garantirRuidoSpec();
  if (!spec) return;
  spec[campoNome] = valor;
}

/** Modos que ignoram negar — avisa / troca pro maze pra o slider “responder”. */
function garantirModoVeNegar() {
  if (modo === "negar" || modo === "maze" || modo === "final") return;
  modo = "maze";
  const botoes = modosEl.querySelectorAll("button[data-modo]");
  for (let i = 0; i < botoes.length; i++) {
    botoes[i].classList.toggle("ativo", botoes[i].getAttribute("data-modo") === modo);
  }
  legendaEl.textContent = LEGENDAS[modo] || "";
  status("Modo → Maze (Campo/Limiar/Densidade não usam negar).");
}

function pedirDesenho() {
  if (pedido) return;
  pedido = requestAnimationFrame(() => {
    pedido = 0;
    desenhar();
  });
}

function campoSlider(rotulo, valor, min, max, step, aoMudar) {
  const label = document.createElement("label");
  label.className = "campo campo--slider";
  const nome = document.createElement("span");
  nome.textContent = rotulo;
  nome.style.textAlign = "left";
  nome.style.color = "var(--suave)";
  const val = document.createElement("span");
  val.textContent = String(valor);
  const input = document.createElement("input");
  input.type = "range";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(valor);
  input.addEventListener("input", () => {
    const n = Number(input.value);
    val.textContent = String(n);
    aoMudar(n);
    refrescarCachesDetalhe();
    atualizarDica();
    pedirDesenho();
  });
  label.append(nome, val, input);
  return label;
}

function pintarCamposPorta() {
  const g = obterDetalhe()?.grama;
  camposPorta.replaceChildren();
  if (!g) return;
  camposPorta.append(
    campoSlider("escala", g.escala ?? 0.0055, 0.002, 0.12, 0.0005, (v) => { g.escala = v; }),
    campoSlider("limiar", g.limiar ?? 0, -0.4, 0.6, 0.01, (v) => { g.limiar = v; }),
    campoSlider("densidade", g.densidade ?? 0.5, 0, 1, 0.01, (v) => { g.densidade = v; }),
    campoSlider("oitavas", g.oitavas ?? 2, 1, 6, 1, (v) => { g.oitavas = v | 0; }),
    campoSlider("persistencia", g.persistencia ?? 0.5, 0.2, 0.9, 0.01, (v) => { g.persistencia = v; }),
    campoSlider("lacunaridade", g.lacunaridade ?? 2, 1.5, 3, 0.05, (v) => { g.lacunaridade = v; }),
    campoSlider("semente", g.semente ?? 19, 0, 99, 1, (v) => { g.semente = v | 0; }),
  );
}

function pintarCamposNegar() {
  camposNegar.replaceChildren();
  const ativo = !!obterDetalhe()?.negarGrama?.[biomaId]?.[spriteId];
  negarAtivoEl.checked = ativo;
  if (!ativo) return;
  const spec = garantirNegarSpec();
  const aoNegar = (campoNome, inteiro = false) => (v) => {
    garantirModoVeNegar();
    gravarNegar(campoNome, inteiro ? (v | 0) : v);
  };
  camposNegar.append(
    campoSlider("freq", spec.freq ?? 0.028, 0.004, 0.2, 0.001, aoNegar("freq")),
    campoSlider("limiar", spec.limiar ?? 0.12, -0.3, 0.8, 0.01, aoNegar("limiar")),
    campoSlider("canal", spec.canal ?? 60, 0, 120, 1, aoNegar("canal", true)),
    campoSlider("oitavas", spec.oitavas ?? 3, 1, 6, 1, aoNegar("oitavas", true)),
    campoSlider("persistencia", spec.persistencia ?? 0.5, 0.2, 0.9, 0.01, aoNegar("persistencia")),
    campoSlider("lacunaridade", spec.lacunaridade ?? 2, 1.5, 3, 0.05, aoNegar("lacunaridade")),
  );
}

function pintarCamposRuido() {
  camposRuido.replaceChildren();
  const ativo = !!obterDetalhe()?.ruidoGrama?.[biomaId]?.[spriteId];
  ruidoAtivoEl.checked = ativo;
  if (!ativo) return;
  const spec = garantirRuidoSpec();
  const aoRuido = (campoNome, inteiro = false) => (v) => {
    if (modo !== "final") {
      modo = "final";
      const botoes = modosEl.querySelectorAll("button[data-modo]");
      for (let i = 0; i < botoes.length; i++) {
        botoes[i].classList.toggle("ativo", botoes[i].getAttribute("data-modo") === modo);
      }
      legendaEl.textContent = LEGENDAS[modo] || "";
      status("Modo → Final (ruído de sprite só aparece na escolha).");
    }
    gravarRuido(campoNome, inteiro ? (v | 0) : v);
  };
  camposRuido.append(
    campoSlider("freq", spec.freq ?? 0.04, 0.004, 0.2, 0.001, aoRuido("freq")),
    campoSlider("limiar", spec.limiar ?? 0, -0.3, 0.8, 0.01, aoRuido("limiar")),
    campoSlider("canal", spec.canal ?? 30, 0, 120, 1, aoRuido("canal", true)),
    campoSlider("oitavas", spec.oitavas ?? 2, 1, 6, 1, aoRuido("oitavas", true)),
  );
}

function atualizarDica() {
  const escala = Number(obterDetalhe()?.grama?.escala) || 0.0055;
  const lambda = escala > 0 ? (1 / escala).toFixed(0) : "?";
  dicaEscalaEl.textContent = `Comprimento de onda ≈ ${lambda} células (1/escala). Árvore usa ~0.045 (~22 células).`;
}

function atualizarSprites() {
  const ids = spritesDoBioma();
  spriteEl.replaceChildren();
  for (let i = 0; i < ids.length; i++) {
    const opt = document.createElement("option");
    opt.value = ids[i];
    opt.textContent = ids[i];
    spriteEl.append(opt);
  }
  if (!ids.includes(spriteId)) spriteId = ids[0] || "";
  spriteEl.value = spriteId;
}

function aplicarPreset(nome) {
  const p = PRESETS[nome];
  const detalhe = obterDetalhe();
  if (!p || !detalhe?.grama) return;
  Object.assign(detalhe.grama, {
    limiar: p.limiar,
    densidade: p.densidade,
    semente: p.semente,
    escala: p.escala,
    oitavas: p.oitavas,
    persistencia: p.persistencia,
    lacunaridade: p.lacunaridade,
  });
  negarAtivoEl.checked = true;
  const mapa = detalhe.negarGrama || (detalhe.negarGrama = {});
  const doBioma = mapa[biomaId] || (mapa[biomaId] = {});
  doBioma[spriteId] = { ...p.negar };
  if (negarTodosEl.checked) {
    const ids = spritesDoBioma();
    for (let i = 0; i < ids.length; i++) doBioma[ids[i]] = { ...p.negar };
  }
  refrescarCachesDetalhe();
  pintarCamposPorta();
  pintarCamposNegar();
  atualizarDica();
  pedirDesenho();
  status(`Preset “${nome}” aplicado (ainda não salvo).`);
}

function redimensionarCanvas() {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(320, Math.floor(rect.width));
  const h = Math.max(240, Math.floor(rect.height));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

function desenhar() {
  refrescarCachesDetalhe();
  redimensionarCanvas();
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const data = img.data;
  const bioma = biomaAtual();
  const passo = celulasPorPixel;
  const halfW = w * 0.5;
  const halfH = h * 0.5;

  let nCampo = 0;
  let nLimiar = 0;
  let nDens = 0;
  let nNeg = 0;
  let nMaze = 0;
  let nFinal = 0;
  const total = w * h;

  for (let py = 0; py < h; py++) {
    const wy = Math.floor(origemY + (py - halfH) * passo);
    for (let px = 0; px < w; px++) {
      const wx = Math.floor(origemX + (px - halfW) * passo);
      const porta = amostraPortaGrama(wx, wy);
      const n = porta?.n ?? 0;
      const acima = !!porta?.acima;
      const passa = !!porta?.passa;
      const fNeg = forcaNegarGramaPreview(biomaId, spriteId, wx, wy);
      const negado = fNeg > 0;
      if (acima) nLimiar += 1;
      if (passa) nDens += 1;
      if (negado) nNeg += 1;
      if (passa && !negado) nMaze += 1;
      nCampo += n;

      let cor = COR_VAZIO;
      if (modo === "campo") {
        const t = Math.max(0, Math.min(1, (n + 1) * 0.5));
        cor = misturar(COR_VAZIO, COR_LIMIAR, t);
      } else if (modo === "limiar") {
        if (acima) {
          const faixa = Math.max(0.25, 0.7 - (porta?.limiar ?? 0));
          const t = Math.min(1, Math.max(0.25, (n - (porta?.limiar ?? 0)) / faixa));
          cor = misturar(COR_VAZIO, COR_LIMIAR, t);
        }
      } else if (modo === "densidade") {
        if (passa) cor = COR_DENS;
        else if (acima) cor = misturar(COR_VAZIO, COR_LIMIAR, 0.25);
      } else if (modo === "negar") {
        if (fNeg < 0) cor = COR_VAZIO;
        else if (fNeg > 0) cor = misturar(COR_NEGAR_BASE, COR_NEGAR, fNeg);
        else if (passa) cor = misturar(COR_VAZIO, COR_DENS, 0.2);
      } else if (modo === "maze") {
        if (passa && !negado) cor = COR_MAZE;
        else if (passa && negado) cor = COR_BURACO;
        else if (acima) cor = misturar(COR_VAZIO, COR_LIMIAR, 0.18);
      } else if (modo === "final") {
        const spr = spriteGramaPreview(bioma, wx, wy);
        if (spr) {
          nFinal += 1;
          cor = corSprite(spr);
        } else if (passa) {
          cor = COR_BURACO;
        }
      }

      const o = (py * w + px) * 4;
      data[o] = cor[0];
      data[o + 1] = cor[1];
      data[o + 2] = cor[2];
      data[o + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const pct = (n) => ((100 * n) / total).toFixed(1);
  statsEl.textContent =
    `n̄=${(nCampo / total).toFixed(3)} · limiar ${pct(nLimiar)}% · dens ${pct(nDens)}% · ` +
    `negar ${pct(nNeg)}% · maze ${pct(nMaze)}%` +
    (modo === "final" ? ` · final ${pct(nFinal)}%` : "") +
    ` · zoom ${celulasPorPixel.toFixed(2)} cél/px`;
}

function amostraEm(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = (clientX - rect.left) * (canvas.width / rect.width);
  const sy = (clientY - rect.top) * (canvas.height / rect.height);
  const wx = Math.floor(origemX + (sx - canvas.width * 0.5) * celulasPorPixel);
  const wy = Math.floor(origemY + (sy - canvas.height * 0.5) * celulasPorPixel);
  const porta = amostraPortaGrama(wx, wy);
  const fNeg = forcaNegarGramaPreview(biomaId, spriteId, wx, wy);
  const spr = spriteGramaPreview(biomaAtual(), wx, wy);
  amostraEl.textContent =
    `(${wx}, ${wy})  n=${porta ? porta.n.toFixed(3) : "—"}  ` +
    `limiar=${porta?.acima ? "sim" : "não"}  dens=${porta?.passa ? "sim" : "não"}  ` +
    `negar=${fNeg < 0 ? "—" : fNeg.toFixed(2)}  sprite=${spr || "∅"}`;
}

function tickPan() {
  panRaf = 0;
  if (focoEmCampo()) {
    if (teclas.w || teclas.a || teclas.s || teclas.d) {
      panRaf = requestAnimationFrame(tickPan);
    }
    return;
  }
  let dx = 0;
  let dy = 0;
  if (teclas.w) dy -= 1;
  if (teclas.s) dy += 1;
  if (teclas.a) dx -= 1;
  if (teclas.d) dx += 1;
  if (dx || dy) {
    const passo = PASSO_PAN * celulasPorPixel;
    origemX += dx * passo;
    origemY += dy * passo;
    pedirDesenho();
    panRaf = requestAnimationFrame(tickPan);
  }
}

function garantirPanLoop() {
  if (!panRaf && (teclas.w || teclas.a || teclas.s || teclas.d)) {
    panRaf = requestAnimationFrame(tickPan);
  }
}

function jsonRelevante() {
  const detalhe = obterDetalhe();
  return {
    grama: detalhe?.grama || null,
    ruidoGrama: { [biomaId]: detalhe?.ruidoGrama?.[biomaId] || {} },
    negarGrama: { [biomaId]: detalhe?.negarGrama?.[biomaId] || {} },
  };
}

async function boot() {
  status("Carregando…");
  await carregarKits();
  await carregarDetalhe();

  const mundo = await fetch("biomas/mundo.json", { cache: "no-store" }).then((r) => r.json());
  biomas = (mundo.biomas || [])
    .filter((b) => b.camada !== "mar")
    .map((b) => ({ id: b.id, kit: b.kit || b.id, nome: b.nome || b.id }));

  if (!biomas.some((b) => b.id === biomaId) && biomas[0]) biomaId = biomas[0].id;

  biomaEl.replaceChildren();
  for (let i = 0; i < biomas.length; i++) {
    const opt = document.createElement("option");
    opt.value = biomas[i].id;
    opt.textContent = biomas[i].nome || biomas[i].id;
    biomaEl.append(opt);
  }
  biomaEl.value = biomaId;

  atualizarSprites();
  pintarCamposPorta();
  pintarCamposNegar();
  pintarCamposRuido();
  atualizarDica();
  legendaEl.textContent = LEGENDAS[modo];
  status("Pronto. Experimenta o preset “Maze candidato” + negar em todos.");
  pedirDesenho();
}

biomaEl.addEventListener("change", () => {
  biomaId = biomaEl.value;
  atualizarSprites();
  pintarCamposNegar();
  pintarCamposRuido();
  pedirDesenho();
});

spriteEl.addEventListener("change", () => {
  spriteId = spriteEl.value;
  pintarCamposNegar();
  pintarCamposRuido();
  pedirDesenho();
});

modosEl.addEventListener("click", (ev) => {
  const btn = ev.target?.closest?.("button[data-modo]");
  if (!btn) return;
  modo = btn.getAttribute("data-modo");
  const botoes = modosEl.querySelectorAll("button[data-modo]");
  for (let i = 0; i < botoes.length; i++) {
    botoes[i].classList.toggle("ativo", botoes[i].getAttribute("data-modo") === modo);
  }
  legendaEl.textContent = LEGENDAS[modo] || "";
  pedirDesenho();
});

document.querySelector(".presets")?.addEventListener("click", (ev) => {
  const btn = ev.target?.closest?.("button[data-preset]");
  if (!btn) return;
  aplicarPreset(btn.getAttribute("data-preset"));
});

negarAtivoEl.addEventListener("change", () => {
  const detalhe = obterDetalhe();
  if (!detalhe) return;
  if (negarAtivoEl.checked) {
    garantirNegarSpec();
    propagarNegarSePedido();
  } else if (detalhe.negarGrama?.[biomaId]) {
    if (negarTodosEl.checked) {
      const ids = spritesDoBioma();
      for (let i = 0; i < ids.length; i++) delete detalhe.negarGrama[biomaId][ids[i]];
    } else {
      delete detalhe.negarGrama[biomaId][spriteId];
    }
  }
  refrescarCachesDetalhe();
  pintarCamposNegar();
  pedirDesenho();
});

negarTodosEl.addEventListener("change", () => {
  if (negarTodosEl.checked && negarAtivoEl.checked) {
    propagarNegarSePedido();
    refrescarCachesDetalhe();
    pedirDesenho();
    status("Negar copiado para todos os sprites deste bioma.");
  }
});

ruidoAtivoEl.addEventListener("change", () => {
  const detalhe = obterDetalhe();
  if (!detalhe) return;
  if (ruidoAtivoEl.checked) garantirRuidoSpec();
  else if (detalhe.ruidoGrama?.[biomaId]) delete detalhe.ruidoGrama[biomaId][spriteId];
  refrescarCachesDetalhe();
  pintarCamposRuido();
  pedirDesenho();
});

document.getElementById("copiar-json").addEventListener("click", async () => {
  const texto = JSON.stringify(jsonRelevante(), null, 2);
  try {
    await navigator.clipboard.writeText(texto);
    status("JSON copiado (grama + ruido/negar do bioma).");
  } catch {
    status("Não deu pra copiar — abre o console.");
    console.log(texto);
  }
});

document.getElementById("salvar").addEventListener("click", async () => {
  status("Salvando…");
  propagarNegarSePedido();
  try {
    const res = await fetch("/api/detalhe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(obterDetalhe()),
    });
    const corpo = await res.json();
    if (!res.ok || !corpo.ok) throw new Error(corpo.erro || "falha ao salvar");
    status("Salvo em biomas/detalhe.json. Recarrega o jogo.");
  } catch (erro) {
    status(String(erro.message || erro));
  }
});

canvas.addEventListener("pointerdown", (ev) => {
  if (ev.button !== 0) return;
  arrastando = true;
  ultimoX = ev.clientX;
  ultimoY = ev.clientY;
  canvas.classList.add("arrastando");
  canvas.setPointerCapture(ev.pointerId);
});

canvas.addEventListener("pointermove", (ev) => {
  amostraEm(ev.clientX, ev.clientY);
  if (!arrastando) return;
  const dx = ev.clientX - ultimoX;
  const dy = ev.clientY - ultimoY;
  ultimoX = ev.clientX;
  ultimoY = ev.clientY;
  origemX -= dx * celulasPorPixel;
  origemY -= dy * celulasPorPixel;
  pedirDesenho();
});

const soltar = (ev) => {
  if (!arrastando) return;
  arrastando = false;
  canvas.classList.remove("arrastando");
  try {
    canvas.releasePointerCapture(ev.pointerId);
  } catch {
    /* ignore */
  }
};
canvas.addEventListener("pointerup", soltar);
canvas.addEventListener("pointercancel", soltar);

canvas.addEventListener(
  "wheel",
  (ev) => {
    ev.preventDefault();
    const fator = ev.deltaY > 0 ? 1.12 : 1 / 1.12;
    celulasPorPixel = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, celulasPorPixel * fator));
    pedirDesenho();
  },
  { passive: false },
);

window.addEventListener("keydown", (ev) => {
  if (focoEmCampo()) return;
  const k = ev.key.toLowerCase();
  if (k !== "w" && k !== "a" && k !== "s" && k !== "d") return;
  if (teclas[k]) return;
  teclas[k] = true;
  garantirPanLoop();
});

window.addEventListener("keyup", (ev) => {
  const k = ev.key.toLowerCase();
  if (k === "w" || k === "a" || k === "s" || k === "d") teclas[k] = false;
});

window.addEventListener("resize", () => pedirDesenho());

boot().catch((erro) => {
  console.error(erro);
  status(String(erro.message || erro));
});
