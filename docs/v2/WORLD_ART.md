# Сумеречный сад · графика игрового мира RC2

15 декабря 2026 года. Семь исходных иллюстраций созданы инструментом ImageGen в этой сессии. Внешний CLI и ключ разработчика не использовались. Ориентиром для среды и зданий послужил приложенный игроком коллаж с четырьмя вариантами главного меню. Для Листика использована новая обложка `evening.png`. Коллаж, экраны и надписи не встраиваются в сцену.

Исходники находятся в `../WonderGardenV2/RC2/art/`. Для загрузки в Phaser подготовлены 25 файлов в `public/art/v2/`, всего 1 212 118 байт. Это суммарный размер файлов для всех ориентаций и состояний. При первом входе загружается только нужная часть набора. Префикс всех имён в правой колонке — `rc2w-`, расширение — `.webp`.

| Исходник | Ассеты по порядку слева направо, сверху вниз |
|---|---|
| rc2w-meadow.png | meadow |
| rc2w-grove.png | grove |
| rc2w-homes.png | market, lab, nursery, arch |
| rc2w-renovated.png | market-2, lab-2, nursery-2, ruin |
| rc2w-beds.png | bed-1, bed-2, bed-3, bed-4, bed-5, bed-wild |
| rc2w-thickets.png | log, rock, vine, stump, lupine, rose |
| rc2w-leafy.png | leafy0, leafy1, leafy2 |

Готовые атласы разделены и сжаты в WebP с сохранением альфа-канала через Sharp. Длинная сторона фона составляет 1 440 пикселей, зданий 380, Листика 360, грядок 270 и растений окружения 246. Долина и Лес сохраняют свои пары фонов `m3-valley`, `m3-portrait`, `wood`, `wood-tall`. Каталог выращиваемых растений, редкостей и украшений используется совместно с остальными экранами.

В `src/v2/world/garden.ts` здания меняются с прогрессом. Улучшенный прилавок появляется после восьми заказов, в лаборатории IV возникает телескоп, а в питомнике IV стеклянный купол и глицинии. Запертая оранжерея становится действующей при первом восстановлении. По мере расчистки пять типов зарослей сменяются грядками с обрамлением своего уровня. Пятна света и контактные тени используют по одной общей текстуре. Анимации мимики Листика, светлячков и фонарей можно отключить в настройках.

## Промпты

### Сумеречный сад, основной фон

Входное изображение — прикреплённый пользователем коллаж с меню и садом.

```text
Use case: style-transfer. Adapt this attached reference collage of garden screen designs into one new landscape 16:9 edge-to-edge illustration for the playfield of the same game. Keep the distinctive hand-painted storybook atmosphere, Twilight valley, warm rich palette, chunky brushwork, flower colors, dusk light and the stepping-stone path. Repaint the entire scene from an elevated three-quarter angle. Remove ALL interface elements, text, bear, banners, buildings, stalls, arches, gardens and beds. A SINGLE contiguous environment fills this one image. Top 24 percent: soft layer of distant plum and blue woodland over a breathtaking luminous coral-lilac sunset valley, soft gold near horizon, dreamy long curling pink cloud wisps. Overhead framing leaves. The CENTER is a VERY LARGE mostly empty open clearing of gently brushed glowing yellow-green grass, suitable for placing game objects later, uninterrupted across x=16%–80% and y=24%–94%. The green meadow should be bright, smooth, fine painterly texture and gentle pools of golden light, no flowers or rocks within the central clearing. RIGHT SIDE: a curved footpath of big flat peachy irregular stepping stones leads from the bottom right corner up along the right edge of the clearing toward the hills on the upper right, fully contained in the rightmost fifth of the image. Frame the scene with majestic old tree trunks on BOTH extreme sides and leafy deep indigo branches overhead, individual large luminous lilac lupines, clusters of purple, peach and white wildflowers, tiny gold fireflies and mossy rocks in deep cool shade in the four corners, a single welcoming golden lantern dangling on the left. Vivid clean, tender and lush, high-end fairy-tale casual game environment, designed focal lighting, lovely varied chunky gouache brushwork, crisp edges, no noise. No people, NO labels or typography, NO grid, no plots or buildings.
```

### Сумеречный сад, портретный фон

Входное изображение — rc2w-meadow.png.

