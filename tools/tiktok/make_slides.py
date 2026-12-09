"""Make TikTok photo-post slides (1080x1920) for MyanNet.
Usage: python3 make_slides.py slides.json OUTDIR
slides.json: {"date_label": "DEC 5", "cards": [ {"section": "jobs|rent|cargo|services|biz|events",
   "badge": "short Burmese badge e.g. ဒူဘိုင်း", "title_mm": "...", "title_en": "...", "meta": "city · price"} , ... ] }
Use 4 or 6 cards (2 per slide). Optional: "variant": 0-24 (look + cover headline; default from the date),
"video": true (also writes video.mp4, ~3 s per slide, silent). Writes s1.jpg (cover), s2..sN.jpg (2 cards each), last = free-posting + safety slide, and preview.png."""
import json, sys, os, shutil, subprocess, zlib
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
B = os.path.join(HERE, "NotoSansMyanmar_700Bold.ttf"); R = os.path.join(HERE, "NotoSansMyanmar_400Regular.ttf")
W, H = 1080, 1920
INK="#2F4A3A"; SOFT="#6B8A76"; GREEN="#2e7d32"; RED="#c0392b"
CREAM="#FBF6EE"; SAGE="#E3F0E6"; BLOB2="#FCE3D6"; HEAD="#2e7d32"
# Day-to-day looks (so posts don't look identical): background, two decoration colours, headline accent.
THEMES = [("#FBF6EE", "#E3F0E6", "#FCE3D6", "#2e7d32"), ("#F3F7FD", "#DCE8FB", "#FDE7C8", "#1d4ed8"),
          ("#FDF4F7", "#FBD5E3", "#E0F2E9", "#9d174d"), ("#FFF9EB", "#FDE68A", "#DBEAFE", "#b45309"),
          ("#F2FBF9", "#CCF0E6", "#FDE2E2", "#0f766e")]
HEADLINES = [("ဒီနေ့ MyanNet မှာ", "အသစ်တင်ထားတာတွေ"), ("အလုပ်၊ အခန်း၊ ကုန်ပို့", "ဒီနေ့ အသစ်များ"),
             ("မြန်မာတွေအတွက်", "ဒီနေ့ အခွင့်အလမ်းသစ်များ"), ("ရှာနေတာ ရှိလား?", "ဒီနေ့ MyanNet မှာ ကြည့်ပါ"),
             ("ဒီနေ့ ထူးခြားချက်", "အလုပ် · အခန်း · ဝန်ဆောင်မှု")]
def set_theme(i):
    global CREAM, SAGE, BLOB2, HEAD
    CREAM, SAGE, BLOB2, HEAD = THEMES[i % len(THEMES)]
SEC = {"jobs": (GREEN, "အလုပ်", "JOBS"), "rent": ("#d06b5e", "အခန်းငှား", "ROOMS"), "cargo": ("#d97706", "ကုန်ပို့", "CARGO"),
       "services": ("#7c3aed", "ဝန်ဆောင်မှု", "SERVICES"), "biz": ("#9d174d", "လုပ်ငန်း", "BUSINESS"), "events": ("#0e7490", "ပွဲလမ်း", "EVENTS")}
def f(p, s): return ImageFont.truetype(p, s, layout_engine=ImageFont.Layout.RAQM)
def wrap(d, text, font, maxw):
    out, line = [], ""
    for w in text.split(" "):
        t = (line + " " + w).strip()
        if d.textlength(t, font=font) <= maxw: line = t
        else:
            if line: out.append(line)
            line = w
    if line: out.append(line)
    return out
def para(d, x, y, text, font, fill, maxw, gap=1.35, maxlines=99):
    for ln in wrap(d, text, font, maxw)[:maxlines]:
        d.text((x, y), ln, font=font, fill=fill); y += int(font.size * gap)
    return y
def base(tag, color):
    im = Image.new("RGB", (W, H), CREAM); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 14], fill=color)
    d.text((80, 90), "MyanNet", font=f(B, 54), fill=GREEN); d.text((345, 98), "မြန်နက်", font=f(B, 46), fill=SOFT)
    tw = d.textlength(tag, font=f(B, 40)); d.rounded_rectangle([W-80-tw-60, 88, W-80, 168], radius=40, fill=color)
    d.text((W-80-tw-30, 98), tag, font=f(B, 40), fill="white")
    d.rounded_rectangle([60, 1700, W-60, 1840], radius=36, fill=INK)
    t = "www.myannet.app  ·  အခမဲ့"; tw = d.textlength(t, font=f(B, 50)); d.text(((W-tw)/2, 1730), t, font=f(B, 50), fill="white")
    return im, d
def card(d, y, c):
    color = SEC.get(c["section"], SEC["biz"])[0]; h = 600
    d.rounded_rectangle([60, y, W-60, y+h], radius=40, fill="white", outline=color, width=6)
    lab = c.get("badge") or SEC.get(c["section"], SEC["biz"])[1]
    d.rounded_rectangle([100, y+40, 100+d.textlength(lab, font=f(B, 38))+50, y+108], radius=34, fill=color)
    d.text((125, y+48), lab, font=f(B, 38), fill="white")
    yy = para(d, 100, y+140, c["title_mm"], f(B, 66), INK, W-220, 1.45, 3)
    yy = para(d, 100, yy+10, c.get("title_en", ""), f(R, 44), SOFT, W-220, 1.35, 2)
    para(d, 100, yy+20, c.get("meta", ""), f(B, 46), color, W-220, 1.35, 2)
    return y+h+40
