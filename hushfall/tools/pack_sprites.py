import sys
from pathlib import Path
from PIL import Image

OUTPUT = Path(__file__).resolve().parent.parent.parent / "public" / "hushfall" / "chars"
OUTLINE = (26, 20, 24)

for path in sorted(Path(sys.argv[1]).glob("*.png")):
    image = Image.open(path).convert("RGBA")
    alpha = image.getchannel("A")
    solid = alpha.point(lambda value: 255 if value > 250 else 0)
    color = Image.new("RGB", image.size, OUTLINE)
    color.paste(image.convert("RGB"), mask=solid)
    color.putalpha(alpha)
    target = OUTPUT / f"{path.stem}.webp"
    color.save(target, lossless=True, exact=True, method=6)
    boxes = [alpha.crop((x * 512, y * 512, x * 512 + 512, y * 512 + 512)).getbbox() for y in range(2) for x in range(3)]
    print(path.stem, target.stat().st_size // 1024, "KB", boxes)