```text
Use case: style-transfer. This supplied image is the approved horizontal garden of a magical farming game. Recompose it as an edge-to-edge VERTICAL portrait mobile phone wallpaper 9:16. Same rich hand painted look and colors, same dreamy coral lilac and amber sunset leading to hazy distant plum trees behind a wide empty grass clearing. Tall portrait frame. Leave ample open space across the entire frame width in the middle half, it is the game play area. A magical woodland arch with a gold lantern, dark violet branches, and emerald leaves frame the TOP corners; sunset sky at the very top fifth. Thin treeline and rolling distant hills at a horizon one fifth from the top. BRIGHT VAST EMPTY FIELD OF SMOOTH golden-green GRASS fills the image from 22% to 90% down the page, wide until both edges, quiet golden light pooling on the lawn. A narrow, curved footpath of beautiful warm sandstone stepping stones enters at the very bottom right corner and recedes obliquely to the extreme right edge. All large flowers, lupines, tiny white daisies and glowing fireflies belong only on the outermost margins and in the two bottom foreground corners. Do not cover the clearing with flowers or path. Same lush painted gouache detail, brushwork, vivid color and warm bright glowing dusk storybook atmosphere. No interface, no lettering, no characters, no structures, no plots or buildings. Plain meadow ready for game play.
```

### Базовые здания и арка

Входное изображение — прикреплённый пользователем коллаж с меню и садом.

```text
Use case: style-transfer. Adapt this attached reference collage of garden screen designs into one new high-resolution square texture atlas. Four separate original hand-painted game buildings on clean TRANSPARENT BACKGROUND, arranged as 2 columns and 2 rows, one building per quadrant centered in its own cell with CLEAR transparent gutters between ALL four objects, never touching. Buildings only. Capture the distinctive amber lantern glow, gorgeous plum-blue shadows and chunky painterly flower and leaf clusters of this garden, as at late dusk. Coherent three-quarter view: all four buildings are compact and comfortable, facing the viewer and seen slightly from above, showing a little side wall and most of the front. Aim for wide squat storybook proportions. Dramatic warm glowing highlights against deep walnut wood and dusky plum stone, soft painted edges with crisp readable large shapes, high-end fairy-tale casual game. Top left: beautiful gardener's open-front fruit stall with a charming curved coral pink and cream striped awning, plump farm crates displaying glossy red and golden apples, purple grapes, crates and a brass lantern. Top right: a very cozy alchemist's stone cottage with a curved deep plum shingle roof, stone chimney, luminous round arched door, bright glowing pink magical flask suspended above the door, glowing magical potion bottles on a table. Bottom left: gorgeous glass domed conservatory with metal teal-green and brass ribs, visible glowing interior with lush green plants, arched wooden door and flower pots. Bottom right: welcoming travel gateway arch of carved wood covered in a profusion of blush roses, fresh green leaves and two warm hanging lanterns. Opening in the arch is completely transparent. Tiny tufts and flowers only at the foot of each building. Keep entire buildings uncropped within their cells with ample breathing space for exact slicing. No terrain, NO UI, NO text, NO labels, NO typography, NO frames, NO characters, NO collage of screens, NO grid lines, no background.
```

### Состояния зданий

Входное изображение — rc2w-homes.png.

```text
Use case: precise-object-edit. This is a set of four game buildings from a magical farming game. Preserve the same hand-painted storybook quality, colors, size, angles, lighting, readability, poses, warm dusk lantern glow, spacing and transparent cutout background. Make exactly 4 corresponding new building sprites on the same square canvas, a 2 by 2 grid. Evolve the TOP LEFT fruit stall into the grand upgraded market in the same footprint, with a larger striped awning, leaf and berry crest, elaborate bunting, two hanging lanterns, generous baskets of produce. Evolve the TOP RIGHT alchemist lab into a grand little wizard academy, with curved purple shingled gables, extra small turret, brass astronomical telescope, crest with mysterious glowing violet flask. Keep the arched door welcoming and visible. Evolve the BOTTOM LEFT glass conservatory into a magnificent purple glass dome, gold ribs and hanging wisteria like the prettiest grand palace greenhouse, gold ornamented roof finial. Replace the BOTTOM RIGHT travel arch with a SMALL old overgrown abandoned broken-down greenhouse ruin waiting to be restored; it should be a recognizable quaint round greenhouse with cracked old glass panes, hanging moss, a locked door, broken wooden shutters and cool blue moonlight instead of lights inside. All four sprites are independent, separate, fully visible, uncropped, aligned in two rows of two with clear transparent gutters between ALL objects, no overlapping. Nothing else. NO text, NO labels, NO typography, NO grid lines, no background. True transparent alpha. No people, no ground or scenery.
```

### Грядки

Входное изображение — rc2w-homes.png.

