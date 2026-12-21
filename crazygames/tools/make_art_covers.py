"""Builds the three CrazyGames cover sizes from one illustration plus the title band.

Usage: python crazygames/tools/make_art_covers.py <slug>
Reads crazygames/<slug>/covers/src/cover-landscape.png and writes
crazygames/<slug>/covers/cover-{1920x1080,800x1200,800x800}.png
"""
import sys
from pathlib import Path

from PIL import Image

from make_covers import SIZES, title_band

# Per game: title, font and a crop box (x, y, w, h) per size, in source pixels.
GAMES = {
    "checkmate-climb": {
        "title": "Checkmate Climb", "font": "georgiab.ttf",
        "crop": {"1920x1080": (0, 40, 1536, 864), "800x1200": (580, 0, 683, 1024), "800x800": (440, 0, 1024, 1024)},
    },
}


def main(slug: str) -> None:
    spec = GAMES[slug]
    covers = Path("crazygames") / slug / "covers"
    src = Image.open(covers / "src" / "cover-landscape.png").convert("RGB")
    for name, size in SIZES.items():
        x, y, cw, ch = spec["crop"][name]
        frame = src.crop((x, y, x + cw, y + ch)).resize(size, Image.LANCZOS)
        path = covers / f"cover-{name}.png"
        title_band(frame, spec["title"], spec["font"]).save(path, optimize=True)
        print(path, Image.open(path).size, f"{path.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main(sys.argv[1])
