import sys
from pathlib import Path
from PIL import Image

FOLDER = Path(sys.argv[1])
OUTPUT = Path(__file__).resolve().parent.parent / "public" / "chars"
OUTLINE = (26, 20, 24)


def clean(image):
    alpha = image.getchannel("A")
    solid = alpha.point(lambda value: 255 if value > 250 else 0)
    color = Image.new("RGB", image.size, OUTLINE)
    color.paste(image.convert("RGB"), mask=solid)
    color.putalpha(alpha)
    return color


for name in sys.argv[2:]:
    sheet = Image.new("RGBA", (1536, 1536), (*OUTLINE, 0))
    redrawn = FOLDER / f"{name}-sheet.png"
    poses = clean(Image.open(redrawn).convert("RGBA")) if redrawn.exists() else Image.open(FOLDER / f"{name}.webp").convert("RGBA")
    sheet.paste(poses, (0, 0))
    for column, face in enumerate(["rest", "talk"]):
        sheet.paste(clean(Image.open(FOLDER / f"{name}-{face}.png").convert("RGBA")), (column * 512, 1024))
    target = OUTPUT / f"{name}.webp"
    sheet.save(target, lossless=True, exact=True, method=6)
    print(name, target.stat().st_size // 1024, "KB")
