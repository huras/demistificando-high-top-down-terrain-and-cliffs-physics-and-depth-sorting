/**
 * Escalas Y do 3D — knobs separados (não misturar cliff com casa/prop).
 *
 * - ALTURA_BLOCO: bloco de simulação → metros Three (jogador, câmera, chão).
 * - ESCALA_Y_RELEVO: só a malha de cliffs/relevo (multiplica ALTURA_BLOCO).
 * - ESCALA_Y_CASA / ESCALA_Y_PROP / ESCALA_Y_CARTAO: arte em espaço mundo,
 *   independentes do relevo (casas/props vivem sob o grupo do terreno e
 *   compensam com fator local = desejado / (ALTURA_BLOCO·ESCALA_Y_RELEVO)).
 */
export const ALTURA_BLOCO = 1;
/** 1 = cliffs acompanham o jogador; >1 só estica relevo (e o chão tem de acompanhar). */
export const ESCALA_Y_RELEVO = 1;
/**
 * Baseline em que a tabela ALTURA de volumesCidade foi calibrada.
 * Colisão/LOD em blocos ≈ ALTURA[papel] * ESCALA_Y_CASA
 * (CASA/REF inchava 2× vs o visual do horizonte, que desfazia o REF).
 */
export const ESCALA_Y_CASA_REF = 0.5;
/** Casas / lotes / prédios GLB (0.75 = +50% sobre o look antigo em REF). */
export const ESCALA_Y_CASA = 0.75;
/** Props OBJ, móveis, balcão, postes. */
export const ESCALA_Y_PROP = 0.5;
/** Billboards/cartões em pé (1 = altura em pixels→mundo sem squash extra). */
export const ESCALA_Y_CARTAO = 1;

export const TILE = 16;
/** Pixels de um degrau de relevo, antes do ESCALA. */
export const FACE_H = TILE * ALTURA_BLOCO * ESCALA_Y_RELEVO;
export const ESCALA = 2;
export const EPS_SORT = 0.001;

export const RAIO_CORPO = 0.28;
/** Disco do Pokémon no chão. Soma com o do outro corpo. */
export const RAIO_POKEMON = 0.34;
/** Base do tronco e da pedra. A copa continua só visual. */
export const RAIO_BASE_ARVORE = 0.36;
export const RAIO_BASE_PEDRA = 0.44;
/** Folga extra no A* além do raio do mon (aresta corta pedra/árvore). */
export const NAV_FOLGA_DISCO = 0.2;
/** Altura do corpo em células (pés → topo da cabeça) pra AABB voxel. */
export const ALTURA_CORPO = 1.7;

/** Corrida (células/s e células/s²). */
export const VELOCIDADE_MAX = 4.4;
export const VELOCIDADE_SPRINT = 7.6; // Shift
/** No pulo, o teto horizontal é isto × o máximo que valeria no chão. */
export const VEL_AR_PULO_MUL = 1.5;
export const ACELERACAO_CHAO = 32;
export const ATRITO_CHAO = 26;
export const ACELERACAO_AR = 16;
export const ATRITO_AR = 1.8;

/** Agente que segue o jogador. */
export const AGENTE_VEL_MUL = 1;
export const AGENTE_DIST_PARAR = 1.15;
/** NPC seguidor e Pokémon do time: param antes de encostar no jogador. */
export const AGENTE_DIST_SEGUIR = 2.45;
/** Só “chegou” se |Δelev| estiver abaixo disto (evita satisfeito no tile ao lado do cliff). */
export const AGENTE_GAP_ELEV_PARAR = 0.85;
/** Longe demais do líder: após AGENTE_WARP_SEG, teleporta pro offset de follow. */
export const AGENTE_DIST_WARP = 14;
export const AGENTE_WARP_SEG = 2;

/** Pathfinding compartilhado (muitas entidades). */
export const PATH_EXPAND_POR_FRAME = 768;
export const PATH_REPATH_LIDER_CELULA = true;
export const PATH_STUCK_SEG = 0.6;
export const PATH_RETRY_SEM_CAMINHO = 1.25;
/** Overhead fixo de attach/mantle (o tempo vertical usa ESCALADA_VEL). */
export const PATH_CUSTO_ESCALADA = 0.45;
/** Glide NavLinks (asa-delta no grafo). */
/** Queda mínima a partir do chão (não do ápice) pra virar glide. */
export const PATH_GLIDE_QUEDA_MIN = 2;
/** Distância horizontal mínima — evita micro-glide / asa contra cliff. */
export const PATH_GLIDE_DIST_MIN = 4;
/** Pico→pico mesma altura: só com vão largo. */
export const PATH_GLIDE_PICO_DIST_MIN = 8;
/** Vão entre montanhas da demo ≈ 21; precisa cobrir pico→pico. */
export const PATH_GLIDE_ALCANCE_MAX = 32;
/** Fator vs alcance físico (1 = teórico; um pouco generoso pra pico→pico). */
export const PATH_GLIDE_ALCANCE_MUL = 0.95;
/**
 * Altura extra de lançamento (pulo→asa) só pro envelope/alcance.
 * Nunca permite pousar acima do z do chão de origem.
 */
