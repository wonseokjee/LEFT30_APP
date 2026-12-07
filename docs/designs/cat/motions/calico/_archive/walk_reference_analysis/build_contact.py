from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
for variant in ("extended", "crouched"):
    files = sorted((HERE / f"{variant}_stride").glob("*.png"))
    assert len(files) == 12
    sheet = Image.new("RGB", (4 * 352, 3 * 196), "#252525")
    draw = ImageDraw.Draw(sheet)
    for index, file in enumerate(files):
        x, y = (index % 4) * 352, (index // 4) * 196
        sheet.paste(Image.open(file).convert("RGB"), (x, y))
        draw.text((x + 8, y + 174), f"{4.0 + index * 0.25:.2f} s", fill="white")
    sheet.save(HERE / f"{variant}_stride_contact.jpg", quality=95)

files = sorted((HERE / "clinic_stride").glob("*.png"))
assert len(files) == 11
sheet = Image.new("RGB", (3 * 640, 4 * 285), "#252525")
draw = ImageDraw.Draw(sheet)
for index, file in enumerate(files):
    x, y = (index % 3) * 640, (index // 3) * 285
    sheet.paste(Image.open(file).convert("RGB"), (x, y))
    draw.text((x + 8, y + 263), f"{3.58 + index / 12:.2f} s", fill="white")
sheet.save(HERE / "clinic_stride_contact.jpg", quality=94)
