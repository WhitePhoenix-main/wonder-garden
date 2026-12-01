"""Build the Wonder Garden UI font from the bundled Onest variable font.

Requires fontTools 4.61.1. Run from the repository root.
The output and the original are distributed under the accompanying SIL OFL.
"""

from array import array
from hashlib import sha256
from math import hypot
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates
from fontTools.ttLib.tables.ttProgram import Program

FONT_DIR = Path("public/art/cozy-premium/fonts")
SOURCE_HASH = "966c5c29b4755da84b6854d5c21dd4eaa2420225d0e9874de602de176d4a9f31"

# Radii in the original 1000-unit em. Preserve the narrower counters at light weights.
RADII = {
    "Н": 25, "Р": 20, "а": 21, "г": 27, "д": 22, "и": 23,
    "к": 20, "л": 20, "н": 22, "р": 22, "т": 24, "ь": 20, "я": 22,
}
# Width and bend of contours relative to their optical bounds.
WIDTHS = {"а": 1.025, "д": 1.025, "к": .975, "с": .945, "я": .98}
BOWS = {"а": -.065, "с": -.055}
RISE = {"Н": -.065, "Р": -.13, "г": -.11, "д": .065, "е": -.065, "н": -.065, "т": -.09, "я": -.065}

# The references slope the cut faces of these terminals. Move the neighbouring
# quadratic controls with the endpoints to keep the transition into the bowl.
TERMINALS = {
    "а": {18: -4, 19: -6, 20: 27, 21: 15},
    "е": {24: 4, 25: 6, 26: -32, 27: -17},
    "с": {11: 26, 12: 43, 13: -7, 14: -6, 26: 6, 27: 7, 28: -43, 29: -26},
}


def corner_indices(points, ends, flags, radius):
    if not radius:
        return set()
    selected = set()
    for first, end in zip([0, *[i + 1 for i in ends]], ends):
        for i in range(first, end + 1):
            previous = end if i == first else i - 1
            following = first if i == end else i + 1
            if not all(flags[j] & 1 for j in (previous, i, following)):
                continue
            x, y = points[i]
            ax, ay = points[previous][0] - x, points[previous][1] - y
            bx, by = points[following][0] - x, points[following][1] - y
            lengths = hypot(ax, ay) * hypot(bx, by)
            if lengths and abs(ax * bx + ay * by) / lengths < .72:
                selected.add(i)
    return selected


def toward(point, neighbour, radius):
    x, y = point
    dx, dy = neighbour[0] - x, neighbour[1] - y
    span = hypot(dx, dy)
    fraction = min(radius / span, .36) if span else 0
    return (round(x + fraction * dx), round(y + fraction * dy))


def reshape(letter, coords, ends, flags, corners):
    xs, ys = zip(*coords)
    center = (min(xs) + max(xs)) / 2
    upper, lower = max(ys), min(ys)
    height = upper - lower
    points = []
    for i, (x, y) in enumerate(coords):
        row = (upper - y) / height
        x = center + (x - center) * WIDTHS.get(letter, 1) * (1 + BOWS.get(letter, 0) * 4 * row * (1 - row))
        y -= RISE.get(letter, 0) * height * row * (1 - row)
        y += TERMINALS.get(letter, {}).get(i, 0)
        if letter == "д" and y < 0:
            y *= .88
        points.append((round(x), round(y)))

    result, contour_ends, contour_flags = [], [], []
    for first, end in zip([0, *[i + 1 for i in ends]], ends):
        for i in range(first, end + 1):
            p = points[i]
            if i in corners:
                previous = points[end if i == first else i - 1]
                following = points[first if i == end else i + 1]
                result.extend((toward(p, previous, RADII[letter]), p, toward(p, following, RADII[letter])))
                contour_flags.extend((1, 0, 1))
            else:
                result.append(p)
                contour_flags.append(flags[i])
        contour_ends.append(len(result) - 1)
    return GlyphCoordinates(result), contour_ends, array("B", contour_flags)


def build():
    source = FONT_DIR / "Onest.ttf"
    if sha256(source.read_bytes()).hexdigest() != SOURCE_HASH:
        raise ValueError("The point indices are calibrated for the bundled Onest source.")
    font = TTFont(source, recalcTimestamp=False)
    glyphs = font["glyf"]
    cmap = font.getBestCmap()
    hmtx = font["hmtx"].metrics
    latin = {cmap[code] for code in range(65, 123) if code in cmap}

    for letter in dict.fromkeys((*RADII, *WIDTHS, *BOWS, *RISE, *TERMINALS)):
        name = cmap[ord(letter)]
        glyph = glyphs[name]
        if name in latin or glyph.isComposite():
            raise ValueError(f"Expected a dedicated Cyrillic outline for {letter}")
        coordinates, _ = glyphs._getCoordinatesAndControls(name, hmtx, None)
        ends, flags = glyph.endPtsOfContours[:], glyph.flags[:]
        original = coordinates[:-4]
        corners = corner_indices(original, ends, flags, RADII.get(letter, 0))
        replacement, new_ends, new_flags = reshape(letter, original, ends, flags, corners)

        for variation in font["gvar"].variations[name]:
            variation.calcInferredDeltas(coordinates, ends)
            delta = variation.coordinates
            instance = GlyphCoordinates(original) + GlyphCoordinates(delta[:-4])
            instance_shape, _, _ = reshape(letter, instance, ends, flags, corners)
            variation.coordinates = [*list(instance_shape - replacement), *delta[-4:]]

        advance, bearing = hmtx[name]
        left_phantom = glyph.xMin - bearing
        glyph.coordinates = replacement
        glyph.endPtsOfContours = new_ends
        glyph.flags = new_flags
        glyph.program = Program()
        glyph.recalcBounds(glyphs)
        hmtx[name] = (advance, glyph.xMin - left_phantom)

    for record in font["name"].names:
        if record.nameID in (1, 3, 4, 6, 16, 21, 25) or record.nameID >= 256:
            record.string = (record.toUnicode()
                .replace("Onest ", "Wonder Garden UI ")
                .replace("Onest-", "WonderGardenUI-")
                .replace("Onest:", "Wonder Garden UI:")
                .replace("Onest", "Wonder Garden UI"))
    # The PostScript prefix and IDs must remain space-free.
    for record in font["name"].names:
        if record.nameID in (6, 25):
            record.string = record.toUnicode().replace(" ", "")
    font.save(FONT_DIR / "WonderGardenUI.ttf")


if __name__ == "__main__":
    build()
