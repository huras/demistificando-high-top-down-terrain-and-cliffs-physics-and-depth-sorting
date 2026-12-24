import * as THREE from "three";

/**
 * Cor do billboard como se o cartão olhasse para a luz (sol ou lua),
 * sem depender do yaw da câmera. O cartão que projeta sombra usa o mesmo
 * yaw — não o da câmera.
 */

const PI = Math.PI;
const normalSol = new THREE.Vector3(0, 1, 0);
const uNormalSol = { value: normalSol };
const direta = new THREE.Color(0.55, 0.5, 0.45);
const indireta = new THREE.Color(0.35, 0.32, 0.3);
const _dir = new THREE.Vector3();
const _cor = new THREE.Color();
const _out = new THREE.Color();
const _ind = new THREE.Color();

/**
 * MeshBasic não passa por needsLights — o renderer nunca liga
 * directionalShadowMap/Matrix. Compartilhamos o mapa do sol à mão.
 */
const _matrizSombraBasica = new THREE.Matrix4();
const _sombraDirBasica = {
  shadowIntensity: 1,
  shadowBias: 0,
  shadowNormalBias: 0,
  shadowRadius: 1,
  shadowMapSize: new THREE.Vector2(1, 1),
};
export const uniformsSombraBasica = {
  directionalShadowMap: { value: [null] },
  directionalShadowMatrix: { value: [_matrizSombraBasica] },
  directionalLightShadows: { value: [_sombraDirBasica] },
};

function sincronizarSombraBasicaSol(sol) {
  const sh = sol?.shadow;
  if (!sol?.castShadow || !sh?.map?.texture) {
    uniformsSombraBasica.directionalShadowMap.value[0] = null;
    return;
  }
  uniformsSombraBasica.directionalShadowMap.value[0] = sh.map.texture;
  _matrizSombraBasica.copy(sh.matrix);
  _sombraDirBasica.shadowIntensity = sh.intensity ?? 1;
  _sombraDirBasica.shadowBias = sh.bias;
  _sombraDirBasica.shadowNormalBias = sh.normalBias;
  _sombraDirBasica.shadowRadius = sh.radius;
  _sombraDirBasica.shadowMapSize.copy(sh.mapSize);
}

function direcaoDaLuz(luz, destino) {
  destino.copy(luz.position).sub(luz.target.position);
  if (destino.lengthSq() < 1e-8) destino.set(0, 1, 0);
  else destino.normalize();
  return destino;
}

function somarDireta(luz, ndot) {
  if (!luz || ndot <= 0) return;
  direta.add(_cor.copy(luz.color).multiplyScalar(luz.intensity * ndot));
}

/** Chamado depois que o céu posiciona sol, fill e rim. */
export function atualizarLuzBillboard({ sol, ambient, hemi, fill, rim }) {
  if (sol) direcaoDaLuz(sol, normalSol);
  sincronizarSombraBasicaSol(sol);

  indireta.set(0, 0, 0);
  if (ambient) {
    indireta.add(_cor.copy(ambient.color).multiplyScalar(ambient.intensity));
  }
  if (hemi) {
    const t = normalSol.y * 0.5 + 0.5;
    _cor.copy(hemi.groundColor).lerp(hemi.color, t).multiplyScalar(hemi.intensity);
    indireta.add(_cor);
  }

  direta.set(0, 0, 0);
  somarDireta(sol, 1);
  if (fill) somarDireta(fill, Math.max(0, normalSol.dot(direcaoDaLuz(fill, _dir))));
  if (rim) somarDireta(rim, Math.max(0, normalSol.dot(direcaoDaLuz(rim, _dir))));

  direta.multiplyScalar(1 / PI);
  indireta.multiplyScalar(1 / PI);
}

/** Yaw do cartão de sombra: plano de frente para o sol, igual a olhar pra ele. */
export function yawCartaoSol() {
  return Math.atan2(normalSol.x, normalSol.z);
}

