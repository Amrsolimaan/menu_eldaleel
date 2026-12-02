#!/usr/bin/env python3
"""Self-hosted font pipeline (plan §2.13, §7.5).

Builds the subset .woff2 files of a template, checks the Arabic glyph
requirements, measures metric-matched fallback overrides, writes the
@font-face block between the `@fonts:begin/end` markers of the template's
tokens.css, and records everything in scripts/fonts.lock.json.

Usage:
    python scripts/subset-fonts.py --src <dir with the source files> [--template restaurant]

Source files are the upstream OFL releases listed in CONFIG (download them
into an empty directory first; their sha256 is verified). Requires
`fonttools[woff]` (fontTools + brotli). Exit code 1 when a required glyph is
missing or a source hash differs.
"""
import argparse
import hashlib
import io
import json
import os
import re
import shutil
import sys

from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GOOGLE = "https://raw.githubusercontent.com/google/fonts/main/ofl"

# Unicode ranges (plan §7.5).
SUBSETS = {
    "arabic": "U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F, U+2010-2011, U+204F, U+2E41, U+25CC",
    "latin": "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+2074, U+20AC, U+2122, U+2190-2193, U+2212, U+2215, U+FEFF, U+FFFD",
}

# Glyph requirements (plan §7.5). Checked in the cmap of the subset file.
ARABIC_LETTERS = [chr(c) for c in range(0x0621, 0x063B)] + [chr(c) for c in range(0x0641, 0x064B)]
REQUIRED = {
    "arabic": {
        "letters (incl. ي ى ة أ إ آ ؤ ئ ء)": ARABIC_LETTERS + ["\u0671"],
        "tatweel": ["\u0640"],
        "tashkeel U+064B–0652": [chr(c) for c in range(0x064B, 0x0653)],
        "Arabic punctuation ، ؛ ؟": ["\u060C", "\u061B", "\u061F"],
        "Arabic-Indic digits ٠–٩": [chr(c) for c in range(0x0660, 0x066A)],
        "Arabic percent / decimal / thousands ٪ ٫ ٬": ["\u066A", "\u066B", "\u066C"],
    },
    "latin": {
        "ASCII letters + digits": [chr(c) for c in range(0x30, 0x3A)] + [chr(c) for c in range(0x41, 0x5B)] + [chr(c) for c in range(0x61, 0x7B)],
        "symbols × – · • “ ”": ["\u00D7", "\u2013", "\u00B7", "\u2022", "\u201C", "\u201D"],
    },
}
# Plan §7.5: if the display face lacks these, numbers fall back to the next
# family in the design's stack ("Lalezar", "Readex Pro", …): warn, not fail.
SOFT = {"Arabic-Indic digits ٠–٩", "Arabic percent / decimal / thousands ٪ ٫ ٬"}
REQUIRED_FEATURES = ["init", "medi", "fina"]  # contextual forms (isolated/final Yaa, …)

SAMPLE = {
    "arabic": "مشويات برجر بيتزا سلطات حلويات مشروبات سخنة القائمة اختياراتي ضيف للطلب",
    "latin": "Grills burgers pizza salads desserts hot drinks the menu add to my picks",
}

