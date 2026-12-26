# Builds the page's data from a folder of skies (one folder each, 6 TGA faces).
#   python build.py [source folder]        needs numpy and Pillow
# Writes skies.json, thumb/, view/ (3x2 atlas) and zip/ (the downloads, uploaded to the "skies" release).
# Skies already built are kept unless their faces are newer. To leave a sky out, add it to SKIP.
import colorsys, json, os, re, sys, zipfile
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else r"C:\xhook cs16\skyboxes"
OUT = os.path.dirname(os.path.abspath(__file__))
SKIP = {"Test",
        # the same sky under another name
        "Auroraborealis", "Csgo_Night02", "Csgo_Night02b", "Dust_Classic", "Italy_Classic", "Office_City", "customsky1",
        "Sky122", "Retrosun", "Halloween", "Skybox", "Sky3", "dus2t", "CSGO_Jungle",
        # faces that don't fit together
        "night", "sun"}
FACES = ["rt", "lf", "bk", "ft", "up", "dn"]   # atlas order, three per row (app.js uses the same)
VIEW = 1024                                     # largest face in the look-around picture
# Tags by what the sky shows: words in the folder name, then skies whose name doesn't say it.
SCENES = {
    "Space": (r"space|nebula|galaxy|milkyway|cosmic|starmap|starry|^stars|universe|solar|orbital|asteroid|earth|cern|black_planet|descent|lunacy|moonscape",
              "Aurora_Skybox Clear_Night_Sky nightsky"),
    "Planets": (r"planet|earth|moons|giant_moon|pandora|nibiru_pl|orbital|solar", "4K_Unearthlyred Cern CSGO_Lunacy Universe Aurorasky Vulkan"),
    "Sunset": (r"sunset|dusk|dawn|sunrise|evening|red_sun|megasun|pink_sun|sunglow", "Amethyst Observer Dashsky Mr_05_Purple_Orange_Horizon CSGO_Baggage L_Purple_Dawn Violentdays Mr_21_Magenta_Moonrise Sky114_Red_Sun_Sea Sky185_Crescent_Moon_Aurora Glorious_Morning sea ukkk"),
    "Aurora": (r"aurora|northern_lights|space_green", "New_Year Mr_12_Toxic_Green_Sun"),
    "Clouds": (r"cloud|overcast|storm|cirrus|fluff", "4K_Casual_Day 4K_Megasun Gravity Gravity_Night Gravity_Night_2 Wars Windows Miramar Nibiru_Bl Pinkworld Purplesunset toplay CS2_Cache"),
    "Mountains": (r"mountain|alps|alpine|peaks|highland|valley|tibet|canyon|snowcliff|aztec|pandora",
                  "Arctic Blueplanet Greenplanet Retro_Sun Whitedwarf Volcano Universe Trinity11 Space_Green 001_Sky_Neon_Magenta_Night Mr_01_Fire_Aurora Mr_12_Toxic_Green_Sun "
                  "Mr_15_Violet_Moons Mr_21_Magenta_Moonrise Mr_Ice_Ice_Planet CSGO_Italy wildwest snow_sky1_ snowlake_ Sky143_Red_Mist_Dawn Sky152_Violet_Moon_Mist Sky164_Teal_Sky_Lime_Mist "
                  "Sky149_Blue_Mist_Pink_Stars Sky150_Purple_Sky_Orange Sky150day_Blue_Mist_Day Sky161_Purple_Aurora_Night Sky162_Teal_Sky_Violet_Mist "
                  "Sky165_Fire_Sky_Purple_Mist Sky166_Blue_Sky_Amber_Mist Sky187 Sky185_Crescent_Moon_Aurora Red_Planet Desert_Night Dashsky Greenhaze "
                  "Emeraldfog dramaticsunset dramaticsunrise Jajadesert Riverside Nibiru_Bl Mr_05_Purple_Orange_Horizon Mr_04_Violet_Aurora_Peaks"),
    "Sea": (r"_sea|^sea|ocean|underwater|underthesea|waterworld|lake$|nightsea|poseidon", "Jajice Morning Blueplanet evening ukkk Bikibot Orangeplanet Other_World Otherworld"),
    "Snow": (r"snow|arctic|glaciation|alps", "Aurora Aurora01"),
    "City": (r"city|embassy|office$", ""),
    "Cartoon": (r"anime|simpsons|mcsky|bikibot|meme|trinity11", "Retro_Sun Vaporwave"),
}


