/**
 * Fazenda MooMoo (casa + silo) do HGSS: o fundo (-Z) não existe.
 * Faces originais ficam na mesma ordem (partes.json marca porta por índice);
 * o fundo entra em grupos novos no fim do arquivo.
 *
 * Uso: node tools/predios/fecharFazenda.mjs
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copiarMateriais, espelharZ, face, gravarObj, grupoDe, lerObj, retangulo } from "./obj.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const TRAS = [0, 0, -1];

function facesPorIndice(modelo) {
  const lista = [];
  for (const g of modelo.grupos) for (const f of g.faces) lista.push({ g, f });
  return (indices) => indices.map((i) => lista[i]);
}

function intervalo(a, b) {
  const saida = [];
  for (let i = a; i <= b; i++) saida.push(i);
  return saida;
}

/** Espelha as faces escolhidas no plano z = plano e põe no grupo `fundo_<mat>`. */
function espelhar(modelo, escolhidas, plano) {
  for (const { g, f } of escolhidas) {
    grupoDe(modelo, `fundo_${g.mat}`, g.mat).faces.push(...espelharZ([f], plano));
  }
}

/** Copia a face com posições remapeadas, mesmos UVs, virada pra `dir`. */
function remapear(modelo, { g, f }, mover, dir = TRAS) {
  const nova = face(f.map((q) => mover(q.p)), f.map((q) => q.uv), dir);
  grupoDe(modelo, `fundo_${g.mat}`, g.mat).faces.push(nova);
}

function acrescentar(modelo, mat, faces) {
  grupoDe(modelo, `fundo_${mat}`, mat).faces.push(...faces);
}

function gravar(modelo, id, origem, mtl, descricao) {
  const destino = path.join(raiz, "assets/models/predios", id);
  const usados = new Set(modelo.grupos.filter((g) => g.faces.length).map((g) => g.mat));
  modelo.mtllib = "modelo.mtl";
  gravarObj(modelo, path.join(destino, "modelo.obj"), `${descricao} — gerado por tools/predios/fecharFazenda.mjs`);
  copiarMateriais(origem, mtl, destino, "modelo.mtl", usados);
}

function fecharCasa() {
  const origem = path.join(raiz, "assets/models/hgss/MooMoo Farm House");
  const modelo = lerObj(path.join(origem, "MooMoo Farm.obj"));
  const total = modelo.grupos.reduce((s, g) => s + g.faces.length, 0);
  const pegar = facesPorIndice(modelo);

  // Paredes: frente z = 11.75, fundo z = -24.25.
  const PLANO_PAREDE = -6.25;
  const Z_FUNDO = -24.25;

  // --- Celeiro (x -3..67.6) ---
  espelhar(modelo, pegar([205, 206, 207, 208, 209, 210, 228, 230, 239]), PLANO_PAREDE);
  // Buraco da porta (x 20.33..43.85) fechado com o trecho igual da direita da porta.
  acrescentar(modelo, "r39_moumou_lm5", [
    retangulo(
      [[20.33, 8.95, Z_FUNDO], [43.85, 8.95, Z_FUNDO], [43.85, 27.38, Z_FUNDO], [20.33, 27.38, Z_FUNDO]],
      [0.82, -0.484, 0.984, -0.293],
      TRAS,
    ),
    retangulo(
      [[20.33, 2.95, Z_FUNDO], [43.85, 2.95, Z_FUNDO], [43.85, 8.95, Z_FUNDO], [20.33, 8.95, Z_FUNDO]],
      [0.391, -0.734, 0.484, -0.641],
      TRAS,
    ),
  ]);
  // Janelas (moldura + vidro).
  espelhar(modelo, pegar([...intervalo(181, 204), 4, 5, 6]), PLANO_PAREDE);

  // Telhado acaba em z = -22.89, antes da parede: empena por dentro do beiral.
  const Z_EMPENA = -22.0;
  remapear(modelo, pegar([229])[0], ([x, y]) => [x, y, Z_EMPENA]);
  // Losangos da empena (a 1.08 da parede na frente).
  espelhar(modelo, pegar([...intervalo(117, 140), 0, 1, 2]), (11.75 + Z_EMPENA) / 2);
  // Tampa entre o topo da parede (z -24.25) e a empena.
  acrescentar(modelo, "r39_moumou_lm5", [
    face(
      [[-2.45, 54.13, Z_FUNDO], [67.5, 54.36, Z_FUNDO], [67.5, 54.36, Z_EMPENA], [-2.45, 54.13, Z_EMPENA]],
      [[0.521, -0.009], [0.978, -0.009], [0.978, -0.03], [0.521, -0.03]],
      [0, 1, 0],
    ),
  ]);
  // Testeira do telhado: frente em z 20.2, fundo em z -22.89.
  espelhar(modelo, pegar([...intervalo(109, 116), 220, 222, 243, 244]), (20.2 - 22.89) / 2);

  // --- Anexo (x -64.4..-2.8): telhado de uma água caindo pra trás ---
  const faixas = [
    { y0: 2.95, y1: 10.45, uv: [0.391, -0.738, 0.484, -0.711] },
    { y0: 10.45, y1: 28.5, uv: [0.728, -0.563, 0.984, -0.272] },
    // Sobe até dentro da laje do telhado (topo ~44 nessa profundidade).
    { y0: 28.5, y1: 41, uv: [0.728, -0.272, 0.984, -0.093] },
  ];
  const trechos = [[-2.79, -33.59], [-33.59, -64.39]];
  const paredeAnexo = [];
  for (const [xa, xb] of trechos) {
    for (const { y0, y1, uv } of faixas) {
      paredeAnexo.push(retangulo([[xa, y0, Z_FUNDO], [xb, y0, Z_FUNDO], [xb, y1, Z_FUNDO], [xa, y1, Z_FUNDO]], uv, TRAS));
    }
  }
  acrescentar(modelo, "wak_h01_a_lm8", paredeAnexo);
  espelhar(modelo, pegar([...intervalo(173, 180), 219, 223]), PLANO_PAREDE);
  espelhar(modelo, pegar([3]), PLANO_PAREDE);
  // Testeira de trás da laje (laterais vão de y 36.80 a 43.55 em z -28.16).
  const Z_LAJE = -28.16;
  const testeira = [];
  for (const [xa, xb] of [[-2.81, -33.28], [-33.28, -66.68]]) {
    const fora = Math.abs(xa + 33.28) > Math.abs(xb + 33.28) ? xa : xb;
    const meio = fora === xa ? xb : xa;
    testeira.push(
      face(
        [[fora, 36.8, Z_LAJE], [meio, 36.8, Z_LAJE], [meio, 43.55, Z_LAJE], [fora, 43.55, Z_LAJE]],
        [[0.514, -0.574], [0.514, -0.001], [0.38, -0.001], [0.38, -0.574]],
        TRAS,
      ),
    );
  }
  acrescentar(modelo, "wak_h01_a_lm8", testeira);

  const depois = modelo.grupos.reduce((s, g) => s + g.faces.length, 0);
  gravar(modelo, "fazenda-casa", origem, "MooMoo Farm.mtl", "Fazenda MooMoo (HGSS) com o fundo fechado");
  console.log(`fazenda-casa: ${total} -> ${depois} faces`);
}

