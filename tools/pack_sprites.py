import sys
from pathlib import Path
from PIL import Image

SOURCE = Path(sys.argv[1])
OUTPUT = Path(__file__).resolve().parent.parent / "public" / "pets"
CELL = 256
ROOM = 244
GROUND = 5
POSES = ["idle", "walk1", "walk2", "jump", "happy", "sad", "rest", "talk"]
PETS = {
    "flowetchi": ("Furawatchi/IDFlowertchi", ["Neutral2", "Walk", "Walk2", "Happy2", "Happy", "Sad", "Sleep", "Side"], []),
    "gozarutchi": ("Gozarutchi/IDGozarutchi", ["Neutral2", "Walk", "Walk2", "Happy2", "Happy", "Sad", "Sleep", "Pleading"], []),
    "kuchipatchi": ("Kuchipatchi/IDKuchipatchi", ["Neutral2", "Walk", "Walk2", "Shocked", "Happy", "Sad", "Sleep", "Side"], ["idle", "jump", "happy", "sad", "rest", "talk"]),
    "mamekitty": ("Mame Kitty/MameKitty", ["Sit", "Walk", "Walk2", "Shock", "Happy", "Sad", "Sleep", "Blush"], POSES),
    "mametchi": ("Mametchi/IDMametchi", ["Neutral2", "Walk", "Walk2", "Jump", "Happy", "Sad", "Sleep", "Side"], []),
    "memetchi": ("Memetchi/IDMemetchi", ["Neutral2", "Walk", "Walk2", "SideHappy", "Happy", "Sad", "Sleep", "Side"], []),
    "mimitchi": ("Mimitchi/IDMimitchi", ["Side", "Walk", "Walk2", "Up", "Happy", "Sad", "Sit", "Annoyed"], []),
}
INSTEAD = {"MameKittySit": "Mame Kitty", "IDMimitchiWalk2": "IdMimitchiWalk2"}


def cut(path):
    image = Image.open(path).convert("RGBA")
    image.putalpha(image.getchannel("A").point(lambda value: 255 if value > 127 else 0))
    return image.crop(image.getbbox())


for name, (start, files, turned) in PETS.items():
    pictures = []
    for pose, file in zip(POSES, files):
        path = SOURCE / f"{start}{file}.png"
        picture = cut(path.with_stem(INSTEAD.get(path.stem, path.stem)))
        pictures.append(picture.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if pose in turned else picture)
    scale = min(ROOM // max(max(picture.size) for picture in pictures), 8)
    sheet = Image.new("RGBA", (CELL * 3, CELL * 3))
    for i, picture in enumerate(pictures):
        big = picture.resize((picture.width * scale, picture.height * scale), Image.Resampling.NEAREST)
        sheet.paste(big, (i % 3 * CELL + (CELL - big.width) // 2, i // 3 * CELL + CELL - GROUND - big.height))
    target = OUTPUT / f"{name}.webp"
    sheet.save(target, lossless=True, method=6)
    print(name, f"x{scale}", target.stat().st_size, "bytes")