CONFIG = {
    "restaurant": {
        "fallback": {"local": "Tahoma", "file": r"C:\Windows\Fonts\tahoma.ttf"},
        "families": [
            {
                "slug": "lalezar", "family": "Lalezar", "role": "display",
                "source": "Lalezar-Regular.ttf", "url": f"{GOOGLE}/lalezar/Lalezar-Regular.ttf",
                "sha256": "7b80807bc831f141de0f7dcf6816412bf0c548968d548c5156ca388733390ea9",
                "license": "Lalezar-OFL.txt", "license_url": f"{GOOGLE}/lalezar/OFL.txt",
                "weight": "400", "axes": None, "soft_ok": True,
            },
            {
                "slug": "readex-pro", "family": "Readex Pro", "role": "body",
                "source": "ReadexPro-VF.ttf", "url": f"{GOOGLE}/readexpro/ReadexPro%5BHEXP%2Cwght%5D.ttf",
                "sha256": "268bba7e1e8f3b14d798b3fb0e40ebaa3fc39308c9ac0020e2faf6df181cc30e",
                "license": "ReadexPro-OFL.txt", "license_url": f"{GOOGLE}/readexpro/OFL.txt",
                # Design weights: 300 declared, 400–700 used (plan §7.5). HEXP pinned to its default.
                "weight": "300 700", "axes": {"wght": (300, 700)}, "soft_ok": False,
            },
        ],
    },
    # Universal (plan §7.5, owner D11): IBM Plex Sans Arabic, four static weights;
    # 400 + 700 are preloaded (registry), 500 / 600 load on use.
    "universal": {
        "fallback": {"local": "Tahoma", "file": r"C:\Windows\Fonts\tahoma.ttf"},
        "families": [
            {
                "slug": f"ibm-plex-sans-arabic-{w}", "family": "IBM Plex Sans Arabic", "role": "body",
                "source": f"IBMPlexSansArabic-{name}.ttf", "url": f"{GOOGLE}/ibmplexsansarabic/IBMPlexSansArabic-{name}.ttf",
                "sha256": sha, "license": "IBMPlexSansArabic-OFL.txt", "license_url": f"{GOOGLE}/ibmplexsansarabic/OFL.txt",
                "weight": str(w), "axes": None, "soft_ok": False,
            }
            for w, name, sha in [
                (400, "Regular", "6f611412270a132bbac838da9259d4c68569b4175f3b3b8fa3fa36a30b56dab9"),
                (500, "Medium", "b8363ab9f733dfa4f8e96b8b2102c24b5cf4110fb96d1d3d9a9412f6fb49cf74"),
                (600, "SemiBold", "597bd5502e5997be4414e4c9c88834b30ff3784250c84f20bce2b20e53ebd467"),
                (700, "Bold", "691e0c891a38637ae6bbdb69700f8042cb0724a137bee615068ffdb92244f61f"),
            ]
        ],
    },
    # Retail (plan §7.5, W8): Reem Kufi 700 only (every display rule of the design
    # uses 700; the Google link's 500/600 are unused) + Readex Pro, the same
    # source and settings as restaurant (owner D25: its own copy under /fonts/retail/).
    "retail": {
        "fallback": {"local": "Tahoma", "file": r"C:\Windows\Fonts\tahoma.ttf"},
        "families": [
            {
                "slug": "reem-kufi-700", "family": "Reem Kufi", "role": "display",
                "source": "ReemKufi-VF.ttf", "url": f"{GOOGLE}/reemkufi/ReemKufi%5Bwght%5D.ttf",
                "sha256": "33ead1986cd48c138c4d906c9e5a6341877268461f97623409a2014de1cd4aa4",
                "license": "ReemKufi-OFL.txt", "license_url": f"{GOOGLE}/reemkufi/OFL.txt",
                # static 700 instance; ٪ ٫ fall back to Readex Pro through the stack (soft)
                "weight": "700", "axes": {"wght": 700}, "soft_ok": True,
            },
            {
                "slug": "readex-pro", "family": "Readex Pro", "role": "body",
                "source": "ReadexPro-VF.ttf", "url": f"{GOOGLE}/readexpro/ReadexPro%5BHEXP%2Cwght%5D.ttf",
                "sha256": "268bba7e1e8f3b14d798b3fb0e40ebaa3fc39308c9ac0020e2faf6df181cc30e",
                "license": "ReadexPro-OFL.txt", "license_url": f"{GOOGLE}/readexpro/OFL.txt",
                "weight": "300 700", "axes": {"wght": (300, 700)}, "soft_ok": False,
            },
        ],
    },
    # Boutique (plan §7.5, W11 set C / D27): El Messiri 700 (Ar + Lat), Readex Pro
    # (Ar + Lat), Rubik 500 (Ar + Lat, LetterBoard) and Rubik 700 (Latin only,
    # TapeMeasure sizes). Rubik is never preloaded and stays deferred.
    "boutique": {
        "fallback": {"local": "Tahoma", "file": r"C:\Windows\Fonts\tahoma.ttf"},
        "families": [
            {
                "slug": "el-messiri-700", "family": "El Messiri", "role": "display",
                "source": "ElMessiri-VF.ttf", "url": f"{GOOGLE}/elmessiri/ElMessiri%5Bwght%5D.ttf",
                "sha256": "5d58d5259d2accccba39cffe12e1226e88b6afc5150e3605eb2a9c2fe06ccab0",
                "license": "ElMessiri-OFL.txt", "license_url": f"{GOOGLE}/elmessiri/OFL.txt",
                "weight": "700", "axes": {"wght": 700}, "soft_ok": False,
            },
            {
                "slug": "readex-pro", "family": "Readex Pro", "role": "body",
                "source": "ReadexPro-VF.ttf", "url": f"{GOOGLE}/readexpro/ReadexPro%5BHEXP%2Cwght%5D.ttf",
                "sha256": "268bba7e1e8f3b14d798b3fb0e40ebaa3fc39308c9ac0020e2faf6df181cc30e",
                "license": "ReadexPro-OFL.txt", "license_url": f"{GOOGLE}/readexpro/OFL.txt",
                "weight": "300 700", "axes": {"wght": (300, 700)}, "soft_ok": False,
            },
            {
                "slug": "rubik-500", "family": "Rubik", "role": "board",
                "source": "Rubik-VF.ttf", "url": f"{GOOGLE}/rubik/Rubik%5Bwght%5D.ttf",
                "sha256": "1b3a7437ba2af80e465e773ed60c5036d1ba6ace492d89046dbcf18fb31e4e88",
                "license": "Rubik-OFL.txt", "license_url": f"{GOOGLE}/rubik/OFL.txt",
                "weight": "500", "axes": {"wght": 500}, "soft_ok": False,
            },
            {
                "slug": "rubik-700", "family": "Rubik", "role": "board",
                "source": "Rubik-VF.ttf", "url": f"{GOOGLE}/rubik/Rubik%5Bwght%5D.ttf",
                "sha256": "1b3a7437ba2af80e465e773ed60c5036d1ba6ace492d89046dbcf18fb31e4e88",
                "license": "Rubik-OFL.txt", "license_url": f"{GOOGLE}/rubik/OFL.txt",
                "weight": "700", "axes": {"wght": 700}, "soft_ok": False,
                "subsets": ["latin"],
            },
        ],
    },
}


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 16), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_ranges(spec):
    out = set()
    for part in spec.split(","):
        part = part.strip().replace("U+", "")
        if "-" in part:
            a, b = part.split("-")
            out.update(range(int(a, 16), int(b, 16) + 1))
        else:
            out.add(int(part, 16))
    return sorted(out)


