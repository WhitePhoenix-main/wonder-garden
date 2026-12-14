# Wonder Garden 2.0 · Арт рынка, сумки, питомника и Листика

Для переработки RC2 использован встроенный ImageGen. Художественные ориентиры — предоставленные изображения питомника 06.21 и главного меню Alpha 10. У каждого объекта свой исходный PNG в `../WonderGardenV2/RC2/art/`. В игру входят только WebP в `public/art/v2/`. Для экспорта применён Sharp с сохранением пропорций. У колбы и деревянной вывески сохранён альфа-канал. Исходники исключены из игровых архивов.

| Файл в поставке | Размер | Байт | Качество WebP |
| --- | ---: | ---: | ---: |
| rc2t-greenhouse.webp | 1440 × 810 | 293980 | 82 |
| rc2t-dome.webp | 280 × 398 | 44078 | 92 |
| rc2t-market.webp | 1440 × 810 | 339104 | 79 |
| rc2t-helper.webp | 1440 × 810 | 214856 | 80 |
| rc2t-pantry.webp | 1440 × 810 | 233222 | 78 |
| rc2t-sign.webp | 400 × 94 | 16802 | 92 |
| **Всего** | | **1142042** | |

В колбах используются игровые спрайты видов из `plants/`. Когда производство закрыто, у трёх иллюстраций стоит замок II. После открытия кнопки показывают фактические грядки. Таймер, заполнение шкалы, режим, урожай, запас семян и часы офлайн рассчитываются из состояния игры. Визуальный пример из референса с ручным вводом числа циклов заменён показом времени до следующего сбора и условий повторного роста по §7 GDD. Портреты жителей и миниатюры уровней теплицы сохранены из библиотеки проекта.

## Запросы для генерации

### rc2t-greenhouse.png

`transparent_background=false`

Use case: stylized-concept. An original production-ready scenery backdrop for a fantasy gardening game. Full landscape panorama 16:9 horizontal edge to edge, straight ahead from inside a magical glass conservatory at violet sunset. Professionally painted high-budget casual adventure game art with vibrant gouache and polished dimensional rendering. A row of large, tall arched stained glass windows spans the wall, their upper curves draped with flowering lavender wisteria, warm mahogany joists and golden filigree. Through the windows a dreamy deep blue forest, lavender sky streaked with pink and distant amber fireflies. Delicate antique brass lanterns hang on either side, warm glow on old timber. Flowering pots, potion shelves, ribbons of green leaves piled high at extreme sides. Across lower quarter, an empty clean polished wooden workbench top in warm honey tones extending across the full width of the image, its varnished front lip near the bottom edge. Keep unobstructed space in middle of counter for game sprites to be added later. Strong silhouette, luminous edges, rich violet and gold, cohesive soft lighting. Beautiful and inviting. No writing or signage. No text. No glass domes on counter. No humans. No UI, no logo, no border.

### rc2t-dome.png

`transparent_background=true`

Use case: stylized-concept. Create a SINGLE game sprite on a truly TRANSPARENT canvas in PORTRAIT orientation for a magical fantasy gardening game. A beautiful ornate tabletop mini greenhouse bell jar in front view, symmetrical, straight-on at eye level. Empty broad near-spherical glass cloche with vertical lower sides. It has a tiny polished brass filigree cap with a glowing chartreuse leaf gem, and a thick golden rim around the bottom where it sits on a carved walnut wood base with brass ornaments. The base occupies the bottom third of the object, a short pedestal with two brass feet, curving gold trim and a broad DARK blank mahogany front panel for overlaying a status later. Inside cloche at bottom a bed of green moss littered with glimmering warm golden magic dust. Leave center inside the glass entirely clear and empty with dark translucent blue tint so a large plant sprite can be placed there later. Strong white, sky blue and golden glass highlights on edges with real transparency in center. Cute premium mobile casual RPG item art, beautiful painterly detail, jewel colors, high contrast, readable stylized volumes, handpainted, bold polished contours, gold and bronze, magical cozy atmosphere. Whole single jar isolated with margin, no cropping, no floor, no shadow outside object, no text, no numbers, no lettering, no background. No plants growing inside.