export const PATH_GLIDE_PULO_BONUS = 2.2;
/** Multiplicador de custo da aresta glide (<1 = A* prefere asa vs contorno). */
export const PATH_GLIDE_CUSTO_MUL = 0.55;
/** Folga mínima (células) pra abrir asa por heurística de queda. */
export const AGENTE_GLIDE_HEUR_FOLGA = 2.2;

/** Fly NavLinks (voo livre no grafo). */
export const PATH_VOO_DIST_MIN = 3;
export const PATH_VOO_ALCANCE_MAX = 28;
export const PATH_VOO_CUSTO_MUL = 0.42;
export const PATH_VOO_VEL = 7.5;

/** Voo livre (jogador F / companheiro path). */
export const VOO_VEL_VERT = 5.2;
export const VOO_VEL_HORIZ_MUL = 1.15;
export const VOO_POUSO_EPS = 0.2;

/**
 * Pulo Mario: segurar Space = gravidade leve; soltar = corta vz.
 * Hold ≈ v²/(2·g_hold) ≈ 1.49 (20% acima de 1.24). Tap = hop curto.
 * Apex: t≈v/g_hold ≈ 0.42s.
 */
export const PULO_VELOCIDADE = 6.4 * Math.sqrt(1.2);
export const GRAVIDADE = 24;
export const GRAVIDADE_PULO_SEGURANDO = 16.5;
export const PULO_CORTE_SOLTAR = 0.42;
export const PULO_COYOTE = 0.09;
export const PULO_BUFFER = 0.12;
export const PULO_EPS_POUSO = 0.08;

/**
 * Asa-delta — só com 2º toque de Space no ar (nunca hold).
 * 3º toque fecha.
 */
export const ASA_DELTA_DESCIDA = 2.2;
export const ASA_DELTA_ABRIR_APOS = 0.08;
export const ASA_DELTA_LIFT_MIN = 0.12;
export const ASA_DELTA_VEL_MUL = 1.2;
export const ASA_DELTA_ACEL_AR = 22;
export const ASA_DELTA_ATRITO_AR = 0.5;
/** Shift no planar e no voo: velocidade horizontal × isto. */
export const ASA_DELTA_CORRIDA_MUL = 3;
/** Ctrl esquerdo no planar: descida × isto. */
export const ASA_DELTA_DESCIDA_CTRL_MUL = 3;

/** Escalada grudada (BOTW) — células/s na face. */
export const ESCALADA_VEL = 1.85;
export const ESCALADA_MANTLE_EPS = 0.12;
export const ESCALADA_IMPULSO_SOLTAR = 2.8;
/** Mantle: arco suave pro topo (em vez de teleporte). */
export const ESCALADA_MANTLE_DUR = 0.32;
export const ESCALADA_MANTLE_ARCO = 0.42;

/** Stamina (unidades arbitrárias). */
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN_ESCALADA = 18;
export const STAMINA_REGEN = 28;

/**
 * Água. Profundidade = superfície − piso sólido.
 * Até o limiar dá pra vadear; acima disso o corpo flutua
 * na mesma imersão de quem ainda pisa no limite.
 *
 * Coluna voxel de profundidade 1 (shelf do mar / lago raso) vira
 * meio-degrau visual/físico (AGUA_PROF_VADO) em amostraAgua.
 * O limiar continua em ~1 bloco pra o nav (que lê profundidade voxel)
 * e o nado (prof >= 2) não mudarem de faixa.
 */
export const AGUA_PROF_VADO = 0.5;
export const AGUA_LIMIAR_VADO = 1.05;
/**
 * Fallback de imersão no nado (nav / corpos sem altura).
 * ~metade de ALTURA_SPRITE_JOGADOR × cos(BILLBOARD_INCLINACAO) ≈ 0.71.
 */
