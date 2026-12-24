/**
 * Museu de Pewter: o salão principal (x -100..104, z -96..-32) não tem a
 * parede de trás. Rotunda e anexo ficam na frente e já são fechados.
 * Faces originais ficam na mesma ordem (partes.json marca porta por índice);
 * o fundo entra em grupos novos no fim do arquivo.
 *
 * Uso: node tools/predios/fecharMuseu.mjs
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copiarMateriais, espelharZ, face, gravarObj, grupoDe, lerObj } from "./obj.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const TRAS = [0, 0, -1];

const origem = path.join(raiz, "assets/models/cidade/museu");
const modelo = lerObj(path.join(origem, "modelo.obj"));
const lista = [];
for (const g of modelo.grupos) for (const f of g.faces) lista.push({ g, f });
const total = lista.length;

// Fachada em z = -32, laterais até z = -96.
const Z_FUNDO = -96;
const PLANO = (-32 + Z_FUNDO) / 2;

// Trechos da fachada (a rotunda ocupa x -56..-8 na frente).
for (const i of [198, 199, 200, 201, 210, 211, 216, 217]) {
  const { g, f } = lista[i];
  grupoDe(modelo, `fundo_${g.mat}`, g.mat).faces.push(...espelharZ([f], PLANO));
}
// Atrás da rotunda: o trecho x -8..36 esticado pra x -56..-8.
for (const i of [210, 216]) {
  const { g, f } = lista[i];
  const x = (v) => -56 + ((v + 8) * 48) / 44;
  const nova = face(f.map((q) => [x(q.p[0]), q.p[1], Z_FUNDO]), f.map((q) => q.uv), TRAS);
  grupoDe(modelo, `fundo_${g.mat}`, g.mat).faces.push(nova);
}

const destino = path.join(raiz, "assets/models/predios/museu");
const usados = new Set(modelo.grupos.filter((g) => g.faces.length).map((g) => g.mat));
modelo.mtllib = "modelo.mtl";
gravarObj(modelo, path.join(destino, "modelo.obj"), "Museu (HGSS) com a parede de trás — gerado por tools/predios/fecharMuseu.mjs");
copiarMateriais(origem, "modelo.mtl", destino, "modelo.mtl", usados);
const depois = modelo.grupos.reduce((s, g) => s + g.faces.length, 0);
console.log(`museu: ${total} -> ${depois} faces`);
