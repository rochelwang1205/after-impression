#!/usr/bin/env python3
"""做出只含 APP 用到的字的打字機字型：type.woff2、type-bold.woff2（英文）和 type-zh.woff2（中文）。
新增或修改中文文字後要重新執行，不然新的字會用手機內建的字型。需要 pip install fonttools brotli，也需要網路。"""
import pathlib, re, subprocess, tempfile, urllib.request
from fontTools.ttLib import TTFont

root = pathlib.Path(__file__).resolve().parent.parent
chars = sorted({c for f in ('i18n.js', 'paintings.js', 'stories.js') for c in (root / f).read_text('utf8') if c > '\u2e7f'})


def fetch(family):
    # 沒有瀏覽器名稱時，Google Fonts 會給完整的 TTF
    ask = lambda url: urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'art-app/1.0'})).read()
    return ask(re.search(r'https://[^)]+', ask('https://fonts.googleapis.com/css2?family=' + family).decode())[0])


with tempfile.TemporaryDirectory() as tmp:
    want = pathlib.Path(tmp, 'chars.txt'); want.write_text(' ' + ''.join(chars), 'utf8')
    latin = '--unicodes=U+0020-017F,U+2010-2026,U+2032,U+2033,U+20AC,U+2212'
    for family, name, pick in (('Courier+Prime', 'type', latin), ('Courier+Prime:wght@700', 'type-bold', latin), ('Cactus+Classical+Serif', 'type-zh', f'--text-file={want}')):
        ttf = pathlib.Path(tmp, name + '.ttf'); ttf.write_bytes(fetch(family))
        subprocess.run(['pyftsubset', ttf, pick, '--flavor=woff2', '--no-hinting', '--desubroutinize', f'--output-file={root / name}.woff2'], check=True)
# 中文字型決定每一行的高低。上下的範圍改成剛好一個字高，字才會在按鈕和標題的正中間
zh = TTFont(root / 'type-zh.woff2'); em = zh['head'].unitsPerEm; up, down = round(em * .88), round(em * .12)
zh['hhea'].ascent, zh['hhea'].descent, zh['hhea'].lineGap = up, -down, 0
zh['OS/2'].sTypoAscender, zh['OS/2'].sTypoDescender, zh['OS/2'].sTypoLineGap = up, -down, 0
zh['OS/2'].usWinAscent, zh['OS/2'].usWinDescent = up, down
zh.save(root / 'type-zh.woff2')
# 測試用這份清單檢查有沒有漏字
(root / 'tools' / 'type-zh.txt').write_text(''.join(chars) + '\n', 'utf8')
print(len(chars), '個中文字')
