"""낮 누끼 프레임을 밤 프레임으로 바꾼다 (2026-12-10 확정).

밤 판은 영상을 새로 생성하지 않고 확정한 낮 프레임을 변환한다.
1. 테두리 초록 기운 빼기: outline_fix.fix(띠 px)
2. 몸 색: CSS `brightness(.4) saturate(.7) contrast(.95) sepia(.1)`과 같은 변환
3. 눈: 홍채 둘레의 옅은 고리만 밝은 아이보리(248,236,205)로. 두 방법의 합
   - 색으로 찾기: 황갈색(g/r .84~.98, b/r .55~.8) 중 어두운 동공 바로 옆. 짙은 갈색 무늬 안의 눈에 잘 맞는다.
   - 동공부터 찾기: 아주 어둡고 동그란 덩어리(밝기 55 아래)의 둘레 띠에서 윤곽선·흰 털을 뺀 곳.
     주황·흰 털 쪽 먼 눈에 잘 맞는다.
   감은 눈은 고리가 없어 빛나지 않는다.

쓰기: python night_frames.py <낮 누끼 폴더> <밤 폴더> [크기 배율]
  크기 배율은 1112×834 원본 기준 1, 592×444 표시용은 0.53.
"""
import glob, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage
from outline_fix import fix

IVORY = np.array([248, 236, 205.0])

def night_color(rgb):
    x = rgb / 255.0 * 0.4                                    # brightness(.4)
    l = (0.2126 * x[..., 0] + 0.7152 * x[..., 1] + 0.0722 * x[..., 2])[..., None]
    x = l + (x - l) * 0.7                                    # saturate(.7) 근사
    x = (x - 0.5) * 0.95 + 0.5                               # contrast(.95)
    sep = np.stack([x @ np.array([.393, .769, .189]), x @ np.array([.349, .686, .168]), x @ np.array([.272, .534, .131])], -1)
    return ((x * 0.9 + sep * 0.1).clip(0, 1) * 255)          # sepia(.1)

def eye_by_color(a, s):
    r, g, b, al = a[..., 0] + 1, a[..., 1], a[..., 2], a[..., 3]
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    tan = (al > 200) & (g / r > 0.84) & (g / r < 0.98) & (b / r > 0.55) & (b / r < 0.8) & (lum > 140) & (lum < 225)
    m = tan & ndimage.binary_dilation((al > 200) & (lum < 75), iterations=max(2, round(6 * s)))
    lab, n = ndimage.label(m)
    if n:
        sz = ndimage.sum(m, lab, range(1, n + 1)); m = np.isin(lab, 1 + np.where(sz >= 25 * s * s)[0])
    return m

def eye_by_pupil(a, s):
    al = a[..., 3] > 200; lum = a[..., :3] @ [.3, .59, .11]
    pup = al & (lum < 55); lab, n = ndimage.label(pup); keep = np.zeros_like(pup)
    for k, o in enumerate(ndimage.find_objects(lab)):
        z = (lab[o] == k + 1).sum(); h = o[0].stop - o[0].start; w = o[1].stop - o[1].start
        if 25 * s * s <= z <= 700 * s * s and 0.4 < w / max(h, 1) < 2.2 and z / (w * h) > 0.45:
            keep |= lab == k + 1
    ring = ndimage.binary_dilation(keep, iterations=max(2, int(5 * s))) & ~keep & al
    return ring & (lum > 120) & (lum < 215)

def night(rgba, s=1.0):
    rgba = fix(rgba, max(2, round(3 * s)))
    a = rgba.astype(float)
    out = a.copy(); out[..., :3] = night_color(a[..., :3])
    soft = ndimage.gaussian_filter((eye_by_color(a, s) | eye_by_pupil(a, s)).astype(float), 0.5 + 0.3 * s)[..., None]
    out[..., :3] = out[..., :3] * (1 - soft) + IVORY * soft
    return out.clip(0, 255).astype(np.uint8)

if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]; s = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
    os.makedirs(dst, exist_ok=True)
    for p in sorted(glob.glob(os.path.join(src, '[0-9]*.png'))):
        Image.fromarray(night(np.array(Image.open(p).convert('RGBA')), s)).save(os.path.join(dst, os.path.basename(p)))
