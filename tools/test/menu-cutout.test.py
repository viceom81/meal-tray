import importlib.util, os, tempfile, time
from PIL import Image, ImageDraw
s = importlib.util.spec_from_file_location("mc", os.path.join(os.path.dirname(__file__), "..", "menu-cutout.py"))
m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
d = tempfile.mkdtemp()
for i, n in enumerate(["Gemini_Generated_Image_b.png", "Gemini_Generated_Image_a.png"]):
    im = Image.new("RGB", (800, 800), "white"); ImageDraw.Draw(im).ellipse((250, 250, 550, 550), fill=(200, 30, 30))
    p = os.path.join(d, n); im.save(p); os.utime(p, (time.time() + i, time.time() + i))
pairs = m.pair_files(d, ["가", "나"])
assert [os.path.basename(f) for _, f in pairs] == ["Gemini_Generated_Image_b.png", "Gemini_Generated_Image_a.png"]  # mtime 순서
try: m.pair_files(d, ["가"]); raise AssertionError("장수 불일치를 못 잡음")
except SystemExit: pass
out, _ = m.process(pairs[0][1], method="threshold")
assert out.mode == "RGBA" and max(out.size) <= 520 and out.size[0] < 400  # 투명 영역이 잘림
assert out.getpixel((0, 0))[3] < 20 or out.getpixel((out.size[0] // 2, out.size[1] // 2))[3] > 200
print("ok")