export const AGUA_FLUTUA = 0.71;
/** Fração do corpo submersa ao nadar (0.5 = metade fora). */
export const AGUA_NADO_FRACAO_IMERSOS = 0.5;
/** Clamp da imersão por entidade (blocos). Já conta tilt do billboard. */
export const AGUA_NADO_IMERSOS_MIN = 0.4;
export const AGUA_NADO_IMERSOS_MAX = 1.2;
/** Lâmina visual abaixo do chanfro da margem (bate com QUEDA_LABIO + folga). */
export const AGUA_OFFSET_LAMINA = 0.18;
/** Células de inundação por segundo (cava adjacente à água; trickle visível). */
export const INUNDAR_CELULAS_POR_SEG = 5;
/** Teto da fila BFS de inundação (drop se encher). */
export const INUNDAR_FILA_MAX = 2048;
/** Y da lâmina de água (render/FX). Física continua na superficie inteira. */
export function yLaminaAgua(superficie) {
  return (superficie | 0) - AGUA_OFFSET_LAMINA;
}
/** Espuma cola no lábio (lâmina + folga do offset vs QUEDA_LABIO). */
export function yEspumaMargem(superficie) {
  return yLaminaAgua(superficie) + 0.02;
}
/** Além da imersão de nado, o quanto o corpo desce ao afogar. */
export const AGUA_AFOGA_EXTRA = 0.8;
export const AGUA_VEL_NADO = 2.4;
export const AGUA_CORRENTE = 2.2;
export const AGUA_QUEDA_VEL = 7.5;
export const AGUA_DRAIN_NADO = 10;
export const AGUA_DRAIN_NADO_PARADO = 4;
export const AGUA_AFOGA_SEG = 2.5;
export const AGUA_BRACADA_VZ = 8.1;
export const AGUA_BRACADA_CUSTO = 22;
export const AGUA_CUSTO_NAV = 4;
export const AGUA_CUSTO_NAV_RASO = 1.65;

/** Balanço só visual do nado, em blocos. Não entra na física. */
export const AGUA_NADO_BOB_A = 0.05;
export const AGUA_NADO_BOB_B = 0.03;
export const AGUA_NADO_BOB_PARADO = 0.62;

/**
 * Bounce procedural do Walk — desligado: o hop vem do pivotY do atlas v10.
 * Squash slime no pouso ainda é só visual.
 */
export const POKE_ANDAR_BOB = 0;
export const POKE_ANDAR_SQUASH = 0.035;

/** Onda na lâmina. rx cresce até CRESCE vezes; ry só no render 2D (3D = disco). */
export const AGUA_ONDA_INTERVALO = 0.12;
export const AGUA_ONDA_INTERVALO_PARADO = 0.55;
export const AGUA_ONDA_VIDA = 0.9;
export const AGUA_ONDA_RX = 0.7;
export const AGUA_ONDA_CRESCE = 2.6;
export const AGUA_ONDA_RY = 0.38;
export const AGUA_ONDA_ATRAS = 0.25;
export const AGUA_ONDA_PASSO = 0.022;
export const AGUA_IMERSAO_MIN = 0.12;

/** Gota ao sair e enquanto o molhado durar. */
export const AGUA_GOTA_VIDA = 0.35;
export const AGUA_GOTA_GRAV = 14;
export const AGUA_GOTA_RAJADA = 5;
export const AGUA_GOTA_PINGA = 0.4;
export const AGUA_MOLHA_SEG = 5;

/** Pegada no seco, carregada na água. */
export const AGUA_PEGADA_CARGA = 6;
export const AGUA_PEGADA_DIST = 0.62;
export const AGUA_PEGADA_INTERVALO = 0.14;
export const AGUA_PEGADA_VEL = 0.2;
export const AGUA_PEGADA_VIDA = 6.2;
export const AGUA_PEGADA_TAM = 0.28;
export const AGUA_PEGADA_LATERAL = 0.14;
export const AGUA_PEGADA_CHEIO = 0.55;

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 3.5;
export const ZOOM_PASSO = 1.12;
export const CAMERA_SUAVIDADE = 7;

