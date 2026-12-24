/**
 * Prédios fechados por fecharFundo.mjs. `id` é o id do jogo (partes.json,
 * catalogoCasas.js); a saída vai pra assets/models/predios/<id>/modelo.obj.
 * Ajustes opcionais: zFrente, zFundo, planoTelhado, semPlanoTelhado,
 * semLocal, ignorarMat, ignorarIdx, remendos ({ idx, x: [x0, x1] }: face da
 * fachada copiada pro fundo esticada em x, pra vãos atrás de alpendres).
 *
 * Fora daqui (pedem script próprio, como fecharFazenda.mjs): Pensão Pokémon
 * (L com quintal cercado), museu (fecharMuseu.mjs) e coliseu (arena aberta).
 */
const hgss = "assets/models/hgss";

export const PREDIOS_FUNDO = [
  { id: "ginasio", nome: "Ginásio", pasta: "assets/models/cidade/ginasio", obj: "modelo.obj" },
  // Laterais partidas em z -23: a moda pegava o meio da casa, o fundo é -40.
  // Água de trás (z -44..-25) é mais deitada que o filtro de telhado: plano fixo.
  // Atrás do alpendre (x -22..22) vai o trecho de parede x -46..-22, duas vezes.
  {
    id: "mansao",
    nome: "Mansão",
    pasta: "assets/models/cidade/mansao",
    obj: "modelo.obj",
    zFundo: -40,
    planoTelhado: -21.5,
    remendos: [
      { idx: 139, x: [-22, 0] },
      { idx: 139, x: [0, 22] },
    ],
  },
  { id: "condominio", nome: "Condomínio Celadon", pasta: `${hgss}/Celadon Condominiums`, obj: "Celadon Condominiums.obj" },
  { id: "ruina", nome: "Ruína", pasta: "assets/models/cidade/ruina", obj: "modelo.obj" },
  { id: "casa-bark", nome: "Casa Bark", pasta: "assets/models/cidade/casa-bark", obj: "modelo.obj" },
  { id: "casa-amigo", nome: "Casa Amigo", pasta: "assets/models/cidade/casa-amigo", obj: "modelo.obj" },
  { id: "casa-cherry", nome: "Casa Cherry", pasta: "assets/models/cidade/casa-cherry", obj: "modelo.obj" },
  { id: "casa-guia", nome: "Casa do Guia", pasta: "assets/models/cidade/casa-guia", obj: "modelo.obj" },
  { id: "viridian-city-house", nome: "Viridian — casa 1", pasta: `${hgss}/Viridian City Houses/Viridian City House 1`, obj: "Viridian City House.obj" },
  { id: "viridian-city-house-2", nome: "Viridian — casa 2", pasta: `${hgss}/Viridian City Houses/Viridian City House 2`, obj: "Viridian City House 2.obj" },
  { id: "pewter-city-house", nome: "Pewter — casa", pasta: `${hgss}/Pewter City House`, obj: "Pewter City House.obj" },
  { id: "cerulean-city-house-1", nome: "Cerulean — casa 1", pasta: `${hgss}/Cerulean City Houses/Cerulean City House 1`, obj: "Cerulean City House 1.obj" },
  { id: "cerulean-city-house-2", nome: "Cerulean — casa 2", pasta: `${hgss}/Cerulean City Houses/Cerulean City House 2`, obj: "Cerulean City House 2.obj" },
  { id: "celadon-city-house", nome: "Celadon — casa", pasta: `${hgss}/Celadon City House`, obj: "Celadon City House.obj" },
  { id: "saffron-city-house-1", nome: "Saffron — casa 1", pasta: `${hgss}/Saffron City Houses/Saffron City House 1`, obj: "Saffron City House 1.obj" },
  { id: "saffron-city-house-2", nome: "Saffron — casa 2", pasta: `${hgss}/Saffron City Houses/Saffron City House 2`, obj: "Saffron City House 2.obj" },
  { id: "copycat's-house", nome: "Casa da Copycat", pasta: `${hgss}/Saffron City Houses/Copycat's House`, obj: "Copycat's House.obj" },
  { id: "mr.-psychic's-house", nome: "Casa do Sr. Psíquico", pasta: `${hgss}/Saffron City Houses/Mr. Psychic's House`, obj: "Mr. Psychic's House.obj" },
  { id: "lavender-town-house", nome: "Lavender — casa", pasta: `${hgss}/Lavender Town House`, obj: "Lavender Town House.obj" },
  { id: "vermilion-city-house-1", nome: "Vermilion — casa 1", pasta: `${hgss}/Vermilion City Houses/Vermilion City House 1`, obj: "Vermilion City House 1.obj" },
  { id: "vermilion-city-house-2", nome: "Vermilion — casa 2", pasta: `${hgss}/Vermilion City Houses/Vermilion City House 2`, obj: "Vermilion City House 2.obj" },
  { id: "fuchsia-city-house-1", nome: "Fuchsia — casa 1", pasta: `${hgss}/Fuchsia City Houses/Fuchsia City House 1`, obj: "Fuchsia City House 1.obj" },
  // Marquise comprida na frente: tudo pela parede, o fundo ganha marquise igual.
  { id: "fuchsia-city-house-2", nome: "Fuchsia — casa 2", pasta: `${hgss}/Fuchsia City Houses/Fuchsia City House 2`, obj: "Fuchsia City House 2.obj", semPlanoTelhado: true },
];
