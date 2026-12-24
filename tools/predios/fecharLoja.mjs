/**
 * Fecha o Poké Mart: o corpo não tem fundo. A frente fica em z = 13 com
 * chanfros até as laterais (z = 7); o telhado vai de 15 a -29. Então o fundo
 * é o espelho no eixo z = -7: parede em -27, chanfros até -21 e testeira do
 * telhado em -29, com as mesmas três faixas (parede, friso, faixa de cima)
 * e a testeira no estilo das laterais.
 *
 * Uso: node tools/predios/fecharLoja.mjs
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copiarMateriais, gravarObj, grupoDe, lerObj, retangulo } from "./obj.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ORIGEM = path.join(raiz, "assets/models/cidade/loja");
const DESTINO = path.join(raiz, "assets/models/predios/loja");

const FUNDO_Z = -27;
const LATERAL_Z = -21;
const BEIRAL_Z = -29;
const X_DIR = 32;
const X_ESQ = -30;
const CHANFRO = 6;

/** Faixas de altura do corpo: [y0, y1, uv da parede reta, uv do chanfro]. */
const FAIXAS = [
  [2, 28, [-0.01, -1.97, -0.02, -1.48], [0.79, -1.97, 0.75, -1.48]],
  [28, 32, [0.98, -0.46, 0.67, -0.38], [0.98, -0.46, 0.67, -0.38]],
  [32, 39, [-0.02, -0.36, -0.33, -0.27], [-0.02, -0.36, -0.33, -0.27]],
];
const UV_TESTEIRA = [0.14, -0.23, 0.23, -0.02];
const TESTEIRA_Y0 = 39.85;
const TESTEIRA_Y1 = 51.55;

const modelo = lerObj(path.join(ORIGEM, "modelo.obj"));
const parede = grupoDe(modelo, "fundo_parede", "fs_a");

const xDir = X_DIR - CHANFRO;
const xEsq = X_ESQ + CHANFRO;
const meio = (xDir + xEsq) / 2;
for (const [y0, y1, uvReta, uvChanfro] of FAIXAS) {
  parede.faces.push(
    retangulo([[xDir, y0, FUNDO_Z], [meio, y0, FUNDO_Z], [meio, y1, FUNDO_Z], [xDir, y1, FUNDO_Z]], uvReta, [0, 0, -1]),
    retangulo([[meio, y0, FUNDO_Z], [xEsq, y0, FUNDO_Z], [xEsq, y1, FUNDO_Z], [meio, y1, FUNDO_Z]], uvReta, [0, 0, -1]),
    retangulo([[X_DIR, y0, LATERAL_Z], [xDir, y0, FUNDO_Z], [xDir, y1, FUNDO_Z], [X_DIR, y1, LATERAL_Z]], uvChanfro, [1, 0, -1]),
    retangulo([[xEsq, y0, FUNDO_Z], [X_ESQ, y0, LATERAL_Z], [X_ESQ, y1, LATERAL_Z], [xEsq, y1, FUNDO_Z]], uvChanfro, [-1, 0, -1]),
  );
}

// Testeira do telhado: contorno 34/-32 em x, chanfro de 6 até z = -23.
const tDir = 34;
const tEsq = -32;
const tLat = BEIRAL_Z + CHANFRO;
const a = TESTEIRA_Y0;
const b = TESTEIRA_Y1;
parede.faces.push(
  retangulo([[tDir - CHANFRO, a, BEIRAL_Z], [tEsq + CHANFRO, a, BEIRAL_Z], [tEsq + CHANFRO, b, BEIRAL_Z], [tDir - CHANFRO, b, BEIRAL_Z]], UV_TESTEIRA, [0, 0, -1]),
  retangulo([[tDir, a, tLat], [tDir - CHANFRO, a, BEIRAL_Z], [tDir - CHANFRO, b, BEIRAL_Z], [tDir, b, tLat]], UV_TESTEIRA, [1, 0, -1]),
  retangulo([[tEsq + CHANFRO, a, BEIRAL_Z], [tEsq, a, tLat], [tEsq, b, tLat], [tEsq + CHANFRO, b, BEIRAL_Z]], UV_TESTEIRA, [-1, 0, -1]),
);

const usados = new Set(modelo.grupos.filter((g) => g.faces.length).map((g) => g.mat));
modelo.mtllib = "modelo.mtl";
gravarObj(modelo, path.join(DESTINO, "modelo.obj"), "Poké Mart (HGSS) com o fundo fechado — gerado por tools/predios/fecharLoja.mjs");
copiarMateriais(ORIGEM, "modelo.mtl", DESTINO, "modelo.mtl", usados);
console.log(`ok: ${parede.faces.length} faces novas, materiais: ${[...usados].join(", ")}`);
