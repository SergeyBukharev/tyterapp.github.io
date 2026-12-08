"""Render the Tyter share clip and its poster. Needs Pillow and imageio-ffmpeg."""

from functools import lru_cache
from math import cos, pi
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "public" / "brand"
WIDTH, HEIGHT, FPS, SECONDS = 1200, 630, 24, 7


@lru_cache
def font(size, weight, charset="cyrillic"):
    if charset == "mono":
        return ImageFont.truetype(ROOT / "public" / "fonts" / "Cousine-Regular.ttf", size)
    face = ImageFont.truetype(BRAND / "fonts" / f"manrope-{charset}-wght-normal.woff2", size)
    face.set_variation_by_axes([weight])
    return face


def interpolate(start, end, progress):
    progress = max(0, min(1, progress))
    ease = 0.5 - 0.5 * cos(pi * progress)
    return round(start + (end - start) * ease)


def background():
    canvas = Image.new("RGB", (WIDTH, HEIGHT))
    canvas.putdata([
        tuple(base + round(gain * max(0, 1 - ((x - 930) / 820) ** 2 - ((y - 255) / 520) ** 2) ** 2)
              for base, gain in ((14, 22), (14, 21), (21, 48)))
        for y in range(HEIGHT) for x in range(WIDTH)
    ])
    ink = ImageDraw.Draw(canvas)
    for x in range(20, WIDTH, 20):
        for y in range(20, HEIGHT, 20):
            if x > 485 or y > 510:
                ink.point((x, y), fill="#3b3b53")
    return canvas


BASE = background()


def mark(ink):
    ink.rounded_rectangle((77, 105, 141, 169), radius=17, fill="#434fff", outline="#7880ff", width=2)
    ink.rounded_rectangle((92, 124, 126, 151), radius=6, outline="#ffffff", width=3)
    ink.line([(102, 117), (109, 124), (116, 117)], fill="#ffffff", width=3, joint="curve")
    ink.line([(101, 132), (117, 132)], fill="#ffffff", width=3)
    ink.line([(109, 132), (109, 150)], fill="#ffffff", width=3)


def frame_tile(ink, x, y, index, active):
    border = "#8d96ff" if active else "#49495c"
    ink.rounded_rectangle((x, y, x + 120, y + 73), 9, fill="#232439", outline=border, width=2 if active else 1)
    if index == 0:
        ink.polygon([(x+10,y+62),(x+87,y+21),(x+106,y+22),(x+48,y+62)], fill="#3f548b")
        ink.line([(x+16,y+49),(x+104,y+21)], fill="#b1bde6", width=2)
        ink.ellipse((x+35,y+23,x+47,y+35), fill="#fee1ab")
    elif index == 1:
        ink.ellipse((x+73,y+12,x+96,y+35), fill="#ded1f9")
        ink.polygon([(x+12,y+62),(x+38,y+32),(x+52,y+42),(x+80,y+31),(x+106,y+62)], fill="#626797")
        ink.line([(x+11,y+64),(x+106,y+64)], fill="#afb5e4", width=2)
    else:
        ink.rounded_rectangle((x+45,y+18,x+78,y+62), 4, fill="#5669a0")
        ink.rectangle((x+55,y+27,x+68,y+62), fill="#9faada")
        ink.line([(x+16,y+62),(x+105,y+62)], fill="#adb4de", width=2)
    ink.text((x + 12, y + 8), f"0{index + 1}", font=font(11, 400, "mono"), fill="#d5d9fa")


def render(second):
    canvas = BASE.copy()
    ink = ImageDraw.Draw(canvas)
    mark(ink)
    ink.text((157, 103), "Tyter", font=font(50, 750, "latin"), fill="#f8f8fe")
    for y, line in ((211, "Сценарий"), (282, "без хаоса")):
        ink.text((73, y), line, font=font(69, 790), fill="#f8f8fe")
    ink.text((79, 389), "От первой строки до кадра", font=font(25, 520), fill="#c4c3d8")
    ink.text((79, 481), "tyter.app", font=font(23, 690, "latin"), fill="#a8b0ff")

    deck_y = interpolate(139, 109, second / 1.2)
    ink.rounded_rectangle((546, deck_y + 12, 1139, deck_y + 426), 27, fill="#090916")
    ink.rounded_rectangle((551, deck_y, 1134, deck_y + 410), 25, fill="#171721", outline="#555578", width=2)
    ink.rounded_rectangle((567, deck_y + 15, 1118, deck_y + 61), 11, fill="#242437")
    ink.text((585, deck_y + 26), "Первый поезд", font=font(17, 650), fill="#f0effc")
    for x, color in ((1056, "#62627d"), (1076, "#62627d"), (1096, "#8490ff")):
        ink.ellipse((x, deck_y + 33, x + 8, deck_y + 41), fill=color)

    paper_bottom = deck_y + interpolate(382, 275, (second - 1.4) / 1.4)
    ink.rounded_rectangle((571, deck_y + 76, 1114, paper_bottom), 11, fill="#202031")
    ink.text((597, deck_y + 105), "НАТ. ПЛАТФОРМА — РАССВЕТ", font=font(20, 400, "mono"), fill="#f4f4fd")
    rows = ["Вера ждёт первый поезд.", "На билете указан адрес."]
    for index, row in enumerate(rows):
        length = interpolate(0, len(row), (second - 0.35 - index * 0.55) / 1.0)
        ink.text((597, deck_y + 154 + index * 32), row[:length], font=font(18, 400, "mono"), fill="#cdd2ec")
    tile_y = deck_y + interpolate(384, 296, (second - 1.6) / 1.2)
    if second > 1.65:
        layer = Image.new("RGBA", canvas.size)
        layer_ink = ImageDraw.Draw(layer)
        active = int(max(0, second - 2.7) / 1.2) % 3
        for index in range(3):
            frame_tile(layer_ink, 600 + index * 155, tile_y, index, index == active)
        bounds = (551, deck_y + 64, 1134, deck_y + 395)
        canvas.paste(layer.crop(bounds), bounds[:2], layer.crop(bounds))

    return canvas


def main():
    render(3.4).save(BRAND / "tyter-share-poster-v1.jpg", quality=89, optimize=True)
    writer = imageio_ffmpeg.write_frames(
        str(BRAND / "tyter-share-v1.mp4"), (WIDTH, HEIGHT), fps=FPS, codec="libx264",
        pix_fmt_in="rgb24", pix_fmt_out="yuv420p", macro_block_size=1, quality=None,
        output_params=["-crf", "22", "-movflags", "+faststart", "-an"],
    )
    next(writer)
    try:
        for index in range(FPS * SECONDS):
            writer.send(render(index / FPS).tobytes())
    finally:
        writer.close()


if __name__ == "__main__":
    main()
