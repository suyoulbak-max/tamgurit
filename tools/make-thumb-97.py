"""Render the 1st-semester record-planning WebP (1200x675) and OG (1200x630) for post 97.
No disclaimer sentence is drawn; text stays inside x 72-1128 / y 80-600.
Run: python3 make-thumb.py [repo-root]
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd()
FONT = ROOT / "assets/fonts/SUIT-Variable.woff2"
S = 2
PAPER = (251, 250, 247)
INK = (32, 57, 95)
TEAL = (18, 120, 95)
MUTED = (70, 82, 100)
LINE = (220, 228, 223)
WHITE = (255, 253, 247)

def font(size, weight=600):
    f = ImageFont.truetype(str(FONT), size * S)
    f.set_variation_by_axes([weight])
    return f

def draw_base(w, h):
    im = Image.new("RGB", (w * S, h * S), PAPER)
    return im, ImageDraw.Draw(im)

def text(d, xy, s, size, ink=INK, weight=600, anchor="la"):
    d.text(xy, s, font=font(size, weight), fill=ink, anchor=anchor)

def card(d, box, title, sub, accent=TEAL):
    x1, y1, x2, y2 = box
    d.rounded_rectangle((x1 * S, y1 * S, x2 * S, y2 * S), radius=18 * S, fill=WHITE, outline=LINE, width=2 * S)
    d.rectangle((x1 * S, y1 * S, x1 * S + 10 * S, y2 * S), fill=accent)
    text(d, (x1 + 34 * S, y1 + 34 * S), title, 34, INK, 760)
    text(d, (x1 + 34 * S, y1 + 88 * S), sub, 24, MUTED, 560)

def build(w, h, out):
    im, d = draw_base(w, h)
    # top label
    text(d, (72 * S, 84 * S), "고1 첫 학기 · 내신/생기부", 26, TEAL, 650)
    # title
    text(d, (72 * S, 140 * S), "1학기 시작 전에", 72, INK, 800)
    text(d, (72 * S, 224 * S), "남길 기록을 고른다", 72, INK, 800)
    text(d, (74 * S, 322 * S), "내신 · 성취도 · 수행평가 · 세특", 30, MUTED, 560)
    # three cards
    y = 396 * S
    card(d, (72 * S, y, 410 * S, 560 * S), "내신 = 시험 + 수행", "등급과 성취도, 반영 비율")
    card(d, (432 * S, y, 770 * S, 560 * S), "생기부 5항목", "출결·창체·교과·행특·조치")
    card(d, (792 * S, y, 1128 * S, 560 * S), "세특 · 행특", "과목별 교사 / 담임 관찰")
    # bottom band
    d.rounded_rectangle((72 * S, 584 * S, 1128 * S, 636 * S), radius=10 * S, fill=(232, 240, 234))
    text(d, (96 * S, 610 * S), "과목 · 학기 · 주제, 세 칸으로 배분", 34, INK, 760)
    im.resize((w, h), Image.LANCZOS).save(out, "WEBP" if out.suffix == ".webp" else "PNG", **({"quality": 86} if out.suffix == ".webp" else {}))

build(1200, 675, ROOT / "assets/images/inquiry-record-allocation-1st-semester.webp")
build(1200, 630, ROOT / "assets/og/posts-inquiry-report-student-record-allocation-plan.png")
print("written", ROOT / "assets/images/inquiry-record-allocation-1st-semester.webp", ROOT / "assets/og/posts-inquiry-report-student-record-allocation-plan.png")