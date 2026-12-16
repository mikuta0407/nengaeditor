"""TW-Kai を日本語で使う文字 (cp932 + JIS X 0213) に絞り、unicode-range ごとの woff2 に分割する

使い方: python scripts/twkai_subset.py TW-Kai-98_1.ttf src/assets/fonts/tw-kai  (要 fonttools, brotli)
元フォント: https://www.cns11643.gov.tw/ (全字庫 正楷體 TW-Kai)
"""
import sys, os, json
from fontTools.ttLib import TTFont
from fontTools import subset

src, outdir = sys.argv[1], sys.argv[2]
os.makedirs(outdir, exist_ok=True)

chars = set()
# cp932 (Shift_JIS + NEC/IBM 拡張)
for hi in range(0x81, 0xFD):
    for lo in range(0x40, 0xFD):
        try: chars.add(ord(bytes([hi, lo]).decode('cp932')))
        except Exception: pass
# JIS X 0213 (euc_jis_2004)
for hi in range(0xA1, 0xFF):
    for lo in range(0xA1, 0xFF):
        for b in (bytes([hi, lo]), bytes([0x8F, hi, lo])):
            try:
                s = b.decode('euc_jis_2004')
                if len(s) == 1: chars.add(ord(s))
            except Exception: pass
chars |= set(range(0x20, 0x7F)) | set(range(0x3000, 0x3100)) | set(range(0xFF00, 0xFFF0))

font = TTFont(src)
cmap = font.getBestCmap()
chars = sorted(c for c in chars if c in cmap)
is_kanji = lambda c: 0x3400 <= c <= 0x9FFF or 0xF900 <= c <= 0xFAFF or 0x20000 <= c <= 0x2FFFF or c in (0x3005, 0x3006, 0x3007)
kanji = [c for c in chars if is_kanji(c)]
other = [c for c in chars if not is_kanji(c)]
print('kanji', len(kanji), 'other', len(other))

def ranges(cs):
    out, start, prev = [], cs[0], cs[0]
    for c in cs[1:]:
        if c != prev + 1:
            out.append((start, prev)); start = c
        prev = c
    out.append((start, prev))
    return ','.join(f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in out)

# よく使う第1水準 (Shift_JIS 0x889F-0x9872) は小さく分け、残りは大きめにまとめる (使う分だけ読み込まれる)
def sjis(c):
    try: return int.from_bytes(chr(c).encode('cp932'), 'big')
    except Exception: return 0x10000
lv1 = [c for c in kanji if 0x889F <= sjis(c) <= 0x9872]
rest = [c for c in kanji if c not in set(lv1)]
groups = [('other', other)]
groups += [(f'a{i // 200:02d}', lv1[i:i + 200]) for i in range(0, len(lv1), 200)]
groups += [(f'b{i // 800:02d}', rest[i:i + 800]) for i in range(0, len(rest), 800)]
opts = subset.Options()
opts.flavor = 'woff2'
opts.layout_features = ['vert', 'vrt2']
opts.name_IDs = ['*']
opts.name_languages = ['*']
opts.notdef_outline = True
opts.hinting = False
meta = []
total = 0
for name, cs in groups:
    f = TTFont(src)
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=cs)
    sub.subset(f)
    fn = f'tw-kai-{name}.woff2'
    f.save(os.path.join(outdir, fn))
    size = os.path.getsize(os.path.join(outdir, fn)); total += size
    meta.append({'file': fn, 'range': ranges(cs), 'kanji': name != 'other'})
print('files', len(meta), 'total', round(total / 1e6, 2), 'MB')

def css(family, only_kanji):
    return '\n'.join(
        f"@font-face {{\n  font-family: '{family}';\n  font-style: normal;\n  font-display: swap;\n  font-weight: 400;\n"
        f"  src: url(./{m['file']}) format('woff2');\n  unicode-range: {m['range']};\n}}"
        for m in meta if m['kanji'] or not only_kanji)
head = '/* 生成: scripts/twkai_subset.py。TW-Kai (全字庫正楷體, 數位發展部, SIL OFL 1.1) を日本語の文字に絞って分割したもの */\n'
open(os.path.join(outdir, 'tw-kai.css'), 'w').write(head + css('TW-Kai', False) + '\n' + css('TW-Kai Kanji', True) + '\n')
