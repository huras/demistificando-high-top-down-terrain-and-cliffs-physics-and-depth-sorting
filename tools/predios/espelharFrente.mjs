/**
 * Casas simétricas (frente/fundo) que só têm os detalhes da fachada da frente:
 * copia pro fundo tudo que sai pra fora do plano da parede da frente
 * (janelas, pilares, beiral, empena, testeira do telhado), espelhado no eixo
 * do cume. Pula sombra baked, porta/caixa de correio e faces que já existem.
 *
 * Uso: node tools/predios/espelharFrente.mjs [id...]
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copiarMateriais, espelharZ, face, gravarObj, grupoDe, lerObj } from "./obj.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const CASAS = [
  {
    id: "pallet-casa-1",
    pasta: "assets/models/hgss/Pallet Town Houses/Pallet Town House 1",
    arquivo: "Pallet Town House",
    frenteZ: 22,
    espelhoZ: -2,
    ignorar: [],
  },
  {
    id: "pallet-casa-2",
    pasta: "assets/models/hgss/Pallet Town Houses/Pallet Town House 2",
    arquivo: "Pallet Town House 2",
    frenteZ: 22,
    espelhoZ: -2,
    ignorar: ["mt_rdh02", "h_in"],
    // Parede de trás do térreo e o fechamento até o telhado (iguais aos da casa 1).
    extras: [
      {
        mat: "mt_rdh01",
        pontos: [[-38, 36, -26], [38, 36, -26], [38, 2, -26], [-38, 2, -26]],
        uvs: [[0.46, -0.29], [0.46, -0.29], [0.99, -0.29], [0.99, -0.29]],
      },
      {
        mat: "h_mado_lm1",
        pontos: [[38, 36, -26], [-38, 36, -26], [-38, 60, -22.85], [38, 60, -22.85]],
        uvs: [[0.46, -0.29], [0.46, -0.29], [0, 0], [0, 0]],
      },
      {
        mat: "h_mado_lm1",
        pontos: [[-38, 83.71, -2], [38, 83.71, -2], [38, 60, -22.85], [-38, 60, -22.85]],
        uvs: [[0, 0], [0, 0], [0, 0], [0, 0]],
      },
    ],
  },
];

const EPS = 0.01;
const ALTURA_KAGE = 1 + EPS;

const chave = (f) =>
  f
    .map((q) => q.p.map((n) => n.toFixed(2)).join(","))
    .sort()
    .join("|");

function fechar(casa) {
  const origem = path.join(raiz, casa.pasta);
  const modelo = lerObj(path.join(origem, `${casa.arquivo}.obj`));
  const existentes = new Set();
  for (const g of modelo.grupos) for (const f of g.faces) existentes.add(chave(f));

  const novas = [];
  for (const g of [...modelo.grupos]) {
    if (g.mat.includes("kage") || casa.ignorar.includes(g.mat)) continue;
    const saltadas = g.faces.filter((f) => {
      const zs = f.map((q) => q.p[2]);
      if (Math.min(...zs) < casa.frenteZ - EPS || Math.max(...zs) <= casa.frenteZ + EPS) return false;
      return !f.every((q) => q.p[1] <= ALTURA_KAGE);
    });
    const espelhadas = espelharZ(saltadas, casa.espelhoZ).filter((f) => !existentes.has(chave(f)));
    if (!espelhadas.length) continue;
    grupoDe(modelo, `fundo_${g.nome}`, g.mat).faces.push(...espelhadas);
    novas.push(...espelhadas);
  }

  for (const extra of casa.extras || []) {
    const f = face(extra.pontos, extra.uvs, [0, 0, -1]);
    if (existentes.has(chave(f))) continue;
    grupoDe(modelo, `fundo_${extra.mat}`, extra.mat).faces.push(f);
    novas.push(f);
  }

  const destino = path.join(raiz, "assets/models/predios", casa.id);
  const usados = new Set(modelo.grupos.filter((g) => g.faces.length).map((g) => g.mat));
  modelo.mtllib = "modelo.mtl";
  gravarObj(modelo, path.join(destino, "modelo.obj"), `${casa.arquivo} (HGSS) com o fundo espelhado da frente — gerado por tools/predios/espelharFrente.mjs`);
  copiarMateriais(origem, `${casa.arquivo}.mtl`, destino, "modelo.mtl", usados);
  console.log(`${casa.id}: ${novas.length} faces novas`);
}

const pedidos = process.argv.slice(2);
for (const casa of CASAS) if (!pedidos.length || pedidos.includes(casa.id)) fechar(casa);
