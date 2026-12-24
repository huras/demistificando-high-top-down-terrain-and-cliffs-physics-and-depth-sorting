/**
 * Fecha o Centro Pokémon: o modelo não tem a parede de trás. Acrescenta o
 * fundo em quatro módulos de 18 (térreo com os painéis da fachada, andar de
 * cima com a faixa das laterais). O miolo (saguão) fica 2 pra trás, como já
 * indicam as paredes x = ±18 que vão até z = -30.
 *
 * Uso: node tools/predios/fecharCentro.mjs
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copiarMateriais, gravarObj, grupoDe, lerObj, retangulo } from "./obj.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ORIGEM = path.join(raiz, "assets/models/cidade/centro");
const DESTINO = path.join(raiz, "assets/models/predios/centro");

const TRAS = [0, 0, -1];
const CHAO = 2;
const ANDAR = 32;
const TOPO = 46;
const UV_TERREO = [-0.34, -1.98, -0.02, -1.39];
const UV_ANDAR = [-0.38, -1.78, -0.15, -1.39];

const MODULOS = [
  { x0: 36, x1: 18, z: -28 },
  { x0: 18, x1: 0, z: -30 },
  { x0: 0, x1: -18, z: -30 },
  { x0: -18, x1: -36, z: -28 },
];

const modelo = lerObj(path.join(ORIGEM, "modelo.obj"));
const fundo = grupoDe(modelo, "fundo_parede", "gs_pc_a");
for (const { x0, x1, z } of MODULOS) {
  fundo.faces.push(
    retangulo([[x0, CHAO, z], [x1, CHAO, z], [x1, ANDAR, z], [x0, ANDAR, z]], UV_TERREO, TRAS),
    retangulo([[x0, ANDAR, z], [x1, ANDAR, z], [x1, TOPO, z], [x0, TOPO, z]], UV_ANDAR, TRAS),
  );
}

const usados = new Set(modelo.grupos.filter((g) => g.faces.length).map((g) => g.mat));
modelo.mtllib = "modelo.mtl";
gravarObj(modelo, path.join(DESTINO, "modelo.obj"), "Centro Pokémon (HGSS) com a parede de trás — gerado por tools/predios/fecharCentro.mjs");
copiarMateriais(ORIGEM, "modelo.mtl", DESTINO, "modelo.mtl", usados);
console.log(`ok: ${fundo.faces.length} faces novas, materiais: ${[...usados].join(", ")}`);