def main(src, out):
    data = json.load(open(src, encoding="utf-8")); cards = data["cards"]; os.makedirs(out, exist_ok=True)
    v = data.get("variant", zlib.crc32(data["date_label"].encode()))
    set_theme(v); h1, h2 = HEADLINES[(v // 5) % len(HEADLINES)] if "variant" not in data else HEADLINES[v % len(HEADLINES)]
    files = []
    im, d = base("ဒီနေ့ · " + data["date_label"], HEAD)
    if v % 2: d.ellipse([W-520, 380, W+200, 1100], fill=SAGE); d.ellipse([-260, 1050, 420, 1650], fill=BLOB2)
    else: d.rounded_rectangle([-120, 260, 560, 760], radius=120, fill=SAGE); d.ellipse([W-460, 1180, W+160, 1760], fill=BLOB2)
    y = para(d, 80, 330, h1, f(B, 92), INK, W-160, 1.45)
    y = para(d, 80, y, h2, f(B, 92), HEAD, W-160, 1.45)
    y = para(d, 80, y+30, "Today on MyanNet: new jobs, rooms, cargo & services — free for Myanmar people everywhere", f(R, 46), SOFT, W-160)
    secs = []
    for c in cards:
        if c["section"] not in secs: secs.append(c["section"])
    for i, s in enumerate(secs[:4]):
        col, mm, en = SEC[s]; x = 80 + (i % 2) * 470; yb = y + 80 + (i // 2) * 190
        d.rounded_rectangle([x, yb, x+440, yb+160], radius=30, fill="white", outline=col, width=5)
        d.text((x+30, yb+18), mm, font=f(B, 52), fill=col); d.text((x+30, yb+96), en.title(), font=f(R, 38), fill=SOFT)
    d.text((80, 1590), "ဆက်ကြည့်ပါ  ›" if data.get("video") else "ဘယ်ဘက်ကို ဆွဲကြည့်ပါ  ›", font=f(B, 48), fill=INK)
    files.append(im)
    for i in range(0, len(cards), 2):
        pair = cards[i:i+2]; col, mm, en = SEC.get(pair[0]["section"], SEC["biz"])
        im, d = base(mm + " · " + en, col); y = 250
        for c in pair: y = card(d, y, c)
        d.text((80, y+20), "ဖုန်းနံပါတ်နှင့် အသေးစိတ် › myannet.app", font=f(B, 48), fill=INK)
        files.append(im)
    im, d = base("အခမဲ့ · FREE", GREEN)
    y = para(d, 80, 330, "သင့်ရဲ့ အလုပ်ခေါ်စာ၊ အခန်း၊ ပစ္စည်း၊ လုပ်ငန်းကို", f(B, 72), INK, W-160, 1.5)
    y = para(d, 80, y, "အခမဲ့ တင်နိုင်ပါတယ်", f(B, 84), GREEN, W-160, 1.5)
    y = para(d, 80, y+20, "Post your job, room, item or business free — for Myanmar people in Thailand, Malaysia, Dubai, the US and at home.", f(R, 44), SOFT, W-160)
    d.rounded_rectangle([60, y+70, W-60, y+430], radius=40, fill="#FDECEA", outline=RED, width=6)
    para(d, 110, y+110, "သတိ — ကြိုတင်ငွေ မပေးပါနှင့်", f(B, 60), RED, W-220, 1.5)
    para(d, 110, y+215, "Never pay money in advance to get a job, a room or a visa.", f(R, 44), INK, W-220)
    d.text((80, 1560), "Follow လုပ်ထားပါ — နေ့တိုင်း အသစ်တင်ပါမယ်", font=f(B, 46), fill=INK)
    files.append(im)
    sheet = Image.new("RGB", (len(files)*370+10, 660), "#ddd")
    for i, im in enumerate(files):
        p = os.path.join(out, f"s{i+1}.jpg"); im.save(p, quality=88); print(p)
        sheet.paste(im.resize((360, 640)), (10+i*370, 10))
    sheet.save(os.path.join(out, "preview.png"))
    if data.get("video"): make_video(out, len(files))

def make_video(out, n, per=3.0):
    """Short vertical video (about 3 s a slide) with a slow zoom and soft fades, silent: add the sound in TikTok."""
    ff = shutil.which("ffmpeg")
    if not ff:
        import imageio_ffmpeg; ff = imageio_ffmpeg.get_ffmpeg_exe()
    fr = 30; frames = int(per * fr); args = [ff, "-y", "-loglevel", "error"]
    for i in range(n): args += ["-i", os.path.join(out, f"s{i+1}.jpg")]
    parts = []
    for i in range(n):
        z = "min(zoom+0.0007,1.08)" if i % 2 == 0 else "if(eq(on,0),1.08,max(zoom-0.0007,1))"
        parts.append(f"[{i}:v]scale=1296:2304,zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1080x1920:fps={fr},"
                     f"fade=t=in:st=0:d=0.3,fade=t=out:st={per-0.3}:d=0.3,setsar=1[v{i}]")
    fc = ";".join(parts) + ";" + "".join(f"[v{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0,format=yuv420p[o]"
    args += ["-filter_complex", fc, "-map", "[o]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-movflags", "+faststart", os.path.join(out, "video.mp4")]
    subprocess.run(args, check=True); print(os.path.join(out, "video.mp4"))
if __name__ == "__main__": main(sys.argv[1], sys.argv[2])
