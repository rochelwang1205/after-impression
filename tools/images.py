# 從 img/<id>.jpg 做出中圖、縮圖和 blur.js 裡的模糊預覽。需要 Pillow：python3 tools/images.py
# 中圖已經有的不重做。加上 --thumbs 會重做所有縮圖
import base64, io, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image

IMG = Path(__file__).parent.parent / 'img'

def shrink(im, k):
    k = min(1, k)
    return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)

def make(path):
    im = Image.open(path).convert('RGB')
    mid, thumb = IMG / 'm' / f'{path.stem}.webp', IMG / 't' / f'{path.stem}.webp'
    if not mid.exists():
        shrink(im, 1100 / min(im.size)).save(mid, quality=72, method=5)
    if '--thumbs' in sys.argv or not thumb.exists():
        shrink(im, 420 / im.width).save(thumb, quality=60, method=6)
    tiny = io.BytesIO()
    shrink(im, 16 / im.width).save(tiny, 'webp', quality=20, method=6)
    return path.stem, base64.b64encode(tiny.getvalue()).decode()

if __name__ == '__main__':
    with ProcessPoolExecutor() as pool:
        blur = pool.map(make, sorted(IMG.glob('*.jpg')))
        lines = ''.join(f" {i}:'{b}',\n" for i, b in blur)
    (IMG.parent / 'blur.js').write_text(f'// 由 tools/images.py 產生，請不要手動修改。縮圖還沒下載完時先顯示的模糊預覽（webp）\nconst BLUR = {{\n{lines}}};\n')
