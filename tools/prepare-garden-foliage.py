"""Sample feathered clusters of leaves from the finished island texture."""
from pathlib import Path

import numpy as np
from PIL import Image

world = Path(__file__).resolve().parents[1] / "public/art/cozy-premium/world"
island = Image.open(world / "garden-flowering-island.webp").convert("RGBA")
for name, x, y, width, height in [
    ("west", 83, 229, 98, 68),
    ("north", 722, 107, 86, 62),
    ("south", 518, 694, 90, 58),
]:
    # The terrain image starts at y=72 on the original artboard.
    leaves = island.crop((x, y-72, x+width, y-72+height))
    v, u = np.indices((height, width))
    radius = np.hypot((2*u+1)/width-1, (2*v+1)/height-1)
    weight = np.clip((1-radius)/.38, 0, 1)
    alpha = np.asarray(leaves.getchannel("A")) * weight**2 * (3-2*weight)
    leaves.putalpha(Image.fromarray(alpha.astype("uint8")))
    leaves.save(world / f"garden-leaves-{name}.webp", lossless=True)