def tags_of(name, light):
    """Scene tags, then the main colour as it looks in the thumbnail."""
    out = [t for t, (words, ids) in SCENES.items() if re.search(words, name, re.I) or name in ids.split()]
    if light < 70 or re.search("night", name, re.I):
        out.insert(0, "Night")
    elif "Space" not in out:
        out.insert(0, "Day")
    px = np.asarray(Image.open(os.path.join(OUT, "thumb", name + ".webp")).convert("RGB").resize((48, 30), Image.BOX)).reshape(-1, 3) / 255
    votes = {}
    for rgb in px:
        h, s, v = colorsys.rgb_to_hsv(*rgb)
        c = s * v   # how much colour there is to see
        if c < .12:
            continue
        h *= 360
        k = ("Red" if h < 14 or h >= 345 else "Orange" if h < 65 else "Green" if h < 170 else
             "Blue" if h < 248 else "Purple" if h < 285 else "Pink")
        if s < .6 and v > .6 and (h < 22 or h >= 345):   # a light red
            k = "Pink"
        votes[k] = votes.get(k, 0) + c
    seen = sum(votes.values())
    if seen < .05 * len(px):
        return out + (["Black"] if light < 25 else ["Grey"])
    return out + [k for k, v in sorted(votes.items(), key=lambda i: -i[1]) if v > .35 * seen][:2]


def sample(faces, d):
    """Colour of the sky in directions d (..., 3), z up, laid out the way GoldSrc draws the faces."""
    x, y, z = d[..., 0], d[..., 1], d[..., 2]
    ax, ay, az = abs(x), abs(y), abs(z)
    out = np.zeros(d.shape, np.uint8)
    sx, sy = (ax >= ay) & (ax >= az), (ay > ax) & (ay >= az)
    sz = ~(sx | sy)
    for f, m, s, t, w in (("rt", sx & (x > 0), -y, z, ax), ("lf", sx & (x <= 0), y, z, ax),
                          ("bk", sy & (y > 0), x, z, ay), ("ft", sy & (y <= 0), -x, z, ay),
                          ("up", sz & (z > 0), -y, -x, az), ("dn", sz & (z <= 0), -y, x, az)):
        im = faces[f]; n = im.shape[0]
        u = np.clip((s[m] / w[m] + 1) / 2 * n, 0, n - 1).astype(int)
        v = np.clip((1 - t[m] / w[m]) / 2 * n, 0, n - 1).astype(int)
        out[m] = im[v, u]
    return out


def camera(faces, yaw, w, h, fov=95, pitch=10):
    f = 1 / np.tan(np.radians(fov / 2))
    px, py = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, (1 - (np.arange(h) + .5) / h * 2) * h / w)
    a, p = np.radians(yaw), np.radians(pitch)
    fwd = np.array([np.cos(a) * np.cos(p), np.sin(a) * np.cos(p), np.sin(p)])
    right = np.array([np.sin(a), -np.cos(a), 0])
    up = np.cross(right, fwd)
    return sample(faces, fwd * f + right * px[..., None] + up * py[..., None])