/**
 * Folga extra do proxy longe da luz (acne no pé da coluna).
 * A anti-auto-sombra de verdade é amostrar sombra na coluna do pivô
 * (cartão câmera ≠ caster sol) — ver sombraColunaBillboard.
 */
export const OFFSET_CASTER_SOL = 0.12;

export function offsetCasterSol(objeto3d, metros = OFFSET_CASTER_SOL) {
  if (!objeto3d) return;
  objeto3d.position.addScaledVector(normalSol, -metros);
}

/**
 * Sprite sem luz de cena (personagem): mesma cor que o cartão virado pro sol,
 * com a sombra de nuvem no mesmo peso do terreno.
 */
export function aplicarCorSprite(material, corBase, sombraNuvem, luzExtra) {
  const s = Math.max(0, Math.min(1, sombraNuvem ?? 1));
  const pesoIndireta = 1 - (1 - s) * 0.42;
  _out.copy(direta).multiplyScalar(s);
  _ind.copy(indireta).multiplyScalar(pesoIndireta);
  _out.add(_ind).multiply(corBase);
  if (luzExtra) {
    const pico = Math.max(luzExtra.r, luzExtra.g, luzExtra.b);
    if (pico > 0.001) {
      const clarear = Math.min(1.05, pico * 6.5);
      const inv = 1 / pico;
      _out.r += clarear * (0.72 + 0.28 * luzExtra.r * inv);
      _out.g += clarear * (0.72 + 0.28 * luzExtra.g * inv);
      _out.b += clarear * (0.72 + 0.28 * luzExtra.b * inv);
      _out.r = Math.min(_out.r, 1.35);
      _out.g = Math.min(_out.g, 1.35);
      _out.b = Math.min(_out.b, 1.35);
    }
  }
  material.color.copy(_out);
}

/**
 * Bias mínimo em view-Z pra vencer o piso sem furar cliff/prédio.
 * Folga grande (ex. 1.5) faz o cartão desenhar por cima do sólido.
 */
export const FOLGA_CHAO = 0.08;
/**
 * Empate no mesmo pé: o personagem ganha por um fio.
 */
export const FOLGA_ATOR = 0.08;
/** Decal horizontal no chão ainda pode pedir folga alta (moldeChao). */
export const FOLGA_CHAO_DECAL = 1.5;
/**
 * Desempate só PARA A CÂmera (nunca afasta): preferência 0..1 pelo NDC do pé
 * (esquerda + mais baixo na tela) vira extra em view-Z sobre a folga.
 * Bias no depth buffer enterrou cartões no terreno (árvore some, sombra fica).
 * Escala leve com distância pra não morrer na projeção longe.
 */
export const DESEMPATE_PREF = 0.035;
export const DESEMPATE_POR_DIST = 0.04;
export const DESEMPATE_DIST_TETO = 2.2;
/**
 * Details lado a lado (mesma depth de root + billboard) z-fightam na GPU.
 * Checkerboard no tile (x+z): +bias ou 0 — só aproxima, nunca afasta.
 * Cobre terraço de ninho (vizinhos em X e em Z no mesmo plano).
 */
export const DESEMPATE_COLUNA = 0.05;

const VERT_COLUNA = `
varying vec3 vPivoWorldColuna;
varying vec3 vFragWorldColuna;
varying vec3 vNormalCartaoColuna;
`;

/**
 * XZ do pivô (pé) + Y do fragmento — sort high-top-down com oclusão por altura.
 * Y nunca abaixo do pé: no tilt o cartão enterra a base e o chão ganhava o depth
 * (cristais, pedras, berry trees mostrando grama no retângulo inferior).
 *
 * Depth no fragment: interpolar gl_FragDepth no quad contaminava o pé com a
 * cabeça (cartão alto / pivô longe da base — ex. Pokémon em PIVO_Y=0.75),
 * e o ator ganhava da raiz da árvore mesmo atrás dela.
 *
 * Desempate: só aproxima o cartão preferido (esquerda / baixo na tela);
 * nunca reduz a folga — evita sumir no terreno.
 * Paridade checkerboard (details/veg): tiles vizinhos não empatam no root.
 */
