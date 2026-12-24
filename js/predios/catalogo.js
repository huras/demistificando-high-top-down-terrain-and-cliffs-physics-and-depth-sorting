import { PREDIOS_FUNDO } from "../../tools/predios/listaFundo.mjs";

/**
 * Prédios refeitos/fechados. `original` é o modelo importado; `novo` é o
 * gerado em tools/predios/ (fachada de trás completa).
 */
const FECHADOS_EM_LOTE = PREDIOS_FUNDO.map((p) => ({
  id: p.id,
  nome: p.nome,
  nota: "Fundo espelhado da frente por tools/predios/fecharFundo.mjs (parede, janelas, porta, beirais e oitões).",
  original: { base: `${p.pasta}/`, arquivo: p.obj },
  novo: { base: `assets/models/predios/${p.id}/`, arquivo: "modelo.obj" },
}));

export const PREDIOS = [
  {
    id: "lab",
    nome: "Laboratório do Carvalho",
    nota: "Fundo fechado: parede, rodapé, platibanda, beiral, chaminé e janelas espelhadas da frente.",
    original: {
      base: "assets/models/hgss/Oak Pokemon Research Lab/",
      arquivo: "Oak Pokemon Research Lab.obj",
    },
    novo: { base: "assets/models/predios/lab/", arquivo: "modelo.obj" },
  },
  {
    id: "centro",
    nome: "Centro Pokémon",
    nota: "Parede de trás nova: térreo com os painéis da fachada, andar de cima com a faixa das laterais, saguão 2 pra trás.",
    original: { base: "assets/models/cidade/centro/", arquivo: "modelo.obj" },
    novo: { base: "assets/models/predios/centro/", arquivo: "modelo.obj" },
  },
  {
    id: "loja",
    nome: "Poké Mart",
    nota: "Fundo espelhado da frente no eixo z = -7: parede com chanfros (parede, friso e faixa de cima) e testeira do telhado no estilo das laterais.",
    original: { base: "assets/models/cidade/loja/", arquivo: "modelo.obj" },
    novo: { base: "assets/models/predios/loja/", arquivo: "modelo.obj" },
  },
  {
    id: "pallet-casa-1",
    nome: "Pallet — casa 1",
    nota: "Fundo espelhado da frente: empena, testeira do telhado cruzado, beiral, pilares e janelas (sem porta).",
    original: {
      base: "assets/models/hgss/Pallet Town Houses/Pallet Town House 1/",
      arquivo: "Pallet Town House.obj",
    },
    novo: { base: "assets/models/predios/pallet-casa-1/", arquivo: "modelo.obj" },
  },
  {
    id: "pallet-casa-2",
    nome: "Pallet — casa 2",
    nota: "Fundo espelhado da frente: empena, testeira do telhado cruzado, beiral, pilares e janelas (sem porta nem caixa de correio).",
    original: {
      base: "assets/models/hgss/Pallet Town Houses/Pallet Town House 2/",
      arquivo: "Pallet Town House 2.obj",
    },
    novo: { base: "assets/models/predios/pallet-casa-2/", arquivo: "modelo.obj" },
  },
  {
    id: "fazenda-casa",
    nome: "Fazenda MooMoo — casa",
    nota: "Celeiro: parede de trás espelhada (porta tapada), janelas, empena por dentro do beiral e testeira do telhado. Anexo: parede de toras, janela e testeira da laje.",
    original: { base: "assets/models/hgss/MooMoo Farm House/", arquivo: "MooMoo Farm.obj" },
    novo: { base: "assets/models/predios/fazenda-casa/", arquivo: "modelo.obj" },
  },
  {
    id: "fazenda-silo",
    nome: "Fazenda MooMoo — silo",
    nota: "Sexto lado do hexágono: base, parede, anel, janela e água do telhado.",
    original: { base: "assets/models/hgss/MooMoo Farm Silo/", arquivo: "MooMoo Farm Silo.obj" },
    novo: { base: "assets/models/predios/fazenda-silo/", arquivo: "modelo.obj" },
  },
  {
    id: "museu",
    nome: "Museu",
    nota: "Parede de trás do salão principal: fachada espelhada e, atrás da rotunda, o trecho vizinho esticado.",
    original: { base: "assets/models/cidade/museu/", arquivo: "modelo.obj" },
    novo: { base: "assets/models/predios/museu/", arquivo: "modelo.obj" },
  },
  ...FECHADOS_EM_LOTE,
];