def build(name):
    src = os.path.join(SRC, name)
    files = {}
    for f in os.listdir(src):
        base, ext = os.path.splitext(f)
        if ext.lower() == ".tga" and base[-2:].lower() in FACES:
            files[base[-2:].lower()] = os.path.join(src, f)
    if len(files) != 6 or not re.fullmatch(r"[\w-]{1,31}", name, re.A):
        return {"id": name, "error": f"{len(files)} faces or a bad name"}
    newest = max(os.path.getmtime(p) for p in files.values())
    fresh = lambda p: os.path.exists(p) and os.path.getmtime(p) >= newest
    thumb, view, zipf, meta = (os.path.join(OUT, d, name + e) for d, e in
                               (("thumb", ".webp"), ("view", ".webp"), ("zip", ".zip"), ("meta", ".json")))
    if not (fresh(thumb) and fresh(view) and fresh(meta)):
        ims = {k: Image.open(p).convert("RGB") for k, p in files.items()}
        size = max(i.width for i in ims.values())
        n = min(VIEW, size)
        atlas = Image.new("RGB", (n * 3, n * 2))
        for i, k in enumerate(FACES):
            atlas.paste(ims[k].resize((n, n), Image.LANCZOS), (i % 3 * n, i // 3 * n))
        atlas.save(view, "WEBP", quality=82, method=4)
        faces = {k: np.asarray(i) for k, i in ims.items()}
        # Look where the most is going on: the view with the widest spread of light.
        lum = lambda a: a @ np.array([.299, .587, .114])
        yaw = max(range(0, 360, 30), key=lambda y: lum(camera(faces, y, 96, 60)).std())
        shot = camera(faces, yaw, 1280, 800)
        Image.fromarray(shot).resize((640, 400), Image.LANCZOS).save(thumb, "WEBP", quality=80, method=5)
        light = float(np.mean([lum(faces[k]).mean() for k in ("rt", "lf", "bk", "ft", "up")]))
        with open(meta, "w") as f:
            json.dump({"size": size, "yaw": yaw, "light": round(light)}, f)
    if not fresh(zipf):
        with zipfile.ZipFile(zipf + ".part", "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
            for k in FACES:   # <id>/<file>: unpacks as one folder, straight into skyboxes/
                z.write(files[k], f"{name}/{os.path.basename(files[k])}")
        os.replace(zipf + ".part", zipf)
    m = json.load(open(meta))
    return {"id": name, "name": re.sub(r"^(CS2|CSGO)_|_+$", "", name, flags=re.I).replace("_", " "), "faces": m["size"], "yaw": m["yaw"],
            "bytes": os.path.getsize(zipf) if os.path.exists(zipf) else 0, "v": int(newest), "tags": tags_of(name, m["light"])}


if __name__ == "__main__":
    for d in ("thumb", "view", "zip", "meta"):
        os.makedirs(os.path.join(OUT, d), exist_ok=True)
    names = [d for d in os.listdir(SRC) if os.path.isdir(os.path.join(SRC, d)) and d not in SKIP and not d.upper().startswith("NSFW")]
    with ProcessPoolExecutor(12) as ex:
        rows = list(ex.map(build, names))
    bad = [r for r in rows if "error" in r]
    rows = sorted((r for r in rows if "error" not in r), key=lambda r: r["name"].lower())
    for r in rows:
        r["name"] = r["name"][0].upper() + r["name"][1:]
    used = {}   # two skies may end up with one name: the second gets a number
    for r in rows:
        n = used[r["name"].lower()] = used.get(r["name"].lower(), 0) + 1
        if n > 1:
            r["name"] += f" ({n})"
    with open(os.path.join(OUT, "skies.json"), "w") as f:
        json.dump(rows, f, separators=(",", ":"))
    keep = {r["id"] for r in rows}
    for d in ("thumb", "view", "zip", "meta"):   # built files of skies that are no longer listed
        for f in os.listdir(os.path.join(OUT, d)):
            if os.path.splitext(f)[0] not in keep:
                os.remove(os.path.join(OUT, d, f))
    print(len(rows), "skies,", sum(r["bytes"] for r in rows) >> 20, "MB of zips; skipped:", bad)
