# Wonder Garden 2.0 · RC2 · Селекция и Альманах

Для новой мастерской и гербария создано пять оригинальных иллюстраций встроенным генератором изображений. Направление задают сумеречная оранжерея, тёплое дерево, золото, плотная кремовая бумага и яркие ботанические образцы. Оба референса игрока использовались для визуального сравнения. Они не входят в пакет.

Исходники PNG находятся в рабочем каталоге `../WonderGardenV2/RC2/art/`. Для поставки Sharp нарезал и сжал слои с сохранением прозрачности. В `public/art/v2/` поставляются 16 файлов WebP общим объёмом 625 256 байт. Старая графика оставлена в исходном архиве проекта.

| Исходник | Файл WebP с префиксом rc2r- | Размер, px | Привязка |
| --- | --- | --- | --- |
| atelier, 1659×948 | atelier | 1440×823 | Задник оранжереи, верхний центр, стол начинается на 61% высоты |
| desk, 1672×941 | desk | 1140×642 | Фон под разворотом, нижняя часть стола в портретной мастерской |
| folio, 1684×934 | folio | 1360×754 | Разворот с центральным сгибом, на портретном экране доступна одна половина |
| sprites, 1254×1254 | dome | 272×400 | Первая ячейка, нижний центр, растение на высоте 19,2% от основания |
| sprites | vessel | 270×356 | Вторая ячейка, нижний центр, внутри виден результат только известной формулы |
| sprites | mystery | 187×222 | Третья ячейка, закрытая запись и скрытые родители |
| sprites | lens | 135×142 | Четвёртая ячейка, линза в фильтрах и на закладках |
| families, 1254×1254 | earth, solar, lunar, water, forest, crystal, fire, shadow, astral | 142×142 каждый | Печати семейств по строкам слева направо. Отображаются вместо портрета неизвестного вида и на первом уровне подсказки |

Для пейзажей atelier, desk и разворота folio использованы значения качества WebP 83, 76 и 80. Для листа sprites каждая четверть 627×627 обрезана по альфа-каналу с порогом 20 и уменьшена до требуемой высоты с качеством 86. Лист families нарезан квадратами по 401 px с левыми границами 11, 424, 841 и верхними границами 1, 411, 823, затем уменьшен с качеством 79.

Реальные растения, семена, редкости, сортировка, кнопки и подписи подставляются при отрисовке из модели. В интерфейсе также используются общие графические ресурсы RC2, включая рамки с девятисегментным масштабированием. Выбор фазы в гербарии меняет только иллюстрацию. Для невидимых родителей таблица не раскрывает названия и семейства без запроса игрока.

## Запросы к генератору

### `rc2r-atelier.png`

```text
An original illustrated background plate for Wonder Garden, a premium hand-painted fairytale gardening game. Wide 16:9 horizontal landscape 1792x1024. This is JUST the interior environment, NO interface, lettering, signage, text, buttons, people, animals, or foreground laboratory machines. The viewer faces the empty botanical experiment counter in a magical timber and brass conservatory. Huge arched glass panes occupy most of the back wall. Through them a glowing blue-lilac enchanted garden, a hazy line of pine trees and rose-pink fading sunlight, fireflies. Carved arched walnut rafters frame the corners, trailing ivy with purple blossoms. An amber lantern hangs high at far left, small glass alchemical sample bottles and flowering ferns flank the scene on wall shelves AT THE EDGES ONLY, warm light. Lower 32 percent is a wide perfectly empty polished honey-brown wooden work surface running the entire width, back edge absolutely level at 68 percent, front edge at 92 percent. Leave center 65 percent width clear and softly luminous behind future objects. Beautiful golden glancing reflections on the wood, lovely irregular wood grain. Rounded storybook shapes, clean edges, gouache, selective detail and painterly softness, visual depth, golden warm light contrasted with rich twilight violets, original illustrated mobile game concept art. No magic circles, no sparkles covering the scene, no books on work surface. Detailed at edges but uncluttered in the middle.
```

### `rc2r-desk.png`

```text
Create a wide landscape 16:9 full-bleed illustration for a warm enchanted botanical storybook game. Environmental background only, no lettering or interface. Perfectly top-down flat lay of a rich carved chestnut wooden writing desk, lit by lantern light from upper left and twilight blue moonlight from the right. LARGE CLEAR EMPTY CENTRAL 80% OF THE FRAME consisting ONLY of honey dark woodgrain with subtle reflection of warm light. Along extreme edges only, tastefully cropped by the frame, a brass lantern and three little violets in the upper left corner, ivy and curving stems upper right, inkwell with ochre feather at the bottom right corner, small cluster of pressed lavender and parchment scraps lower left, a magical dust mote here and there. No book, no scroll occupying the middle, no text, no charts, no frames. Premium stylized hand-painted game art, inviting cozy woodland fairytale, painterly soft yet precise contours, polished, richly detailed natural materials. Wide horizontal canvas.
```