/** Câmera terceira pessoa (modo 3D). */
export const CAMERA3D_DIST_MIN = 4;
export const CAMERA3D_DIST_MAX = 32;
export const CAMERA3D_DIST_PADRAO = 28.8;
export const CAMERA3D_ALTURA = 3.2;
export const CAMERA3D_OLHAR_Y = 1.15;
export const CAMERA3D_PIVO_MIN = 0.4;
export const CAMERA3D_PIVO_MAX = 2.6;
/** Pitch fixo da órbita (rad). O mouse só gira o yaw. 45° olhando para baixo. */
export const CAMERA3D_PITCH_ORBITA = Math.PI / 4;
/** Inclinação do cartão na terceira pessoa (rad). Negativo deita o topo para trás. */
export const BILLBOARD_INCLINACAO = -Math.PI / 4;
/** Suavidade só no follow vertical (Y). XZ é instantâneo. */
export const CAMERA3D_SUAVIDADE_Y = 6;
/** Quão rápido a câmera entra e sai da mira. */
export const CAMERA3D_MIRA_SUAVIDADE = 10;
/** Distância e deslocamento lateral da mira no ombro. */
export const CAMERA3D_MIRA_DIST = 2.4;
export const CAMERA3D_MIRA_OMBRO = 0.62;
/** rad/s — fallback teclado (legado); mouse usa sensibilidade. */
export const CAMERA3D_ROT_VEL = 2.4;
/** Mouse-look 3D (rad por pixel). */
export const CAMERA3D_MOUSE_SENS = 0.0022;
/** Negativo = mirar para cima (~-77°). A câmera não desce no chão. */
export const CAMERA3D_PITCH_MIN = -1.35;
export const CAMERA3D_PITCH_MAX = 1.15;
/** Pitch da mira (mais fechado que a órbita). */
export const CAMERA3D_MIRA_PITCH_MIN = -0.85;
export const CAMERA3D_MIRA_PITCH_MAX = 0.7;
/** Alinha o yaw nas costas enquanto anda (mecanismo “costas”). */
export const CAMERA3D_COSTAS_SUAVIDADE = 3.2;
/** Mistura perspectiva → ortográfica. Mais baixo = a mudança dura mais. */
export const CAMERA3D_PROJECAO_SUAVIDADE = 4;

/** Flecha da mira (unidades Three / s). Toque curto sai fraco; a carga chega em FLECHA_VEL. */
export const FLECHA_VEL = 36;
export const FLECHA_VEL_MIN = 16;
export const FLECHA_CARGA_TEMPO = 0.7;
export const FLECHA_FORCA_MIN = 0.18;
export const FLECHA_GRAVIDADE = 8;
export const FLECHA_VIDA = 8;
export const FLECHA_MAX = 16;

/** Pickup da bola no chão (células). Min throw = 10% além disso. */
export const BOLA_PICKUP_RAIO = 2;
export const BOLA_ALCANCE_MIN = BOLA_PICKUP_RAIO * 1.1;
/** Diâmetro visual Three; raio em blocos = (diam/2)/ALTURA_BLOCO. */
export const BOLA_DIAMETRO = 0.5;
export const BOLA_RAIO_BLOCO = BOLA_DIAMETRO / 2 / ALTURA_BLOCO;
/**
 * Velocidade Three da bola. VEL_MIN garante ~BOLA_ALCANCE_MIN no chão plano
 * (queda da mão ≈ 0.83u, g=10 → t≈0.41s → 2.2/0.41≈5.4).
 */
export const BOLA_VEL_MIN = BOLA_ALCANCE_MIN / Math.sqrt((2 * 0.828) / 10);
export const BOLA_VEL_MAX = 20;
export const BOLA_GRAVIDADE = 10;
export const BOLA_MAX = 12;
export const BOLA_ROLAR_TEMPO = 0.4;
/** Loft fixo no top-down (força vem da distância até o cursor). */
export const BOLA_LOFT_TOPDOWN = 0.48;
/** Amostras do arco de mira 3D (grenade-aim). */
export const BOLA_ARCO_AMOSTRAS = 48;

/**
 * Colisão compartilhada de projetil (Força / Pokébola) vs cliff/terrace.
 * Degrau acima disso + abaixo do lip = face → ricochete (não sobe).
 */
export const PROJETIL_MAX_STEP_UP = 0.2;
export const PROJETIL_RESTITUICAO = 0.45;
export const PROJETIL_ATRITO_PAREDE = 0.7;
/** AABB vertical do projetil em blocos (corpoColideSolido). */
export const PROJETIL_ALTURA_COLISAO = 0.35;

/** Carga compartilhada arco/bola no LMB (segure para carregar). */
export const RANGED_CARGA_TEMPO = 0.7;

/** Sistema Força (Strength): pegar / soltar / arremessar. */
export const FORCA = Object.freeze({
  humanoTier: 1,
  poderArremesso: 35,
  cargaArremessoMs: 950,
});

export const CAMINHOS = {
  jogador: "assets/people/gold.png",
  asaDelta: "assets/items/asa_delta.png",
  grama: "assets/terrain/grass.png",
  terra: "assets/terrain/dirt.png",
  /**
   * Path principal 2D: grass-on-dirt 3×4 (Zerudez).
   * Rows 0–2 = chão com lip; row 3 = OUT_SW/EDGE_S/OUT_SE _UNDER (cliff).
   */
  grassOnDirt: "assets/terrain/grass-on-dirt.png",
  /** Fallback legado 5×N. */
  cliffSimples: "assets/terrain/cliff-autotile.png",
  cliffDuplo: "assets/terrain/double-cliff-autotile.png",
  /** Rocha 32×32 do tileset de overworld. Uma textura para todo penhasco, sem tinta. */
  penhascoDs: "assets/terrain/penhasco-ds.png",
  mata: "assets/vegetation/green-grass.png",
  arvore: "assets/trees/broadleaf.png",
};

