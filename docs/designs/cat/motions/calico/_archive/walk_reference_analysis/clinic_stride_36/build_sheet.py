from pathlib import Path
from PIL import Image, ImageDraw

here = Path(__file__).resolve().parent
files = [here / f"{n:02d}.png" for n in range(1, 37)]
assert all(path.exists() for path in files)

def sheet(indices, columns, name):
    width, height, label = 320, 180, 21
    rows = (len(indices) + columns - 1) // columns
    result = Image.new("RGB", (columns * width, rows * (height + label)), "#242424")
    draw = ImageDraw.Draw(result)
    for slot, index in enumerate(indices):
        frame = Image.open(files[index - 1]).convert("RGB").resize((width, height))
        x = slot % columns * width
        y = slot // columns * (height + label)
        result.paste(frame, (x, y))
        draw.text((x + 7, y + height + 3), f"{index:02d}  {3.58 + (index - 1) / 29.97:.2f}s", fill="white")
    result.save(here / name, quality=94)

sheet(range(1, 37), 6, "all_36.jpg")
sheet(range(1, 37, 3), 4, "every_third.jpg")