### `rc2r-folio.png`

```text
A single isolated open botanical herbarium book prop illustrated for an enchanted woodland storybook gardening game. Transparent background. Wide aspect ratio 1.8:1. Orthographic perfectly straight TOP-DOWN view, bilateral symmetry, long edges strictly horizontal, no perspective distortion. The whole book fills 99% of the image with very little transparent margin outside. An antique deep moss-green leather binding, polished brass corner ornaments in the shape of leaves, gold tooled edge highlights, several fine layers of ivory page edges. Soft cream parchment two-page spread, gently rounded corners, a soft central binding crease exactly in center; one narrow dark green silk ribbon bookmark emerging from the top of the crease, decorated with a tiny golden leaf. A couple of tiny pressed purple flowers on the OUTERMOST corners. Both pages must be entirely blank and light warm creamy ivory, very subtle paper tooth. No writing, NO letters, NO decorative motifs inside pages, NO lines, no icons, no shadows of objects crossing pages. Empty usable space reaches within 5% of each edge. Hand-painted high-end casual fairy-tale game art, soft highlights and gorgeous natural materials, distinct silhouette and exquisite details. No background, object on alpha transparency.
```

### `rc2r-sprites.png`

```text
Transparent 2x2 sprite sheet of FOUR ISOLATED individual props for the same cozy fantasy alchemy garden game, evenly sized, square image 1536 by 1536, one prop centered per square quadrant with generous alpha gutters on all sides, nothing overlaps a quadrant. Top left: an EMPTY clear round-topped glass greenhouse bell jar with small ornate brass finial on top, standing on a low dark walnut and brass cylindrical pedestal with one green glowing leaf-shaped jewel in its base. The bell jar is very transparent, a delicate faint lavender tint and elegant white curved reflected window streaks along both sides, so later a plant can be placed inside; hollow interior. Top right: a matching whimsical brass hybridization machine with a large glowing round violet glass flask, swirling violet and gold potion, delicate gold filigree framing it, a tiny floating golden seed suspended inside; short spiral copper pipe connected to the stopper. Bottom left: an antique CLOSED burgundy book with a big gilt plant-shaped lock seal, green pressed leaf and purple violet tucked between its pages, viewed from slightly overhead at a 3/4 angle. Bottom right: a beautiful antique botanist's magnifying glass with lightly tinted clear lens over a small sprig of leaves and blue flowers. All four are appealing chunky, high quality illustrated fantasy game objects with clean painted contours, soft warm rim light from upper left, good silhouette. No letters, no text, NO question mark, no frame or grid lines, no backdrop or floor. All four silhouettes separate surrounded by real alpha transparency.
```

### `rc2r-families.png`

```text
Square asset sheet for an original cozy magical gardening game. A perfectly regular 3 x 3 grid of NINE small round botanical guild medallions with rich, glowing jewel-like enamel, antique gold outer leaf ornament and raised painterly golden edges. NO letters, NO numbers, NO labels, NO typography, no gridlines. Each is perfectly round, FRONT VIEW, separated and centered in its own evenly allotted square cell, generous gaps and outer margins, entire sheet transparent. Interior symbols HUGE and READABLE at 64px. Make each medallion unique. EXACTLY ONE per cell in this exact order. Row one left: a light green two-leaf sprout growing from russet soil, ochre amber background. Row one center: blazing radiant golden sun with pointed rays on orange. Row one right: a silver crescent moon on midnight blue. Row two left: one large pearlescent blue water drop over bright turquoise. Row two center: dark green oak tree against spring green. Row two right: brilliant cluster of icy sky blue quartz crystals on purple. Row three left: fire-red and orange flame against crimson enamel. Row three center: dark raven feather in violet smoke against deep plum. Row three right: large four-pointed radiant star against purple blue starlit nebula. Inspired by a premium fairytale mobile gardening game, painted gouache shadows, gilding and glossy vibrant colours, gorgeous beveled highlights. Deliberately chunky and unmistakable silhouettes, unified hand-painted finish, square canvas, real alpha outside each medal, no shadows or objects between cells. No words or faces.
```