function calcColunaVert() {
  return `
{
  vec4 localPivo = vec4(0.0, 0.0, 0.0, 1.0);
  vec4 localFrag = vec4(transformed, 1.0);
  vec4 localNormal = vec4(0.0, 0.0, 1.0, 0.0);
  #ifdef USE_BATCHING
    localPivo = batchingMatrix * localPivo;
    localFrag = batchingMatrix * localFrag;
    localNormal = batchingMatrix * localNormal;
  #endif
  #ifdef USE_INSTANCING
    localPivo = instanceMatrix * localPivo;
    localFrag = instanceMatrix * localFrag;
    localNormal = instanceMatrix * localNormal;
  #endif
  vec4 pivoWorld = modelMatrix * localPivo;
  vec4 fragWorld = modelMatrix * localFrag;
  vPivoWorldColuna = pivoWorld.xyz;
  vFragWorldColuna = fragWorld.xyz;
  vNormalCartaoColuna = (modelMatrix * localNormal).xyz;
}
`;
}

function calcColunaFrag(folgaTxt, prefTxt, porDistTxt, tetoTxt, colunaTxt) {
  const biasColuna =
    colunaTxt && colunaTxt !== "0.0"
      ? `float paridadeColuna = mod(
    floor(vPivoWorldColuna.x + 1e-4) + floor(vPivoWorldColuna.z + 1e-4),
    2.0
  );
  colunaVista.z += paridadeColuna * ${colunaTxt};`
      : "";
  return `
{
  // Y onde o raio da câmera cruza o plano do cartão sem vento. O vento tira o
  // vértice do plano; com o Y dele, árvores na mesma fileira trocavam de ordem
  // linha a linha. No plano parado, cartões coplanares empatam exato e o
  // desempate decide sempre igual.
  float yPlanoColuna = vFragWorldColuna.y;
  vec3 raioColuna = vFragWorldColuna - cameraPosition;
  float denColuna = dot(raioColuna, vNormalCartaoColuna);
  if (abs(denColuna) > 1e-6) {
    float tColuna = dot(vPivoWorldColuna - cameraPosition, vNormalCartaoColuna) / denColuna;
    yPlanoColuna = cameraPosition.y + raioColuna.y * clamp(tColuna, 0.5, 2.0);
  }
  float yColuna = max(yPlanoColuna, vPivoWorldColuna.y);
  vec3 colunaWorld = vec3(vPivoWorldColuna.x, yColuna, vPivoWorldColuna.z);
  vec4 colunaVista = viewMatrix * vec4(colunaWorld, 1.0);
  vec4 peVista = viewMatrix * vec4(vPivoWorldColuna, 1.0);
  vec4 peClip = projectionMatrix * peVista;
  float invW = 1.0 / max(abs(peClip.w), 1e-6);
  float telaX = peClip.x * invW;
  float telaY = peClip.y * invW;
  float pref = clamp(0.5 - 0.5 * telaX - 0.5 * telaY, 0.0, 1.0);
  float escalaDist = clamp((-peVista.z) * ${porDistTxt}, 1.0, ${tetoTxt});
  colunaVista.z += ${folgaTxt} + pref * ${prefTxt} * escalaDist;
  ${biasColuna}
  vec4 colunaClip = projectionMatrix * colunaVista;
  gl_FragDepth = colunaClip.z / colunaClip.w * 0.5 + 0.5;
}
`;
}

