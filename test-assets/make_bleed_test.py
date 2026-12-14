"""フチなし印刷テスト用 SVG を生成 (単位 mm)。usage: bleed_svg.py <w_mm> <h_mm> <px_w> <px_h> <out.svg>"""
import sys

W, H, PW, PH, out = float(sys.argv[1]), float(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
BANDS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#00acc1', '#1e88e5']  # 0-1, 1-2, ... 5-6 mm
FONT = "Hiragino Sans, 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', sans-serif"
o = []
add = o.append
add(f'<svg xmlns="http://www.w3.org/2000/svg" width="{PW}" height="{PH}" viewBox="0 0 {W} {H}" font-family="{FONT}">')
add(f'<rect width="{W}" height="{H}" fill="#ffffff"/>')

# 外周の色帯 (外側から 0mm, 1mm, ...)
for k, c in enumerate(BANDS):
    add(f'<rect x="{k}" y="{k}" width="{W-2*k}" height="{H-2*k}" fill="{c}"/>')
inner = len(BANDS)
add(f'<rect x="{inner}" y="{inner}" width="{W-2*inner}" height="{H-2*inner}" fill="#fafafa"/>')

# 帯の数字 (各辺の中央付近と角の近くに)
def band_labels():
    for k in range(len(BANDS)):
        c = k + 0.5
        txt = str(k)
        col = '#000' if k in (2, 3, 4) else '#fff'
        for t in (0.25, 0.5, 0.75):
            x = W * t
            y = H * t
            # 上・下
            add(f'<text x="{x}" y="{c}" font-size="0.85" fill="{col}" text-anchor="middle" dominant-baseline="central" font-weight="700">{txt}</text>')
            add(f'<text x="{x}" y="{H-c}" font-size="0.85" fill="{col}" text-anchor="middle" dominant-baseline="central" font-weight="700">{txt}</text>')
            # 左・右
            add(f'<text x="{c}" y="{y}" font-size="0.85" fill="{col}" text-anchor="middle" dominant-baseline="central" font-weight="700">{txt}</text>')
            add(f'<text x="{W-c}" y="{y}" font-size="0.85" fill="{col}" text-anchor="middle" dominant-baseline="central" font-weight="700">{txt}</text>')
band_labels()

# 内側: 10mm グリッドと 1mm 目盛り
g0 = inner
add('<g stroke="#d0d0d0" stroke-width="0.1">')
x = 10
while x < W - g0:
    if x > g0: add(f'<line x1="{x}" y1="{g0}" x2="{x}" y2="{H-g0}"/>')
    x += 10
y = 10
while y < H - g0:
    if y > g0: add(f'<line x1="{g0}" y1="{y}" x2="{W-g0}" y2="{y}"/>')
    y += 10
add('</g>')
# 辺に沿った mm 目盛り (用紙の端からの距離)
add('<g stroke="#333" stroke-width="0.12">')
for i in range(int(g0), int(W - g0) + 1):
    L = 2.5 if i % 10 == 0 else (1.6 if i % 5 == 0 else 0.9)
    add(f'<line x1="{i}" y1="{g0}" x2="{i}" y2="{g0+L}"/><line x1="{i}" y1="{H-g0}" x2="{i}" y2="{H-g0-L}"/>')
for i in range(int(g0), int(H - g0) + 1):
    L = 2.5 if i % 10 == 0 else (1.6 if i % 5 == 0 else 0.9)
    add(f'<line x1="{g0}" y1="{i}" x2="{g0+L}" y2="{i}"/><line x1="{W-g0}" y1="{i}" x2="{W-g0-L}" y2="{i}"/>')
add('</g>')
for i in range(20, int(W - g0), 10):
    add(f'<text x="{i}" y="{g0+4.2}" font-size="1.6" fill="#333" text-anchor="middle">{i}</text>')
for i in range(20, int(H - g0), 10):
    add(f'<text x="{g0+3.4}" y="{i}" font-size="1.6" fill="#333" dominant-baseline="central">{i}</text>')

portrait = H > W
cx, cy = W / 2, H / 2
if portrait:
    ccx, ccy = cx, cy + 4          # 円の中心
    tx, ty = cx, 22                # タイトル
    rx, ry = cx, 40                # 物差しの中心
    nx, ny = cx, H - 26            # 説明
else:
    ccx, ccy = 44, cy + 4
    tx, ty = 108, 24
    rx, ry = 108, 46
    nx, ny = 108, 62
# 中心の十字と真円 (直径 50mm): 楕円になっていたら縦横比が崩れている
add(f'<circle cx="{ccx}" cy="{ccy}" r="25" fill="none" stroke="#1e88e5" stroke-width="0.35"/>')
add(f'<circle cx="{ccx}" cy="{ccy}" r="10" fill="none" stroke="#1e88e5" stroke-width="0.2"/>')
add(f'<line x1="{ccx-29}" y1="{ccy}" x2="{ccx+29}" y2="{ccy}" stroke="#e53935" stroke-width="0.2"/>')
add(f'<line x1="{ccx}" y1="{ccy-29}" x2="{ccx}" y2="{ccy+29}" stroke="#e53935" stroke-width="0.2"/>')
add(f'<text x="{ccx}" y="{ccy+17}" font-size="2" fill="#1e88e5" text-anchor="middle" paint-order="stroke" stroke="#fafafa" stroke-width="0.8">円の直径 50mm</text>')
# 50mm の物差し (定規で測って 50mm なら倍率 100%)
add(f'<g stroke="#000" stroke-width="0.25"><line x1="{rx-25}" y1="{ry}" x2="{rx+25}" y2="{ry}"/>')
for i in range(0, 51):
    L = 2 if i % 10 == 0 else (1.3 if i % 5 == 0 else 0.7)
    add(f'<line x1="{rx-25+i}" y1="{ry}" x2="{rx-25+i}" y2="{ry-L}" stroke-width="0.12"/>')
add('</g>')
add(f'<text x="{rx}" y="{ry+3}" font-size="2" text-anchor="middle">この線が 50mm なら倍率 100%</text>')
size = f'{W:g}×{H:g}mm'
add(f'<text x="{tx}" y="{ty-7}" font-size="4.2" font-weight="700" text-anchor="middle">▲ 上 ▲</text>')
add(f'<text x="{tx}" y="{ty}" font-size="3.6" font-weight="700" text-anchor="middle">フチなし印刷テスト</text>')
add(f'<text x="{tx}" y="{ty+5}" font-size="2.6" text-anchor="middle">{size} / 300dpi</text>')
notes = [
    '外周の色帯は 端から1mmごと',
    '赤0 橙1 黄2 緑3 水4 青5 (mm)',
    '残っている一番外側の数字が',
    'その辺で切れた量です',
    '白いフチが出た辺は',
    '画像がその反対側へずれています',
]
for i, n in enumerate(notes):
    add(f'<text x="{nx}" y="{ny+i*3.3}" font-size="2.3" fill="#333" text-anchor="middle">{n}</text>')
# 四隅の L 字マーク
for (x0, y0, dx, dy) in [(inner, inner, 1, 1), (W-inner, inner, -1, 1), (inner, H-inner, 1, -1), (W-inner, H-inner, -1, -1)]:
    add(f'<path d="M{x0+dx*8} {y0+dy*0.6} H{x0+dx*0.6} V{y0+dy*8}" fill="none" stroke="#000" stroke-width="0.5"/>')
add('</svg>')
open(out, 'w', encoding='utf-8').write('\n'.join(o))
