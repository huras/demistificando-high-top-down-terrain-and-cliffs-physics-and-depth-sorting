# Billboards no 3D

Sprites no modo 3D são cartões. Props e atores usam a mesma técnica de pivô elevado (high top-down).

Núcleo: [`js/render/3d/billboard/`](../js/render/3d/billboard/)

## Técnica (pivô elevado + DZ)

A arte é high top-down: o **centro do chão do objeto na pintura não é o pixel de baixo**.

1. Posição mundo `(x, chão, z)` = centro onde o objeto deve aparecer.
2. Na textura, `pivotX/pivotY` marca o **centro da base na arte** (cruz no editor).
3. Esse ponto vira a origem da geo. O cartão gira no YXZ em torno dele (yaw + `BILLBOARD_INCLINACAO`).
4. O Y sobe com `(opacoY - pivotY) * altura * cos(inclinacao)` pra o último pixel **opaco** cair no chão (padding transparente do PNG não conta).
5. **dz** empurra o cartão no +Z local (pra frente do billboard), pra o pivô elevado projetar certo apesar da perspectiva da arte.
6. Depth continua achatado no pivô (`FOLGA_PIVO`).

Diagrama mental: linha azul vertical no centro mundo → pivô; cartão vermelho inclinado; base toca o chão à frente.

Editor de props: [`pivos-props.html`](../pivos-props.html)  
- Esquerda 2D: marca o centro na arte (dx/dy).  
- Direita 3D: billboard **fixo** (+Z); câmera de órbita **independente** pra estudar o efeito.  
- Slider **dz**.

Editor de atores: [`pivos.html`](../pivos.html) → `assets/pokemon/pivos.json`.

## Profundidade em coluna (depth sort)

Código: `profundidadeColuna` em [`luzBillboard.js`](../js/render/3d/ceu/luzBillboard.js) (entra via `aplicarLuzBillboard`).

O cartão é um plano virado pra câmera, mas o z-buffer precisa ordenar como se o objeto fosse um **volume em pé no pivô**. Então o fragment escreve `gl_FragDepth` de um ponto “coluna”:

- **XZ = pivô** (pé do objeto), não o XZ do fragmento;
- **Y = altura do fragmento**, nunca abaixo do pé (`max(y, pivo.y)`). Senão a base do cartão inclinado enterra e o chão ganha;
- `FOLGA_CHAO` puxa um pouco pra câmera (vence o piso sem furar cliff/prédio);
- **desempate**: `pref` (esquerda/baixo na tela pelo NDC do pé) e, na grama/detalhe, paridade xadrez do tile (`DESEMPATE_COLUNA`). Só aproxima, nunca afasta.

### Y no plano parado (não no vértice com vento)

**Sintoma:** duas árvores lado a lado na mesma fileira, com o vento balançando, mostram **riscos horizontais** onde se cruzam: linhas da árvore de trás aparecem por cima da da frente e mudam a cada frame.

**Causa:** na mesma fileira os dois cartões são **coplanares** (mesmo yaw/inclinação, pivôs na mesma profundidade de vista), então a profundidade-coluna dos dois empata. A única diferença deveria ser o desempate `pref`, que é estável. Mas o vento (`ventoVeg.js`) desloca o vértice também **pra fora do plano** (`ez`). No mesmo pixel, cada árvore entrega um Y ligeiramente diferente, e esse ruído (≫ `pref`) decide o z-test **linha a linha**.

**Solução:** o Y da coluna é o ponto onde o **raio câmera → fragmento cruza o plano original do cartão** (pelo pivô, normal = eixo local +Z da instância):

```glsl
vec3 raio = vFragWorld - cameraPosition;
float t = dot(vPivoWorld - cameraPosition, vNormalCartao) / dot(raio, vNormalCartao);
float y = cameraPosition.y + raio.y * clamp(t, 0.5, 2.0); // clamp: cartão de quina
```

Cartões coplanares passam a dar exatamente o mesmo ponto → empate exato → o `pref` decide sempre igual. O vento continua mexendo a imagem; só não mexe mais na ordem.

Regra geral: **chave de ordenação não pode depender de deformação de animação**. Calcule a profundidade na geometria de repouso.

## Sombra do sol no cartão

Código: `SHADOWMAP_COLUNA` / `sombraColunaBillboard` em [`luzBillboard.js`](../js/render/3d/ceu/luzBillboard.js); casters em [`vegetacaoBillboard3d.js`](../js/render/3d/vegetacaoBillboard3d.js).

Cada objeto tem **dois cartões**: o visível (virado pra câmera, `receiveShadow`) e o **caster** (`veg-sombra-*`, virado pro sol via `yawCartaoSol()`, `castShadow`, `colorWrite:false`, recuado `OFFSET_CASTER_SOL` e com `polygonOffset` no depth). Se o visível amostrasse a sombra na própria posição, metade dele ficaria atrás do próprio caster e se auto-escureceria.

### Amostrar no plano do caster (não só na coluna do pivô)

**Sintoma:** árvore ao lado de outra (vizinha do lado do sol) ganha **faixas horizontais claras/escuras** atravessando a copa inteira.

**Causa:** a versão antiga amostrava o shadow map na **coluna do pivô** (XZ do pé, Y do fragmento). Toda a linha do cartão lia o mesmo texel. Quando a sombra da vizinha cruzava essa linha vertical, a borda serrilhada das camadas da copa dela virava faixa de largura total.

**Solução:** manter o deslocamento lateral do fragmento, mas **achatar no plano do caster** (vertical, pelo pivô, normal = direção horizontal do sol):

```glsl
vec3 p = vec3(frag.x, max(frag.y, pivo.y), frag.z);
vec2 n = normalize(uNormalSol.xz);
p.xz -= n * dot(p.xz - pivo.xz, n);   // sol a pino: cai pra coluna do pivô
```

O ponto fica em cima do próprio caster (a folga do `OFFSET_CASTER_SOL` + `polygonOffset` evita auto-sombra), e a sombra da vizinha chega com o **formato 2D** dela.

Consequência visual: árvore colada numa mais alta do lado do sol pode ficar quase toda na sombra. É fisicamente coerente; se ficar pesado, atenuar só sombra entre cartões.

### Como diferenciar os dois bugs

Ambos dão “listras horizontais”. Dê zoom (crop nearest-neighbor do screenshot):

- **listras com a cor/textura da árvore de trás**, que piscam com o vento → profundidade (seção acima);
- **listras de escurecimento** sobre a textura da própria árvore, estáveis → amostragem de sombra.

## Sombra de malhas importadas (prédios)

Em [`edificiosCidade.js`](../js/render/3d/edificiosCidade.js), `ajustarMaterial` usa `shadowSide: THREE.DoubleSide`.

Com `side: FrontSide` e `shadowSide: null`, o three.js rasteriza no shadow map **só as faces de trás**. Telhado de modelo HGSS é casca sem face de baixo, então não projetava sombra: no chão aparecia só o contorno das paredes, com o miolo vazio. A mesma regra vale pros casters de billboard (`matSombra.shadowSide = DoubleSide`).

Comparação lado a lado: [`predios.html`](../predios.html), opção “Sombra pelos dois lados”.

## Ordem no frame

Em [`cenario3d.js`](../js/render/3d/cenario3d.js): luz → vegetação/prédios/FX com `(yaw, inclinacao)` → personagem/Pokémon com o mesmo par → render.