function profundidadeColuna(shader, folgaTxt, prefTxt, porDistTxt, tetoTxt, colunaTxt = "0.0") {
  if (shader.vertexShader.includes("vPivoWorldColuna")) return;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${VERT_COLUNA}`)
    .replace("#include <project_vertex>", `#include <project_vertex>\n${calcColunaVert()}`);
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>\nuniform mat4 projectionMatrix;\n${VERT_COLUNA}`,
    )
    .replace(
      "#include <dithering_fragment>",
      `#include <dithering_fragment>\n${calcColunaFrag(folgaTxt, prefTxt, porDistTxt, tetoTxt, colunaTxt)}`,
    );
}

/**
 * Shadow map no plano do caster (vertical, de frente pro sol, no pivô), não no
 * cartão câmera. Visível billboarda com a câmera; o caster fica de frente pro
 * sol — amostrar worldPosition do cartão auto-escurece.
 */
const SHADOWMAP_COLUNA = `
#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = uNormalSol;
	vec4 shadowWorldPosition;
	vec4 localPivoSombra = vec4( 0.0, 0.0, 0.0, 1.0 );
	vec4 localFragSombra = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		localPivoSombra = batchingMatrix * localPivoSombra;
		localFragSombra = batchingMatrix * localFragSombra;
	#endif
	#ifdef USE_INSTANCING
		localPivoSombra = instanceMatrix * localPivoSombra;
		localFragSombra = instanceMatrix * localFragSombra;
	#endif
	vec3 pivoSombraW = ( modelMatrix * localPivoSombra ).xyz;
	vec3 fragSombraW = ( modelMatrix * localFragSombra ).xyz;
	// Achata no plano do caster (vertical, de frente pro sol, passando no pivô).
	// Só a coluna do pivô fazia a linha inteira do cartão ler o mesmo texel:
	// a borda serrilhada da árvore vizinha virava faixas horizontais.
	vec3 pSombraColuna = vec3( fragSombraW.x, max( fragSombraW.y, pivoSombraW.y ), fragSombraW.z );
	float solHorizLen = length( uNormalSol.xz );
	if ( solHorizLen > 1e-3 ) {
		vec2 nPlanoSol = uNormalSol.xz / solHorizLen;
		pSombraColuna.xz -= nPlanoSol * dot( pSombraColuna.xz - pivoSombraW.xz, nPlanoSol );
	} else {
		pSombraColuna.xz = pivoSombraW.xz;
	}
	vec4 worldPositionColunaSombra = vec4( pSombraColuna, 1.0 );
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPositionColunaSombra + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPositionColunaSombra + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPositionColunaSombra;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif
`;

function sombraColunaBillboard(shader) {
  if (!shader.vertexShader.includes("#include <shadowmap_vertex>")) return;
  if (shader.vertexShader.includes("worldPositionColunaSombra")) return;
  if (!shader.vertexShader.includes("uniform vec3 uNormalSol")) {
    shader.vertexShader = `uniform vec3 uNormalSol;\n${shader.vertexShader}`;
  }
  shader.vertexShader = shader.vertexShader.replace(
    "#include <shadowmap_vertex>",
    SHADOWMAP_COLUNA,
  );
}

/**
 * MeshBasic (atores) não tem shadow map no shader do Three.
 * Injeta pars + coluna + máscara; piso ~0.52 pra não zerar ambiente.
 */
const PISO_SOMBRA_BASICA = "0.52";