function fecharSilo() {
  const origem = path.join(raiz, "assets/models/hgss/MooMoo Farm Silo");
  const modelo = lerObj(path.join(origem, "MooMoo Farm Silo.obj"));
  const total = modelo.grupos.reduce((s, g) => s + g.faces.length, 0);
  const pegar = facesPorIndice(modelo);

  // Corpo, janela e telhado são simétricos em z = 0.
  espelhar(modelo, pegar([46, 32, 38, 55]), 0);

  // Anel (frente z 21.64 de x ±12.48; fundo z -20.63 de x ±14.16).
  remapear(modelo, pegar([27])[0], ([x, y]) => [(x * 14.16) / 12.48, y, -20.63]);
  // Base (frente z 25.51 de x ±13.39; fundo z -21.99 de x ±15.49), faixa de cima e de baixo.
  remapear(modelo, pegar([51])[0], ([x, y]) => [(x * 15.49) / 13.39, y, -21.99]);
  remapear(modelo, pegar([40])[0], ([x, y]) => [(x * 15.49) / 13.39, y, -21.99]);

  // Tampas: topo do anel e topo da base, entre a parede (z -19.57) e a borda.
  const cima = [0, 1, 0];
  // Faixa fina: um texel da tampa da frente basta.
  const tampa = (yIn, yOut, xIn, xOut, zOut, uvFace) =>
    face(
      [[-xIn, yIn, -19.57], [xIn, yIn, -19.57], [xOut, yOut, zOut], [-xOut, yOut, zOut]],
      [0, 1, 2, 3].map(() => [...uvFace[0].uv]),
      cima,
    );
  const [anelTopo] = pegar([50]);
  const [baseTopo] = pegar([54]);
  acrescentar(modelo, "r39_naya_lm2", [
    tampa(34.48, 34.4, 11.3, 14.16, -20.63, anelTopo.f),
    tampa(8.23, 8.23, 11.3, 15.49, -21.99, baseTopo.f),
  ]);

  const depois = modelo.grupos.reduce((s, g) => s + g.faces.length, 0);
  gravar(modelo, "fazenda-silo", origem, "MooMoo Farm Silo.mtl", "Silo da Fazenda MooMoo (HGSS) com o fundo fechado");
  console.log(`fazenda-silo: ${total} -> ${depois} faces`);
}

fecharCasa();
fecharSilo();
