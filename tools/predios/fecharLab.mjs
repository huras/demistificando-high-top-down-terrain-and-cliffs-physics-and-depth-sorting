/**
 * Fecha o Laboratório do Carvalho (HGSS): o modelo original não tem a fachada
 * de trás (-Z). Mantém tudo que já existe e acrescenta parede, rodapé,
 * platibanda, beiral, chaminé e uma fileira de janelas espelhada da frente.
 *
 * Uso: node tools/predios/fecharLab.mjs
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copiarMateriais, espelharZ, face, filtrarFaces, gravarObj, grupoDe, lerObj, retangulo } from "./obj.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ORIGEM = path.join(raiz, "assets/models/hgss/Oak Pokemon Research Lab");
const DESTINO = path.join(raiz, "assets/models/predios/lab");

const FRENTE_Z = 23;
const FUNDO_Z = -28;
const ESPELHO_Z = (FRENTE_Z + FUNDO_Z) / 2;
const TRAS = [0, 0, -1];
const BAIXO = [0, -1, 0];

const modelo = lerObj(path.join(ORIGEM, "Oak Pokemon Research Lab.obj"));

// Face interna da platibanda da frente vinha com lambert1 (textura inexistente).
// Troca no lugar: partes.json marca faces pelo índice da linha `f`, então
// nada do original muda de posição e tudo que é novo vai pro fim do arquivo.
const lambert = modelo.grupos.find((g) => g.mat === "lambert1");
if (lambert) {
  lambert.mat = "mt_okl04";
  lambert.faces = [
    retangulo([[48, 56, 21], [-48, 56, 21], [-48, 64, 21], [48, 64, 21]], [0.84, -0.86, 0.85, -0.91], TRAS),
  ];
}

// Parede de trás: quinas (mt_okl07) + miolo (mt_okl06), igual às laterais.
const quina = grupoDe(modelo, "fundo_quina", "mt_okl07");
quina.faces.push(
  retangulo([[52, 8, FUNDO_Z], [44, 8, FUNDO_Z], [44, 56, FUNDO_Z], [52, 56, FUNDO_Z]], [0.97, -2, 0.07, 1], TRAS),
  retangulo([[-52, 8, FUNDO_Z], [-44, 8, FUNDO_Z], [-44, 56, FUNDO_Z], [-52, 56, FUNDO_Z]], [0.97, -2, 0.07, 1], TRAS),
);
const parede = grupoDe(modelo, "fundo_parede", "mt_okl06");
parede.faces.push(
  retangulo([[44, 8, FUNDO_Z], [-44, 8, FUNDO_Z], [-44, 56, FUNDO_Z], [44, 56, FUNDO_Z]], [0, -1.91, 5.5, 1.09], TRAS),
);

const detalhe = grupoDe(modelo, "fundo_detalhe", "mt_okl04");
// Rodapé.
detalhe.faces.push(
  retangulo([[52, 2, FUNDO_Z], [-52, 2, FUNDO_Z], [-52, 8, FUNDO_Z], [52, 8, FUNDO_Z]], [0.66, -0.59, 0.66, -0.22], TRAS),
);
// Platibanda de trás + chanfros.
detalhe.faces.push(
  retangulo([[52, 52, -32], [-52, 52, -32], [-52, 64, -32], [52, 64, -32]], [0.94, -0.97, 0.87, -0.84], TRAS),
  retangulo([[52, 52, -32], [54, 52, -30], [54, 64, -30], [52, 64, -32]], [0.85, 0.03, 0.85, 0.16], [1, 0, -1]),
  retangulo([[-52, 52, -32], [-54, 52, -30], [-54, 64, -30], [-52, 64, -32]], [0.85, 0.03, 0.85, 0.16], [-1, 0, -1]),
);
// Beiral: fundo da platibanda, visível com câmera baixa.
const UV_BEIRAL = [0.845, -0.885, 0.845, -0.885];
detalhe.faces.push(
  retangulo([[-52, 52, -32], [52, 52, -32], [52, 52, FUNDO_Z], [-52, 52, FUNDO_Z]], UV_BEIRAL, BAIXO),
  retangulo([[-52, 52, FRENTE_Z], [52, 52, FRENTE_Z], [52, 52, 27], [-52, 52, 27]], UV_BEIRAL, BAIXO),
  retangulo([[52, 52, -32], [54, 52, -30], [54, 52, 25], [52, 52, 27]], UV_BEIRAL, BAIXO),
  retangulo([[-52, 52, -32], [-54, 52, -30], [-54, 52, 25], [-52, 52, 27]], UV_BEIRAL, BAIXO),
);

// Chaminé: face de trás e chanfros que faltavam.
const chamine = grupoDe(modelo, "fundo_chamine", "mt_okl05");
chamine.faces.push(
  retangulo([[25, 65, -10.5], [37, 65, -10.5], [37, 81, -10.5], [25, 81, -10.5]], [0.25, -0.97, 0.32, -0.03], TRAS),
  face([[23, 65, -8.67], [25, 65, -10.5], [25, 81, -10.5], [23, 81, -8.33]], [[0.41, -0.97], [0.41, -0.97], [0.41, -0.03], [0.41, -0.03]], [-1, 0, -1]),
  face([[37, 65, -10.5], [39, 65, -8.33], [39, 81, -8.33], [37, 81, -10.5]], [[0.41, -0.97], [0.41, -0.97], [0.41, -0.03], [0.41, -0.03]], [1, 0, -1]),
);

// Janelas: copia a fileira da frente (vidro, moldura e toldo) pro fundo.
const naFileira = (p) => p[2] >= 24 && p[2] <= 27.01 && p[1] >= 11 && p[1] <= 28.7 && Math.abs(p[0]) >= 13 && Math.abs(p[0]) <= 41;
const janelas = filtrarFaces(modelo, ["polygon2", "polygon9", "polygon10"], naFileira);
const porGrupo = new Map();
for (const { grupo, face: f } of janelas) {
  if (!porGrupo.has(grupo)) porGrupo.set(grupo, []);
  porGrupo.get(grupo).push(f);
}
for (const [grupo, faces] of porGrupo) {
  const destino = grupoDe(modelo, `fundo_${grupo.nome}`, grupo.mat);
  destino.faces.push(...espelharZ(faces, ESPELHO_Z));
}

const usados = new Set(modelo.grupos.filter((g) => g.faces.length).map((g) => g.mat));
modelo.mtllib = "modelo.mtl";
gravarObj(modelo, path.join(DESTINO, "modelo.obj"), "Laboratório do Carvalho (HGSS) com a fachada de trás fechada — gerado por tools/predios/fecharLab.mjs");
copiarMateriais(ORIGEM, "Oak Pokemon Research Lab.mtl", DESTINO, "modelo.mtl", usados);
console.log(`ok: ${janelas.length} faces de janela espelhadas, materiais: ${[...usados].join(", ")}`);