```text
Use case: style-transfer. Use the same rich painterly dusk atmosphere, magical storybook style and picture-book textures of the supplied architectural sprites to draw another new game sprite atlas, this time containing ONLY small low garden plots with rounded corners. Arrange SIX separate sprites on transparent background in a regular grid of exactly TWO columns by THREE rows. Each row has two equal footprints, all 6 sprites have the same angle and size. Leave clear transparent gutters between sprites and around every side, with objects fully contained in their cell. Three-quarter view from above at roughly 35 degrees and looking straight on. Each plot looks like a short, wide raised rectangular garden bed, twice as wide as it is high, with horizontal front edge and low chunky detailed rim. The entire middle of beds 1–5 MUST be unobstructed empty dark warm tilled soil with tiny uneven clods, softly glowing in the golden hour light, generous space for planting. Corner decorations very restrained and small so soil is 80% of area. Row 1 left: rustic honey-brown timber log edging and a few tiny daisies at a corner. Row 1 right: smoother rich chestnut wood rim, solid brass nails and corner wraps. Row 2 left: low dressed warm reddish brick stone border with gold engraved clasps. Row 2 right: low violet purple crystal-inlaid stone rim with tiny touches of leafy vines and golden brass corner caps. Row 3 left: luxurious golden rim inlaid with blue emerald gemstones at corners and an ornate little leaf motif in front. Row 3 right: special UNCLAIMED PLOT represented by an untouched low tangle of muted green grassy weeds, weeds, mossy rocks and a fallen branch FEW low leaves NO manmade edge, same low rectangular patch footprint, natural, no soil center. ALL plots separate, no shadows extending between sprites. No buildings, no crops, no pots, no markings or lettering, no icons or locks. NO labels, NO text, NO background.
```

### Заросли и край деревни

Входное изображение — rc2w-beds.png.

```text
Use case: precise-object-edit. Make a new tile set for a garden game by replacing the wooden raised beds of this wide atlas with six low natural vegetation patches for a meadow. Keep the SAME 2-column 3-row sheet, dimensions and perspective as these plots. All six should be about 2.5 times as wide as high. Separate objects with clear transparent gutters between sprites, and transparent background. No text. All seen from the same three-quarter angle from slightly above. Brushy warm rich painterly storybook style, late afternoon colors. First row left: thick moss covering a small fallen log lying in a low patch of weeds and ferns. First row right: a scattered group of moss-coated rocks in a low patch of wild green weeds with a few small cream white flowers. Second row left: a patch of tangled dark vines and foliage, little pieces of branches and burgundy leaves on a low mossy carpet of wild meadow. Second row right: a tangle of green thorny overgrowth and tiny reddish mushrooms around a low tree stump on a mossy grass patch. First two rows are the overgrown wildwood patches before the player has cleared space, they are subdued slightly darker olive tones than the colorful last row. Third row left: lush clump of pretty tall lilac lupines blooming in yellow-green foliage with clusters of tiny white daisies around some mossy rocks. Third row right: beautiful low garden hedge with fluffy pink roses, yellow wildflowers and blue hydrangeas with dark green leaves. Vary silhouettes. Keep individual sprites contained within their 2 x 3 cells, including margins. NO manmade structures, no borders, no wood planks, no boxes, no signs, no letters, no garden bed edging, no icons or locks. Transparent background. Delicate fine hand painted quality.
```

### Три выражения Листика

Входное изображение — evening.png.

```text
Use case: precise-object-edit. Make an animation sprite atlas of the original bear mascot from the supplied image. Preserve his precise recognizable design, lovely plump proportions, two tiny leaves sprouting from his hood, honey-brown fur, fluffy ears, gold two-leaf clasp, embroidered green hooded cape, cross-body brown leather satchel with embroidered leaves, warm glowing brass lantern held in his right paw (viewer LEFT), inviting sundown rimlighting and storybook quality. Wide horizontal image about 2.5:1 aspect ratio. TRANSPARENT background only. Three SEPARATE complete full-body views in a SINGLE horizontal row occupying exactly 3 equal cells, each pose equally tall, both feet on the SAME BASELINE, from leaf tips to toes visible. The bear is facing forward, smiling warmly, lantern raised at viewer left, relaxed free arm by his side. We want an idle expression animation of the SAME character in the SAME body stance. LEFT pose: friendly open shiny brown eyes and gentle closed-mouth smile. MIDDLE pose: same stance and open eyes, joyful open-mouthed smile. RIGHT pose: same pose and happy closed eyes, laughing with mouth open like the original picture. Keep the lantern and paws and all limbs in approximately identical positions, only expression changes. Cozy, beautifully detailed gouache shapes, crisp and readable. Outer contour fully visible, clean transparent margins around all 3 animals. No grass, no ground shadow, no scene, no other objects, no text, no frames, no grid lines, no background. Exactly three isolated bears separated by fully transparent vertical gutters. No cropping.
```
