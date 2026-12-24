/**
 * Fecha o fundo (-Z) de prédios importados que só têm frente, laterais e
 * telhado: espelha pro fundo tudo que olha pra frente (paredes, janelas,
 * portas, beirais, testeiras).
 *
 * Dois planos de espelho, medidos na malha:
 * - parede: meio entre a fachada (plano +Z de maior área) e o fim das laterais;
 * - telhado: meio da extensão Z do telhado (beiral da frente ≠ do fundo).
 * Faces originais ficam na mesma ordem (partes.json marca porta por índice);
 * o fundo entra em grupos novos no fim.
 *
 * Uso: node tools/predios/fecharFundo.mjs [id...]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copiarMateriais, espelharZ, gravarObj, grupoDe, lerObj } from "./obj.mjs";
import { PREDIOS_FUNDO } from "./listaFundo.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

function normal(f) {
  const [a, b, c] = f.map((q) => q.p);
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  const t = Math.hypot(n[0], n[1], n[2]);
  return { n: t ? n.map((x) => x / t) : [0, 0, 0], area: t * 0.5 };
}

function areaPoligono(f) {
  let total = 0;
  for (let i = 1; i + 1 < f.length; i++) total += normal([f[0], f[i], f[i + 1]]).area;
  return total;
}

const chave = (f) =>
  f
    .map((q) => q.p.map((n) => n.toFixed(2)).join(","))
    .sort()
    .join("|");

const arred = (x, passo = 0.25) => Math.round(x / passo) * passo;

/** Valor com mais área acumulada. */
function moda(pares) {
  const soma = new Map();
  for (const [valor, peso] of pares) soma.set(valor, (soma.get(valor) || 0) + peso);
  let melhor = null;
  let maior = -1;
  for (const [valor, peso] of soma) {
    if (peso > maior) {
      maior = peso;
      melhor = valor;
    }
  }
  return melhor;
}

/** Caixa escura atrás da porta (o "dentro" visto pelo vão). */
function ehInterior(mat) {
  return mat.toLowerCase().startsWith("h_in");
}

function ehSombra(mat) {
  const m = mat.toLowerCase();
  return m.includes("kage") || m.startsWith("door_only");
}

export function medir(modelo, cfg = {}) {
  const faces = [];
  for (const g of modelo.grupos) {
    if (ehSombra(g.mat)) continue;
    for (const f of g.faces) faces.push({ g, f, ...normal(f), areaTotal: areaPoligono(f) });
  }
  let minY = Infinity;
  let maxY = -Infinity;
  for (const { f } of faces) for (const q of f) {
    minY = Math.min(minY, q.p[1]);
    maxY = Math.max(maxY, q.p[1]);
  }
  const altura = maxY - minY;

  const fachada = faces.filter(({ n, g }) => n[2] > 0.95 && !ehInterior(g.mat));
  const zFrente = cfg.zFrente ?? moda(fachada.map(({ f, areaTotal }) => [arred(f[0].p[2]), areaTotal]));

  const laterais = faces.filter(({ n, f }) => Math.abs(n[0]) > 0.9 && Math.min(...f.map((q) => q.p[1])) < minY + altura * 0.6);
  const zFundo = cfg.zFundo ?? moda(laterais.map(({ f, areaTotal }) => [arred(Math.min(...f.map((q) => q.p[2]))), areaTotal]));

  const telhado = faces.filter(({ n, f }) => n[1] > 0.5 && Math.max(...f.map((q) => q.p[1])) > minY + altura * 0.4);
  let rMin = Infinity;
  let rMax = -Infinity;
  let beiral = Infinity;
  for (const { f } of telhado) for (const q of f) {
    rMin = Math.min(rMin, q.p[2]);
    rMax = Math.max(rMax, q.p[2]);
    beiral = Math.min(beiral, q.p[1]);
  }
  const planoParede = (zFrente + zFundo) / 2;
  const planoTelhado = cfg.planoTelhado ?? (Number.isFinite(rMin) ? (rMin + rMax) / 2 : planoParede);

  // Blocos em profundidades diferentes (casa em L, anexo recuado): cada coluna
  // em X usa a própria fachada e o próprio telhado.
  const faixaX = (f) => [Math.min(...f.map((q) => q.p[0])), Math.max(...f.map((q) => q.p[0]))];
  const paredes = fachada
    .filter(({ f }) => {
      const ys = f.map((q) => q.p[1]);
      return Math.max(...ys) - Math.min(...ys) >= altura * 0.2;
    })
    .map(({ f, areaTotal }) => ({ x: faixaX(f), z: arred(f[0].p[2]), area: areaTotal }));
  const telhas = telhado.map(({ f }) => ({ x: faixaX(f), z: f.map((q) => q.p[2]) }));
  const local = (x) => {
    if (cfg.semLocal) return { frente: zFrente, parede: planoParede, telhado: planoTelhado };
    const cobrem = paredes.filter((p) => p.x[0] - 0.01 <= x && x <= p.x[1] + 0.01);
    const frente = cobrem.length ? moda(cobrem.map((p) => [p.z, p.area])) : zFrente;
    let a = Infinity;
    let b = -Infinity;
    for (const t of telhas) {
      if (t.x[0] - 0.01 > x || x > t.x[1] + 0.01) continue;
      a = Math.min(a, ...t.z);
      b = Math.max(b, ...t.z);
    }
    return {
      frente,
      parede: (frente + zFundo) / 2,
      telhado: cfg.planoTelhado ?? (Number.isFinite(a) ? (a + b) / 2 : planoTelhado),
    };
  };
  return { faces, minY, altura, zFrente, zFundo, planoParede, planoTelhado, beiral, rMin, rMax, local };
}