### rc2t-market.png

`transparent_background=false`

Use case: stylized-concept. Landscape panorama 16:9 full-bleed original environment for a polished whimsical fantasy gardening game. At the cozy outdoor produce market at golden hour, looking across a wide empty wooden stall counter toward a vibrant flower-lined village square. Weathered rose and cream striped scalloped canopy hangs across the very top with leafy garlands, a pair of warm honey-colored oil lanterns hanging from timber beams, sheer gold sunlight through the gaps. Lavish heaps of ripe strawberries, plump blueberries and sunflowers on the very edges to left and right in baskets, jars, hanging dried herbs. Middle distance cottage shops and flower boxes, luminous deep lavender and gold sky and sunbeams through ancient trees. Warm wooden counter surface across bottom third left open in middle. Clean sculpted shapes with fine hand-painted details, polished premium storybook adventure game art, strong jewel tones, a sense of wonder, golden rim light. No lettering, no people, no interface, no writing or signage, no watermarks, no frame.

### rc2t-helper.png

`transparent_background=false`

Use case: illustration-story. Wide full-bleed horizontal 16:9 key art for an original fantasy gardening game. Enchanting magical cottage garden in lavender sunset light, vibrant hand-painted storybook quality. Hero in LEFT THIRD center is an adorable little tawny brown bear cub forest gardener in a leaf-green hooded cloak shaped like oak leaves, warm gentle brown eyes, tiny smile, round visible bear ears, golden acorn clasp and leather satchel. He proudly holds a round wicker basket brimming with fresh strawberries, framed by huge violet bellflowers, honey-colored lights, daisies and glowing fireflies. His face is centered around x=30%, y=41%. Make him large and charming. Ivy-framed glass greenhouse, woody path winding among raised vegetable beds toward a dreamy village with lit windows and rose-colored clouds in the distance. Right half is background only, receding in soft focus so we can overlay UI later. Rich dimensional painterly shadows, amber golden rimlight, stylized readable forms, highly polished premium cozy casual game art. Not photo. No text, no logos, no signs, no UI, no border.

### rc2t-pantry.png

`transparent_background=false`

Use case: stylized-concept. Widescreen 16:9 original hand-painted environment art, straight-on inside the magical garden keeper's cozy pantry at dusk, premium polished fantasy gardening game. A round arched stained glass window overlooking a lavender orchard illuminates rich honey-colored timber. Exquisite carved old wooden shelves lined with neatly arranged seed packets tied with twine, fruit preserves, bottles in jewel colors and jars of dried flowers. A warm lantern and a large brown leather satchel embroidered with an emerald leaf on a worn wooden counter on the far LEFT of the frame. Hanging lavender and ivy on the top edge, sunflower blossoms and berry baskets at the sides. Pleasantly balanced composition with slightly subdued middle area for future interface overlays. Warm and welcoming, charming storybook shapes and saturated color, rich painterly detail, golden rim light and bloom. No characters, no readable text or writing, no signage, no UI or logo, no border.

### rc2t-sign.png

`transparent_background=true`

Use case: stylized-concept. A beautiful BLANK wooden hanging nameplate game UI sprite on true transparent background, isolated and fully visible, extra wide landscape 3:1 aspect ratio. Straight-on perfectly frontal and symmetrical. Long, slightly curved rectangular walnut wood plank with gently arched top and rounded corners, glowing gold brass filigree trim, small sculpted green ivy leaves and a few luminous purple five-petal flowers growing over the corners at both ends. Rich dark chestnut wood grain. The middle 70% of the width must be empty and clean dark timber for future text overlay, no emblems or metal bits in the middle. Premium polished fantasy casual game illustration, warm gold edges, jewel colors, high quality painted bevels and highlights, magical fairy tale florist. No chains or ropes, no posts. Zero lettering, no typography or icons, no words. Single object centered with narrow margin fully in frame. No shadow or background.