/** Preferir tiles reais quando o atlas de terreno carregar; tecla T alterna. */
export const VISUAL_REAL_PADRAO = true;

/**
 * Árvore e mata, 2D e 3D. Tamanho mundo = (px do PNG / TILE) × escala.
 * Cutout no passe opaco (sem soft-alpha).
 */
export const VEG_ALPHA_TEST = 0.12;
/** Cristal: leve vidro no passe transparente (poucas instâncias). */
export const VEG_CRISTAL_OPACIDADE = 0.62;
export const VEG_ARVORE_ESCALA = 1;
export const VEG_MATA_ESCALA = 0.75;
/** Só reescreve instanceMatrix se o yaw mudou mais que isto (rad). */
/** ~1.7° — abaixo disso o rewrite de milhares de matrizes CPU não vale o custo. */
export const VEG_YAW_EPS = 0.03;
/**
 * Balanço GPU (ventoVeg). forca = fração da altura do cartão no topo @ intensidade≈1;
 * tipPow >1 deixa o pé mais parado. Fase é independente da intensidade.
 */
export const VEG_VENTO_ARVORE = Object.freeze({ forca: 0.08, freq: 0.85, tipPow: 1.65 });
export const VEG_VENTO_MATA = Object.freeze({ forca: 0.16, freq: 1.35, tipPow: 1.35 });
export const VEG_VENTO_CLUMP = Object.freeze({ forca: 0.03, freq: 0.7, tipPow: 1.8 });

export const JOGADOR_FRAME = 64;
export const JOGADOR_ESCALA = 0.5;
/**
 * Quadro do jogador no mundo (voxels).
 * 64 × 0.5 / 16 = 2, o mesmo tile de 16px do overworld do Pokémon AI.
 * Árvore e detalhe já usam (px / TILE) × escala.
 */
export const ALTURA_SPRITE_JOGADOR = (JOGADOR_FRAME * JOGADOR_ESCALA) / TILE;

/**
 * Sheets processados.
 *
 * grass-on-dirt (3×4, GOD_COLS): chão com lip + cliff UNDER na row 3.
 * Topo = 4 quartos de borda (solo / faixa V/H). Sem IN_*; sem faixa lateral W/E.
 *
 * Legado 5×N (SHEET_COLS): floor band + cliff single/double.
 */
export const TILE_ART = 16;
/** Sheet legado Pokemon AI (5 colunas). */
export const SHEET_COLS = 5;
export const FLOOR_ROW_OFFSET = 3;
/** Sheet grass-on-dirt (3 colunas). */
export const GOD_COLS = 3;
export const GOD_OUT_NW = 0;
export const GOD_EDGE_N = 1;
export const GOD_OUT_NE = 2;
export const GOD_EDGE_W = 3;
export const GOD_CENTER = 4;
export const GOD_EDGE_E = 5;
export const GOD_OUT_SW = 6;
export const GOD_EDGE_S = 7;
export const GOD_OUT_SE = 8;
export const GOD_OUT_SW_UNDER = 9;
export const GOD_EDGE_S_UNDER = 10;
export const GOD_OUT_SE_UNDER = 11;

export const ROLE_OUT_NW = 0;
export const ROLE_EDGE_N = 1;
export const ROLE_OUT_NE = 2;
export const ROLE_IN_SE = 3;
export const ROLE_IN_SW = 4;
export const ROLE_EDGE_W = 5;
export const ROLE_CENTER = 6;
export const ROLE_EDGE_E = 7;
export const ROLE_OUT_SW = 10;
export const ROLE_EDGE_S = 11;
export const ROLE_OUT_SE = 12;
export const ROLE_IN_NE = 13;
export const ROLE_IN_NW = 14;
/** Legado double-cliff. */
export const ROLE_OUT_SW_UNDER = 15;
export const ROLE_EDGE_S_UNDER = 16;
export const ROLE_OUT_SE_UNDER = 17;
/** @deprecated */
export const ROLE_CLIFF_CENTER = ROLE_EDGE_S;

/** Voxel / mundo infinito. O patch demo só entra com ?demo=1. */
export const USAR_PATCH_DEMO =
  typeof location !== "undefined" && new URLSearchParams(location.search).has("demo");
