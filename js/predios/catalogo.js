/**
 * Prédios refeitos/fechados. `original` é o modelo importado; `novo` é o
 * gerado em tools/predios/ (fachada de trás completa).
 */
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
];