function receberSombraBasica(shader) {
  if (shader.fragmentShader.includes("sombraBasicaColuna")) return;
  // Liga o mapa do sol — Basic não recebe esses uniforms do WebGLLights.
  shader.uniforms.directionalShadowMap = uniformsSombraBasica.directionalShadowMap;
  shader.uniforms.directionalShadowMatrix = uniformsSombraBasica.directionalShadowMatrix;
  shader.uniforms.directionalLightShadows = uniformsSombraBasica.directionalLightShadows;
  if (!shader.vertexShader.includes("#include <shadowmap_pars_vertex>") &&
      !shader.vertexShader.includes("vDirectionalShadowCoord")) {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\n#include <shadowmap_pars_vertex>`,
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>\n#include <shadowmap_vertex>`,
      );
  }
  sombraColunaBillboard(shader);
  // MeshBasic não traz <packing>; sem unpackRGBAToDepth o programa não compila
  // (entidades somem). Standard já inclui packing antes do shadowmap.
  if (!shader.fragmentShader.includes("getShadowMask")) {
    const packing = shader.fragmentShader.includes("#include <packing>")
      ? ""
      : "#include <packing>\n";
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>\nuniform bool receiveShadow;\n${packing}#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>`,
    );
  }
  const ancora = "vec3 outgoingLight = reflectedLight.indirectDiffuse;";
  if (!shader.fragmentShader.includes(ancora)) return;
  shader.fragmentShader = shader.fragmentShader.replace(
    ancora,
    `${ancora}
/* sombraBasicaColuna */
#ifdef USE_SHADOWMAP
	outgoingLight *= mix( ${PISO_SOMBRA_BASICA}, 1.0, getShadowMask() );
#endif`,
  );
}

/**
 * Sprite THREE.Sprite: sem `transformed` de mesh — depth no pivô com folga baixa.
 * Preferir malha + aplicarLuzBillboard (coluna) quando possível.
 */
const MARCA_PROFUNDIDADE_SPRITE = Symbol("profundidadeSprite");

export function aplicarProfundidadeSprite(material) {
  if (!material || material[MARCA_PROFUNDIDADE_SPRITE]) return material;
  material[MARCA_PROFUNDIDADE_SPRITE] = true;
  if (!material.userData) material.userData = {};
  material.userData.profundidadeSprite = true;

  const anterior = material.onBeforeCompile;
  const chaveAnterior = material.customProgramCacheKey;
  const folga = (FOLGA_CHAO + FOLGA_ATOR).toFixed(2);
  const decl = "varying float vProfundidadeColuna;";
  material.onBeforeCompile = (shader, renderer) => {
    if (anterior) anterior.call(material, shader, renderer);
    if (shader.vertexShader.includes("vProfundidadeColuna")) return;
    const ancora = "vec4 mvPosition = modelViewMatrix[ 3 ];";
    if (!shader.vertexShader.includes(ancora)) return;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${decl}`)
      .replace(
        ancora,
        `${ancora}
{
  vec4 pivoVista = mvPosition;
  pivoVista.z += ${folga};
  vec4 pivoClip = projectionMatrix * pivoVista;
  vProfundidadeColuna = pivoClip.z / pivoClip.w * 0.5 + 0.5;
}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${decl}`)
      .replace(
        "#include <fog_fragment>",
        "#include <fog_fragment>\ngl_FragDepth = vProfundidadeColuna;",
      );
  };
  material.customProgramCacheKey = function chavePivoSprite() {
    const base = typeof chaveAnterior === "function" ? chaveAnterior.call(this) : "";
    return `${base}|coluna-sprite|${folga}`;
  };
  return material;
}

/**
 * Volume 3D: cada fragmento usa o XZ dele no plano do chão do modelo.
 * Folga baixa pra não furar o personagem / paredes vizinhas.
 */
const MARCA_PROFUNDIDADE_VOLUME = Symbol("profundidadeVolume");

export function aplicarProfundidadeVolume(material, baseLocalY, folgaPivo = FOLGA_CHAO) {
  if (!material || material[MARCA_PROFUNDIDADE_VOLUME]) return material;
  material[MARCA_PROFUNDIDADE_VOLUME] = true;
  if (!material.userData) material.userData = {};
  const yNum = Number(baseLocalY);
  const folgaNum = Number(folgaPivo);
  material.userData.profundidadeVolume = true;
  material.userData.profundidadeVolumeY = yNum;
  material.userData.profundidadeVolumeFolga = folgaNum;

  const anterior = material.onBeforeCompile;
  const chaveAnterior = material.customProgramCacheKey;
  const y = yNum.toFixed(4);
  const folga = folgaNum.toFixed(2);
  const decl = "varying float vProfundidadeVolume;";
  const calc = `
{
  vec4 ancoraLocal = vec4(transformed.x, ${y}, transformed.z, 1.0);
  #ifdef USE_BATCHING
    ancoraLocal = batchingMatrix * ancoraLocal;
  #endif
  #ifdef USE_INSTANCING
    ancoraLocal = instanceMatrix * ancoraLocal;
  #endif
  vec4 ancoraVista = modelViewMatrix * ancoraLocal;
  ancoraVista.z += ${folga};
  vec4 ancoraClip = projectionMatrix * ancoraVista;
  vProfundidadeVolume = ancoraClip.z / ancoraClip.w * 0.5 + 0.5;
}
`;

  material.onBeforeCompile = (shader, renderer) => {
    if (anterior) anterior.call(material, shader, renderer);
    if (shader.vertexShader.includes("vProfundidadeVolume")) return;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${decl}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${calc}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${decl}`)
      .replace(
        "#include <dithering_fragment>",
        "#include <dithering_fragment>\ngl_FragDepth = vProfundidadeVolume;",
      );
  };
  material.customProgramCacheKey = function chaveVolume() {
    const base = typeof chaveAnterior === "function" ? chaveAnterior.call(this) : "";
    return `${base}|volume-chao|inst|${y}|${folga}`;
  };
  return material;
}