export const CHUNK_XZ = 16;
export const CHUNK_Y = 64;
/** Folga acima do relevo (prédio / prop no pico). */
export const FOLGA_TETO_CHUNK = 4;
/** Teto canônico do heightfield (blocos). */
export const ALTURA_MAX_RELEVO = CHUNK_Y - FOLGA_TETO_CHUNK;

/** Clamp de altura de relevo → [1, ALTURA_MAX_RELEVO]. */
export function clampAltura(h) {
  const n = Math.round(Number(h) || 0);
  if (n < 1) return 1;
  if (n > ALTURA_MAX_RELEVO) return ALTURA_MAX_RELEVO;
  return n;
}
/** Disco de chunks em volta do jogador. 5 ≈ 80 blocos. */
export const RAIO_STREAM = 5;
export const RAIO_STREAM_MIN = 0;
export const RAIO_STREAM_MAX = 10;
/** Disco curto no bolso (casa/lab/hub) enquanto o outdoor fica ancorado. */
export const RAIO_STREAM_BOLSO = 3;
/** Disco externo da malha suave, em chunks. 0 desliga. Mid ring pra impostores entre stream e horizonte. */
export const RAIO_SUAVE = 0;
export const RAIO_SUAVE_MIN = 0;
export const RAIO_SUAVE_MAX = 20;
/** Distância entre vértices da malha suave, em blocos. */
export const PASSO_MALHA_SUAVE = 8;
/**
 * LOD horizonte terraced (estilo BOTW), em unidades de CHUNK_XZ.
 * 80 ≈ 1280 blocos de alcance. 0 desliga.
 */
export const RAIO_HORIZONTE = 0;
export const RAIO_HORIZONTE_MIN = 0;
export const RAIO_HORIZONTE_MAX = 160;
/** Célula da malha horizonte, em blocos (precisa dividir CHUNK_HORIZONTE). */
export const PASSO_HORIZONTE = 16;
/** Quantização de altura (blocos) para degraus. */
export const QUANT_ALTURA_HORIZONTE = 2;
/** Lado de um chunk de horizonte, em blocos. */
export const CHUNK_HORIZONTE = 128;
/** Blocos por repetição de tile no LOD horizonte (1 = mesmo tiling dos chunks detalhados). */
export const UV_ESCALA_HORIZONTE = 1;
/** Oceano do horizonte: 1 = mesmo tiling da água dos chunks detalhados. */
export const UV_ESCALA_MAR_HORIZONTE = 1;
/** Árvores billboard em todo o disco suave, fora dos chunks de bloco. */
export const IMPOSTOR_CAP = 256;
/** Clusters de floresta no anel horizonte (cards densos). */
export const CLUMP_HORIZONTE_CAP = 448;
export const SEED_MUNDO = 1337;
export const ALCANCE_EDICAO = 5;
/**
 * Colocar casa/móvel/cerca com o martelo (tiles). Maior que edição de bloco —
 * footprint de casa é grande e o player não precisa ficar em cima do site.
 */
/** Alcance horizontal pra bandeira / casas / móveis outdoor (metros). */
export const ALCANCE_CONSTRUIR = 48;
/** Cursor enxerga o chão com a câmera longe; editar continua no alcance curto. */
export const ALCANCE_MIRA = 320;
/** Chunks de malha 3D reconstruídos por frame (evita hitch de 200ms+ ao streamar). */
export const MESH_CHUNKS_POR_FRAME = 1;
/** Score: quanto menos, mais urgente. Boost grande = chunks na tela quase sempre primeiro. */
export const PRIORIDADE_BOOST_TELA = 40;
/** Peso do alinhamento com a direção prevista (0.5s/2s/8s). */
export const PRIORIDADE_PESO_DIR = 12;
/** Score acima disso + fora da tela + atrás → pode adiar se houver urgentes. */
export const PRIORIDADE_LIMIAR_ADIAR = 18;
/** Diferença de score pra preemptar fatia/malha em andamento. */
export const PRIORIDADE_LIMIAR_PREEMPT = 8;
/**
 * Inset do bevel só em voxels de borda de cliff (suaviza a aresta).
 * 0 = desliga; lados colados a sólido ficam flush.
 * `let` de propósito: a página de faces altera ao vivo e o mesher lê o valor na hora.
 */
export let TRONCO_INSET = 0.12;

