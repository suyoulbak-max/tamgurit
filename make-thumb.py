from PIL import Image, ImageDraw, ImageFont
import os

W, H = 1200, 675
OUT = "/opt/data/cache/scratch/issue-20261219/assets/images/snu-2027-regular-group-interview-0115.webp"
os.makedirs(os.path.dirname(OUT), exist_ok=True)

FONT = "/opt/data/cache/scratch/issue-20261219/assets/fonts/SUIT-Variable.woff2"
img = Image.new("RGB", (W, H), "#f4efe4")
d = ImageDraw.Draw(img, "RGBA")

def font(size, axes=None):
    f = ImageFont.truetype(FONT, size)
    if axes:
        try:
            f.set_variation_by_axes(axes)
        except Exception:
            pass
    return f

NAVY = (28, 43, 67)
INK = (24, 34, 53)
MUTED = (92, 104, 122)
PAPER = (255, 253, 247)
LINE = (210, 201, 183)
ORANGE = (194, 65, 12)
TEAL = (18, 120, 95)
SOFT = (222, 232, 224)

# background bands
d.rectangle([0, 0, W, 14], fill=NAVY)
d.rectangle([0, 560, W, H], fill="#eae2d2")
# faint grid
for x in range(0, W, 60):
    d.line([x, 0, x, 560], fill=(228, 220, 205), width=1)
for y in range(0, 560, 60):
    d.line([0, y, W, y], fill=(228, 220, 205), width=1)

# left: notice sheet
d.rounded_rectangle([78, 92, 742, 520], radius=22, fill=PAPER, outline=LINE, width=2)
d.rounded_rectangle([78, 92, 742, 158], radius=22, fill=NAVY)
d.rectangle([78, 128, 742, 158], fill=NAVY)
d.text((112, 108), "2027학년도 정시 나군 · 일반전형", font=font(27, [700]), fill=(190, 214, 200))
d.text((112, 196), "1.15(금) 18:00 이후", font=font(64, [760]), fill=NAVY)
d.text((114, 282), "1단계 합격자 발표와 면접조 발표가 같은 시점", font=font(30, [560]), fill=MUTED)
d.text((114, 330), "이후 모집단위별 면접 안내를 확인", font=font(30, [560]), fill=MUTED)

# three step rows on the sheet
rows = [
    ("1", "합격 여부 · 면접조 확인", "1.15(금) 18:00 이후"),
    ("2", "2단계 전형료 납부", "1.16(토) ~ 1.18(월) 16:00"),
    ("3", "모집단위별 면접 안내", "1.19 ~ 1.23"),
]
y = 392
for num, head, sub in rows:
    d.ellipse([112, y + 4, 152, y + 44], fill=TEAL)
    d.text((124, y + 11), num, font=font(24, [800]), fill=(255, 255, 255))
    d.text((172, y + 2), head, font=font(29, [700]), fill=INK)
    d.text((172, y + 40), sub, font=font(24, [560]), fill=MUTED)
    d.line([112, y + 84, 706, y + 84], fill=LINE, width=1)
    y += 96

# right: 10-minute timer card
d.rounded_rectangle([800, 150, 1122, 470], radius=26, fill=(24, 40, 66), outline=None)
d.ellipse([852, 200, 1070, 418], outline=(127, 214, 185), width=6)
d.ellipse([892, 240, 1030, 378], outline=(90, 110, 135), width=3)
d.text((928, 268), "10", font=font(120, [800]), fill=(255, 253, 247))
d.text((886, 392), "분 안팎", font=font(34, [700]), fill=(190, 214, 200))
d.text((826, 492), "답변준비는 별도일 수 있음", font=font(25, [560]), fill=MUTED)

# bottom caption
d.text((80, 584), "면접조 발표 이후 확인할 세 가지", font=font(38, [760]), fill=NAVY)
d.text((82, 634), "합격 여부 · 전형료 · 모집단위별 시간/준비물", font=font(27, [560]), fill=(70, 82, 100))

img.save(OUT, "WEBP", quality=92, method=6)
print(OUT, os.path.getsize(OUT))