def instanced(path, axes):
    font = TTFont(path)
    if axes and "fvar" in font:
        limits = {}
        for axis in font["fvar"].axes:
            if axis.axisTag in axes:
                limits[axis.axisTag] = axes[axis.axisTag]
            else:
                limits[axis.axisTag] = axis.defaultValue  # pin every other axis (e.g. HEXP)
        font = instancer.instantiateVariableFont(font, limits)
        # Round-trip so gvar holds an entry for every glyph (the subsetter
        # expects it; a partially instanced gvar omits delta-less glyphs).
        buf = io.BytesIO()
        font.save(buf)
        buf.seek(0)
        font = TTFont(buf)
    return font


def make_subset(font, unicodes, out_path):
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]  # keep Arabic shaping (init/medi/fina/rlig/mark/…)
    opts.hinting = False
    opts.desubroutinize = True
    opts.name_IDs = [0, 1, 2, 3, 4, 5, 6]  # keep copyright/licence/family names (OFL)
    opts.notdef_outline = True
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=unicodes)
    sub.subset(font)
    font.flavor = "woff2"
    font.save(out_path)


def features(font):
    if "GSUB" not in font or not font["GSUB"].table.FeatureList:
        return set()
    return {r.FeatureTag for r in font["GSUB"].table.FeatureList.FeatureRecord}


def avg_width(font, text):
    cmap = font.getBestCmap()
    hmtx = font["hmtx"]
    widths = [hmtx[cmap[ord(ch)]][0] for ch in text if ord(ch) in cmap]
    return (sum(widths) / len(widths)) / font["head"].unitsPerEm if widths else None