/**
 * Luz billboard + profundidade em coluna (XZ do pé, Y do fragmento).
 * Cliffs/prédios com depth real voltam a ocluir cabeça/torso.
 */
const MARCA_LUZ_BILLBOARD = Symbol("luzBillboard");

export function aplicarLuzBillboard(material, folgaPivo = FOLGA_CHAO, opts = null) {
  if (!material || material[MARCA_LUZ_BILLBOARD]) return material;
  material[MARCA_LUZ_BILLBOARD] = true;
  if (!material.userData) material.userData = {};
  material.userData.luzBillboard = true;

  const folgaTxt = Number(folgaPivo).toFixed(2);
  const prefTxt = Number(DESEMPATE_PREF).toFixed(4);
  const porDistTxt = Number(DESEMPATE_POR_DIST).toFixed(4);
  const tetoTxt = Number(DESEMPATE_DIST_TETO).toFixed(2);
  const desempateColuna = opts?.desempateColuna === true;
  const colunaTxt = desempateColuna ? Number(DESEMPATE_COLUNA).toFixed(4) : "0.0";
  const anterior = material.onBeforeCompile;
  const chaveAnterior = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    if (anterior) anterior.call(material, shader, renderer);
    shader.uniforms.uNormalSol = uNormalSol;
    if (!shader.fragmentShader.includes("uniform vec3 uNormalSol")) {
      shader.fragmentShader = `uniform vec3 uNormalSol;\n${shader.fragmentShader}`;
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      "#include <normal_fragment_maps>\nnormal = normalize( mat3( viewMatrix ) * uNormalSol );",
    );
    profundidadeColuna(shader, folgaTxt, prefTxt, porDistTxt, tetoTxt, colunaTxt);
    if (material.isMeshBasicMaterial) receberSombraBasica(shader);
    else sombraColunaBillboard(shader);
  };
  material.customProgramCacheKey = function chaveLuzBillboard() {
    const base = typeof chaveAnterior === "function" ? chaveAnterior.call(this) : "";
    const basica = material.isMeshBasicMaterial ? "|sombra-basica-sol" : "";
    const colunaTag = desempateColuna ? `|desempate-coluna|${colunaTxt}` : "";
    return `${base}|luz-billboard|coluna|sombra-coluna${basica}|pe-clamp-frag|desempate-pref|${folgaTxt}|${prefTxt}|${porDistTxt}|${tetoTxt}${colunaTag}`;
  };
  return material;
}
