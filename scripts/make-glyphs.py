"""
Takes the outlines of the letters out of Yeseva One, so that the show at the end of the year can sew them on
(src/features/year/show/glyphs.ts). Skia can do that by itself on phones, but not in a browser, and this way
nothing has to be loaded first either. Run it again only if the font changes: python scripts/make-glyphs.py
"""
import io
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
WANTED = "0123456789,.!?'’-&abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"

font = TTFont(ROOT / 'node_modules/@expo-google-fonts/yeseva-one/400Regular/YesevaOne_400Regular.ttf')
glyphs, cmap, k = font.getGlyphSet(), font.getBestCmap(), 1000 / font['head'].unitsPerEm
out = []
for c in WANTED:
    name = cmap.get(ord(c))
    if not name:
        continue
    pen = SVGPathPen(glyphs, ntos=lambda v: str(round(v)))
    glyphs[name].draw(TransformPen(pen, (k, 0, 0, -k, 0, 0)))
    key = c.replace("'", "\\'")
    out.append(f"  '{key}': [{round(glyphs[name].width * k)}, '{pen.getCommands()}'],")

text = '\n'.join([
    '/** Outlines of Yeseva One (SIL Open Font License), 1000 to the em: how wide, and the way around it. Made by scripts/make-glyphs.py. */',
    'export const GLYPHS: Record<string, readonly [number, string]> = {', *out, '};', '',
])
io.open(ROOT / 'src/features/year/show/glyphs.ts', 'w', encoding='utf-8', newline='\n').write(text)
print(len(out), 'letters,', len(text) // 1024, 'KB')