def metrics(font, fallback, text):
    upm = font["head"].unitsPerEm
    hhea = font["hhea"]
    target = avg_width(font, text)
    fb = avg_width(fallback, text)
    size_adjust = target / fb if target and fb else 1.0
    pct = lambda v: round(v * 100, 2)
    return {
        "size_adjust": pct(size_adjust),
        "ascent_override": pct(hhea.ascent / upm / size_adjust),
        "descent_override": pct(abs(hhea.descent) / upm / size_adjust),
        "line_gap_override": pct(hhea.lineGap / upm / size_adjust),
        "basis": f"hhea metrics; average advance of a {len(text)}-character sample vs {os.path.basename(fallback.reader.file.name)}",
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True, help="directory holding the upstream source files")
    ap.add_argument("--template", default="restaurant", choices=sorted(CONFIG))
    args = ap.parse_args()
    cfg = CONFIG[args.template]
    out_dir = os.path.join(ROOT, "public", "fonts", args.template)
    os.makedirs(out_dir, exist_ok=True)
    fallback = TTFont(cfg["fallback"]["file"])

    lock_path = os.path.join(ROOT, "scripts", "fonts.lock.json")
    lock = json.load(open(lock_path, encoding="utf-8")) if os.path.exists(lock_path) else {}
    entry = {"fallback_local": cfg["fallback"]["local"], "families": {}}
    faces, failed = [], False

    for fam in cfg["families"]:
        src = os.path.join(args.src, fam["source"])
        digest = sha256(src)
        if digest != fam["sha256"]:
            print(f"FAIL {fam['source']}: sha256 {digest} != {fam['sha256']}")
            failed = True
            continue
        shutil.copyfile(os.path.join(args.src, fam["license"]), os.path.join(out_dir, f"{fam['slug']}-OFL.txt"))
        base = instanced(src, fam["axes"])
        rec = {"source": {"url": fam["url"], "sha256": digest, "bytes": os.path.getsize(src)},
               "license": fam["license_url"], "weight": fam["weight"], "subsets": {}}
        want_subsets = fam.get("subsets", list(SUBSETS.keys()))
        for name in want_subsets:
            spec = SUBSETS[name]
            fname = f"{fam['slug']}-{name}.v1.woff2"
            out_path = os.path.join(out_dir, fname)
            make_subset(instanced(src, fam["axes"]), parse_ranges(spec), out_path)
            sub = TTFont(out_path)
            cmap = sub.getBestCmap()
            missing, warnings = {}, {}
            for label, chars in REQUIRED[name].items():
                miss = [f"U+{ord(c):04X}" for c in chars if ord(c) not in cmap]
                if miss:
                    (warnings if (fam["soft_ok"] and label in SOFT) else missing)[label] = miss
            feats = features(sub)
            if name == "arabic":
                lost = [f for f in REQUIRED_FEATURES if f not in feats]
                if lost:
                    missing["GSUB features"] = lost
            if missing:
                failed = True
            rec["subsets"][name] = {
                "file": f"/fonts/{args.template}/{fname}", "bytes": os.path.getsize(out_path),
                "glyphs": len(sub.getGlyphOrder()), "missing": missing, "warnings": warnings,
                "gsub": sorted(feats),
            }
            status = "FAIL" if missing else ("warn" if warnings else "ok")
            print(f"{status:4} {fname:34} {os.path.getsize(out_path):7d} B  missing={missing or '-'} warnings={warnings or '-'}")
            faces.append(
                f'@font-face{{ font-family: "{fam["family"]}"; src: url("/fonts/{args.template}/{fname}") format("woff2"); '
                f'font-weight: {fam["weight"]}; font-style: normal; font-display: swap; unicode-range: {spec}; }}'
            )
        m = metrics(base, fallback, SAMPLE["arabic"])
        rec["fallback_metrics"] = m
        key = fam["family"] if fam["family"] not in entry["families"] else f'{fam["family"]} {fam["weight"]}'
        entry["families"][key] = rec
        if any(f'"{fam["family"]} Fallback"' in x for x in faces):
            continue
        faces.append(
            f'@font-face{{ font-family: "{fam["family"]} Fallback"; src: local("{cfg["fallback"]["local"]}"); '
            f'size-adjust: {m["size_adjust"]}%; ascent-override: {m["ascent_override"]}%; '
            f'descent-override: {m["descent_override"]}%; line-gap-override: {m["line_gap_override"]}%; }}'
        )

    tokens = os.path.join(ROOT, "src", "templates", args.template, "tokens.css")
    css = open(tokens, encoding="utf-8").read()
    begin = "/* @fonts:begin — generated by scripts/subset-fonts.py; do not edit by hand */"
    end = "/* @fonts:end */"
    if begin not in css or end not in css:
        print(f"FAIL {tokens}: @fonts markers not found")
        sys.exit(1)
    head, rest = css.split(begin, 1)
    _, tail = rest.split(end, 1)
    css = head + begin + "\n" + "\n".join(faces) + "\n" + end + tail
    with open(tokens, "w", encoding="utf-8", newline="\n") as f:
        f.write(css)

    lock[args.template] = entry
    with open(lock_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(lock, f, ensure_ascii=False, indent=2)
        f.write("\n")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