export function definirTroncoInset(valor) {
  const n = Number(valor);
  if (!Number.isFinite(n)) return TRONCO_INSET;
  TRONCO_INSET = Math.max(0, Math.min(0.45, n));
  return TRONCO_INSET;
}
/** Raio (células) da grade de pathfinding em torno do centro. */
export const NAV_RAIO = 28;
/** Máx. pisos walkable por coluna no grafo de navegação. */
export const NAV_MAX_PISOS = 4;
/** Margem extra (células) no cull do terreno 2D. */
export const TERRENO_2D_MARGEM = 4;

/** Fade de cobertura 2D — tiles/props que desenham na frente do player. */
export const FADE_COBERTURA_ATIVO = false;
export const FADE_COBERTURA_ALPHA = 0.28;
/** Velocidade do lerp exponencial (1/s). */
export const FADE_COBERTURA_VEL = 10;
/**
 * Raio de visão (células de mundo) — janela circular onde o terreno
 * na frente do player fica transparente pra ele ver o que acontece.
 */
export const FADE_COBERTURA_RAIO = 8.6;
/** Meia-largura da query de peças em torno do player (células). */
export const FADE_COBERTURA_RAIO_X = 10;
/** Meia-altura da query (faces sul estendem na tela). */
export const FADE_COBERTURA_RAIO_Y = 20;
/**
 * Só fade se z da peça > z do player + isto.
 * 2 = cliffs de 1 e 2 degraus no chão do player ficam opacos.
 */
export const FADE_COBERTURA_DELTA_Z_MIN = 2;
/**
 * Sob teto (caverna/deck): fade só do teto/parede LOCAL (colunas sob a cabeça).
 * Exterior de cima fica opaco — sem X-ray do mundo acima.
 */
export const FADE_COBERTURA_SOB_TETO = true;
/** Cor de fundo na visão de caverna 2D (sem mundo exterior). */
export const CAVERNA_2D_FUNDO = "#07060a";

/**
 * Fade 3D de parede (santuario / caverna): dither em shader nas faces
 * entre a câmera e o jogador/party — sem transparent no chunk inteiro.
 */
export const FADE_PAREDE_INTERIOR_ATIVO = true;
/** Fração de pixels que permanece (screen-door). 0.22 ≈ bem legível. */
export const FADE_PAREDE_INTERIOR_ALPHA = 0.22;
/** Raio horizontal (células) em torno de cada foco. */
export const FADE_PAREDE_INTERIOR_RAIO = 7.2;
/** Só fade acima dos pés do foco + isto (chão fica opaco). */
export const FADE_PAREDE_INTERIOR_DELTA_Y = 0.45;
/** Máx. focos (jogador + party). */
export const FADE_PAREDE_INTERIOR_FOCOS = 4;

/**
 * Combate no overworld: "realtime" (BOTW) ou "chrono" (Paper Mario / Chrono Trigger).
 * A sidebar altera em runtime via `definirModoCombateCampo`.
 */
export const MODO_COMBATE_CAMPO = "chrono";

/** Knobs do modo Chrono (stomp / toque / volume da sessão). */
export const CHRONO = Object.freeze({
  /** Bounce vertical (células/s) ao stomp iniciar a batalha. */
  STOMP_BOUNCE_VZ: 5.2,
  /** Player precisa estar pelo menos isto acima do topo do mon. */
  STOMP_FOLGA_CABECA: 0.35,
  /** Altura estimada do mon (pés → cabeça) em células. */
  ALTURA_MON: 1.05,
  /** Debounce entre tentativas de contato (s). */
  CONTATO_COOLDOWN: 0.55,
  /** Folga extra na soma de raios pra bump player/party ↔ wild. */
  CONTATO_FOLGA: 0.08,
  /** Hostil começa a perseguir; luta só abre no contato corporal. */
  RAIO_PERSEGUIR: 16,
  /** Raio do volume suave da batalha in-place. */
  RAIO_VOLUME: 11,
  /** Jogador atrás da linha party (células além do slot aliado, no eixo −face). */
  TREINADOR_ATRAS: 3.5,
  /** Iframe do treinador após fuga (s). */
  FUGA_IFRAME: 1.4,
  /**
   * Câmera lateral (flanco natural do engate).
   * Distância no eixo perpendicular à linha de enfrentamento.
   */
  CAM_LADO: 8.4,
  CAM_ALTURA: 4.05,
  CAM_OLHAR_Y: 1.05,
  /** Empurra a câmera conforme a separação party↔foe. */
  CAM_LADO_POR_SEP: 0.3,
  /** Zoom relativo por beat (1 = framing base). */
  CAM_ZOOM_IMPACTO: 0.78,
  CAM_ZOOM_TIRO: 0.86,
  CAM_ZOOM_FOCO: 0.9,
  /** Blend de giro/posição na entrada e na saída da luta (1/s). */
  CAM_ENTRADA_LERP: 4.2,
  CAM_ENTRADA_DUR: 0.55,
  CAM_SAIDA_LERP: 5.0,
  /** Tempo máximo do retorno à órbita OW (s). */
  CAM_SAIDA_DUR: 0.7,
  /**
   * Inclinação dos cartões na luta (rad). 0 = ereto (90° ao chão);
   * OW usa BILLBOARD_INCLINACAO (−45°) pra câmera top-down.
   */
  BILLBOARD_INCLINACAO: 0,
  /**
   * Screen-door Chrono: detalhes entre câmera e lutadores ficam vazados
   * (cunha + disco por sprite). Interior/santuario usa FADE_PAREDE_INTERIOR_*.
   */
  FADE_ATIVO: true,
  /** Fade screen-door: fração de pixels que permanece (menor = mais transparente). */
  FADE_ALPHA: 0.22,
  /** Meia-largura na linha de luta (células). Cresce rumo à câmera. */
  FADE_MEIA_LARGURA: 4.2,
  /** Folga além das pontas party/foe ao longo da linha. */
  FADE_FOLGA_LINHA: 1.8,
  /** Chão baixo sob os pés fica opaco; folhas/troncos acima somem. */
  FADE_DELTA_Y: 0.35,
  /** Raio horizontal (células) em torno de cada lutador/treinador. */
  FADE_RAIO_FOCO: 5.5,
});