function fechar(cfg) {
  const origem = path.join(raiz, cfg.pasta);
  const modelo = lerObj(path.join(origem, cfg.obj));
  const total = modelo.grupos.reduce((s, g) => s + g.faces.length, 0);
  const m = medir(modelo, cfg);
  const existentes = new Set();
  for (const g of modelo.grupos) for (const f of g.faces) existentes.add(chave(f));

  const ignorar = new Set(cfg.ignorarMat || []);
  const ignorarIdx = new Set(cfg.ignorarIdx || []);
  let indice = -1;
  const indiceDe = new Map();
  for (const g of modelo.grupos) for (const f of g.faces) indiceDe.set(f, ++indice);

  // O interior vai inteiro, no plano da coluna da porta: a porta do fundo
  // também precisa de "dentro", senão o vão mostra o outro lado da casa.
  const interior = m.faces.filter(({ g }) => ehInterior(g.mat));
  let planoInterior = null;
  if (interior.length) {
    const xs = interior.flatMap(({ f }) => f.map((q) => q.p[0]));
    planoInterior = m.local((Math.min(...xs) + Math.max(...xs)) / 2).parede;
  }

  // Faces por plano: se a cópia cai onde já existe face no mesmo plano (meia
  // água do telhado partida no meio, fundo parcialmente modelado), não duplica.
  const planoDe = (f) => {
    const { n } = normal(f);
    const d = n[0] * f[0].p[0] + n[1] * f[0].p[1] + n[2] * f[0].p[2];
    return `${n.map((x) => x.toFixed(2)).join(",")}|${arred(d, 0.5)}`;
  };
  const faixa = (f, i) => [Math.min(...f.map((q) => q.p[i])), Math.max(...f.map((q) => q.p[i]))];
  const porPlano = new Map();
  for (const { f } of m.faces) {
    const k = planoDe(f);
    if (!porPlano.has(k)) porPlano.set(k, []);
    porPlano.get(k).push({ x: faixa(f, 0), y: faixa(f, 1), z: faixa(f, 2) });
  }
  const sobrepoe = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
  const jaCoberta = (f) => {
    const x = faixa(f, 0);
    const y = faixa(f, 1);
    const z = faixa(f, 2);
    for (const o of porPlano.get(planoDe(f)) || []) {
      const eixos = [
        [x, o.x],
        [y, o.y],
        [z, o.z],
      ];
      // Em cada eixo: sobrepõe de verdade, ou a face é chata nele.
      if (eixos.every(([a, b]) => sobrepoe(a, b) > Math.max(0.05, (a[1] - a[0]) * 0.5) || a[1] - a[0] < 0.05)) return true;
    }
    return false;
  };

  const limiteFundo =
    Math.min(m.zFundo, Number.isFinite(m.rMin) ? m.rMin : m.zFundo) - Math.abs(m.zFrente - m.zFundo) * 0.1;
  let novas = 0;
  let noTelhado = 0;
  const acrescentar = (g, f, plano) => {
    const [espelhada] = espelharZ([f], plano);
    if (existentes.has(chave(espelhada)) || jaCoberta(espelhada)) return false;
    existentes.add(chave(espelhada));
    grupoDe(modelo, `fundo_${g.mat}`, g.mat).faces.push(espelhada);
    novas++;
    return true;
  };
  for (const { g, f } of interior) acrescentar(g, f, planoInterior);

  for (const { g, f, n } of m.faces) {
    if (n[2] < -0.25 || ehInterior(g.mat)) continue;
    if (ignorar.has(g.mat) || ignorarIdx.has(indiceDe.get(f))) continue;
    const ys = f.map((q) => q.p[1]);
    const zs = f.map((q) => q.p[2]);
    const xs = f.map((q) => q.p[0]);
    if (Math.max(...ys) <= m.minY + 0.01) continue;
    const col = m.local((Math.min(...xs) + Math.max(...xs)) / 2);
    const deFrente = n[2] > 0.25 && Math.abs(n[1]) < 0.6;
    const doTelhado =
      Math.min(...ys) >= m.beiral - 0.5 && (!deFrente || Math.min(...zs) > col.frente + 0.5) && !cfg.semPlanoTelhado;
    let plano = doTelhado ? col.telhado : col.parede;
    // Espelhar pela parede jogaria pra trás do prédio (fachada da coluna é
    // um alpendre recuado): o telhado é a referência.
    if (!cfg.semPlanoTelhado) {
      if (2 * plano - Math.max(...zs) < limiteFundo) plano = col.telhado;
      if (2 * plano - Math.max(...zs) < limiteFundo) continue;
    }
    if (deFrente) {
      // Só a frente: o que fica atrás da fachada (portas recuadas, vãos) só
      // entra se estiver na metade da frente da casa.
      if (Math.max(...zs) <= plano + 0.01) continue;
    } else {
      // Lateral de alpendre, água de oitão da frente, tampo de floreira: só se
      // estiver inteira na metade da frente. Água do telhado principal já tem par.
      if (Math.abs(n[1]) >= 0.6 && n[2] > Math.abs(n[0]) + 0.1) continue;
      if (Math.min(...zs) < plano - 0.01) continue;
    }
    if (acrescentar(g, f, plano) && doTelhado) noTelhado++;
  }

  // Vão no fundo onde a frente tem um corpo avançado (alpendre): um trecho
  // vizinho da fachada esticado pra faixa [x0, x1].
  const porIndice = [];
  for (const g of modelo.grupos) for (const f of g.faces) if (indiceDe.has(f)) porIndice[indiceDe.get(f)] = { g, f };
  for (const { idx, x: [x0, x1] } of cfg.remendos || []) {
    const { g, f } = porIndice[idx];
    const [a, b] = faixa(f, 0);
    const [espelhada] = espelharZ([f], m.planoParede);
    for (const q of espelhada) q.p[0] = x0 + ((q.p[0] - a) * (x1 - x0)) / (b - a);
    grupoDe(modelo, `fundo_${g.mat}`, g.mat).faces.push(espelhada);
    novas++;
  }

  const destino = path.join(raiz, "assets/models/predios", cfg.id);
  const usados = new Set(modelo.grupos.filter((g) => g.faces.length).map((g) => g.mat));
  modelo.mtllib = "modelo.mtl";
  gravarObj(modelo, path.join(destino, "modelo.obj"), `${cfg.obj} (HGSS) com o fundo espelhado — gerado por tools/predios/fecharFundo.mjs`);
  copiarMateriais(origem, cfg.obj.replace(/\.obj$/i, ".mtl"), destino, "modelo.mtl", usados);
  const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : "-");
  console.log(
    `${cfg.id.padEnd(22)} ${total} -> ${total + novas} (telhado ${noTelhado})  frente ${f2(m.zFrente)} fundo ${f2(m.zFundo)} parede ${f2(m.planoParede)} telhado ${f2(m.rMin)}..${f2(m.rMax)} -> ${f2(m.planoTelhado)}`,
  );
}

const direto = path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url);
const pedidos = process.argv.slice(2);
for (const cfg of direto ? PREDIOS_FUNDO : []) {
  if (pedidos.length && !pedidos.includes(cfg.id)) continue;
  if (!fs.existsSync(path.join(raiz, cfg.pasta, cfg.obj))) {
    console.log(`${cfg.id}: sem arquivo`);
    continue;
  }
  fechar(cfg);
}