/**
 * Selvagens, party e combate. Números alinhados ao overworld de referência
 * (grama 0.14 / 2.5s / 4 ativos, desmaio 60s, aviso 7, agro 9).
 */
export const POKEMON = Object.freeze({
  CHANCE_GRAMA: 0.1,
  COOLDOWN_GRAMA: 3.2,
  /** Pisca e imunidade de alvo ao nascer um selvagem na grama (s). */
  GRACA_ENCONTRO: 2,
  /** Fração da velocidade do treinador durante essa graça. */
  MUL_VEL_GRACA: 0.25,
  MAX_GRAMA: 3,
  MAX_MORADORES: 10,
  LARES_POR_CHUNK: 1,
  RAIO_SIM: 42,
  RAIO_MANTER: 56,
  RAIO_MANTER_AGRO: 80,
  RAIO_LARES: 64,
  /** Faixa (blocos) antes do cull onde o selvagem some/aparece por opacity. */
  FADE_BANDA: 10,
  /** Segundos pra rampa de `_fadeVis` 0↔1. */
  FADE_DURACAO: 0.4,
  /** Distância mínima centro↔centro entre lares (núcleo ~5×5). */
  MIN_ESPACO_LARES: 20,
  /** Cada linha evolutiva não-lendária ganha pelo menos estes ninhos. */
  PISO_NINHOS: 3,
  MIN_ESPACO_GRAMA: 10,
  FOLGA_SPAWN: 14,
  RAIO_TERRITORIO: 10,
  RAIO_AVISO: 7,
  RAIO_AGRO: 9,
  RAIO_SOLTA: 13.5,
  /** Selvagem só mira o jogador se o party estiver a mais que isto × a dist. do jogador. */
  MULT_ALVO_JOGADOR: 2,
  ESPERA_MIN: 1.2,
  ESPERA_MAX: 3.8,
  RESPAWN: 60,
  RESPAWN_CAPTURA: 12,
  SHINY: 0.01,
  HOSTIL: 0.35,
  PARTY_MAX: 6,
  BOLAS: 999,
  RAIO_PICKUP: 1.5,
  PROJETEIS_MAX: 64,
  DROPS_MAX: 48,
  CACHE_ATLAS: 24,
  CACHE_RETRATO: 64,
  /** Ícones de minimapa (Pokemon AI gen/minimap) — LRU separado do retrato HUD. */
  CACHE_MINIMAP: 96,
  // Perseguir / luta / coleta = sprint do treinador (antes 4.2 < walk 5.4).
  VEL_AGRO: VELOCIDADE_SPRINT,
  VEL_ROAM: 1.45,
  // Packs em lares do overworld (paridade Pokemon AI). Grama / santuário ficam solo.
  PACK: Object.freeze({
    enabled: true,
    groupedFraction: 0.5,
    sizes: Object.freeze([2, 3]),
    memberRadiusMin: 2.0,
    memberRadiusMax: 3.2,
    memberClearance: 0.55,
    slotBack: 2.0,
    slotSide: 1.35,
    arriveRadius: 0.55,
    catchUpDistance: 2.4,
    memberPlaceAttempts: 64,
    alertPackOnAgro: true,
  }),
});
