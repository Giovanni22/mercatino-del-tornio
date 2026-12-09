#!/usr/bin/env python3
"""build_catalog.py — rigenera js/products.js dal catalogo Google Drive.

Uso:
  python3 tools/build_catalog.py <ID_CARTELLA_DRIVE> [--prev js/products.js] [--out js/products.js]

L'ID cartella è la parte finale dell'URL di condivisione di Google Drive:
https://drive.google.com/drive/folders/<ID_CARTELLA_DRIVE>

Regole (validate sul catalogo reale 2024–2026):
- categoria      = cartella di 1° livello, prima lettera maiuscola
- sottocategoria = eventuali sottocartelle annidate unite da " – ",
                   ogni segmento con la prima lettera maiuscola
- prezzo         = ultimo importo nel nome dell'ULTIMA cartella del gruppo
                   (es. "350€", "24,50 euro", "160e"); i punti delle migliaia
                   vengono rimossi, la virgola è il separatore decimale
- esclusi        = file/cartelle che iniziano per ".trashed-" e cartelle con
                   "NON DISPONIBILE" nel nome (con tutto il loro contenuto)
- stabilità      = i prodotti già presenti (riconosciuti dal file ID Drive
                   nell'URL immagine) mantengono id e codice MT-xxxx; i nuovi
                   ricevono gli id/codici progressivi successivi; gli id dei
                   file rimossi dal Drive vanno in pensione e non riusati

Solo libreria standard di Python, nessuna dipendenza.
"""

import argparse
import html
import json
import re
import sys
import time
import unicodedata
import urllib.request

UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"}
LIST_URL = "https://drive.google.com/embeddedfolderview?id={fid}#list"
ENTRY_RE = re.compile(
    r'<div class="flip-entry" id="entry-([A-Za-z0-9_-]+)"([\s\S]{0,3000}?)flip-entry-title">([^<]*)'
)
TRASHED = ".trashed-"
NONDISP = "NON DISPONIBILE"


def fetch_listing(fid, tries=3):
    """HTML dell'elenco di una cartella Drive (embeddedfolderview)."""
    url = LIST_URL.format(fid=fid)
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:  # rete Render/Drive a volte lenta: riprova
            last = e
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"impossibile leggere la cartella {fid}: {last}")


def parse_listing(raw):
    """[(id, titolo, is_folder)] nell'ordine di visualizzazione Drive."""
    out = []
    for m in ENTRY_RE.finditer(raw):
        fid, mid, title = m.group(1), m.group(2), html.unescape(m.group(3))
        out.append((fid, title, "drive/folders/" in mid))
    return out


def scan(root_fid):
    """Scansione ricorsiva: [(categoria, [segmenti sottocartella], fid, nomefile, folder?)]"""
    rows = []
    queue = [("", root_fid)]  # (percorso relativo, id cartella)
    seen = 0
    while queue:
        path, fid = queue.pop(0)
        seen += 1
        if seen % 10 == 0:
            print(f"  … {seen} cartelle scansionate, {len(rows)} voci", file=sys.stderr)
        for eid, title, is_folder in parse_listing(fetch_listing(fid)):
            if title.startswith(TRASHED):
                continue
            if is_folder and NONDISP in title.upper():
                continue
            if is_folder:
                queue.append((path + "/" + title if path else title, eid))
            else:
                cat, *subs = path.split("/") if path else [""]
                if not cat:
                    continue  # file sciolti nella cartella radice: nessuna categoria
                rows.append((cat, subs, eid, title))
        time.sleep(0.15)
    return rows


def norm_seg(s):
    """Collassa gli spazi e mette la maiuscola solo alla prima lettera."""
    s = re.sub(r"\s+", " ", s).strip()
    return (s[:1].upper() + s[1:]) if s else s


def slugify(s):
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    return s or "n-a"


def price_of(name):
    """Ultimo importo nel nome della cartella, come numero (None se assente)."""
    best = None
    for m in re.finditer(r"(\d[\d.,]*)\s*(?:€|euro)", name, re.I):
        t = m.group(1)
        if "." in t and "," in t:
            t = t.replace(".", "")  # punto delle migliaia
        elif re.fullmatch(r"\d{1,3}(\.\d{3})+", t):
            t = t.replace(".", "")  # "1.350" -> 1350
        try:
            best = float(t.replace(",", "."))
        except ValueError:
            pass
    if best is None:
        m = re.search(r"(\d[\d.,]*)\s*e$", name.strip(), re.I)  # es. "160e"
        if m:
            t = m.group(1).rstrip(".,")
            try:
                best = float(t.replace(",", "."))
            except ValueError:
                pass
    return best


def fid_of(p):
    m = re.search(r"[?&]id=([A-Za-z0-9_-]+)", p.get("img", ""))
    return m.group(1) if m else None


def build(root_fid, prev_path, out_path):
    print("Scansione Google Drive…", file=sys.stderr)
    rows = scan(root_fid)
    print(f"File validi trovati: {len(rows)}", file=sys.stderr)

    # ---- catalogo precedente: mappa file ID -> prodotto (id/codice stabili)
    prev = None
    old_by_fid, old_max = {}, 0
    if prev_path:
        try:
            raw = open(prev_path, encoding="utf-8").read()
            prev = json.loads(raw.split("=", 1)[1].strip().rstrip(";"))
            for p in prev["products"]:
                f = fid_of(p)
                if f:
                    old_by_fid.setdefault(f, p)
                n = int(re.sub(r"\D", "", p["id"]) or 0)
                old_max = max(old_max, n)
        except FileNotFoundError:
            print("Nessun catalogo precedente: tutti i prodotti saranno nuovi",
                  file=sys.stderr)

    # ---- raggruppamento: categoria -> sottocategoria -> file (ordine Drive)
    cats = {}          # nome cat -> {"sub_order": [nomi], "groups": {sub: [row]}}
    cat_order = []
    for cat, subs, fid, fname in rows:
        cname = norm_seg(cat)
        sname = " – ".join(norm_seg(s) for s in subs) if subs else None
        if cname not in cats:
            cats[cname] = {"sub_order": [], "groups": {}}
            cat_order.append(cname)
        c = cats[cname]
        if sname not in c["groups"]:
            c["groups"][sname] = []
            if sname is not None:
                c["sub_order"].append(sname)
        c["groups"][sname].append((fid, fname))

    # ---- ordine categorie: quello del vecchio catalogo, poi le nuove
    old_cat_order = [c["name"] for c in prev["categories"]] if prev else []
    def cat_key(name):
        low = [n.lower() for n in old_cat_order]
        return low.index(name.lower()) if name.lower() in low else len(old_cat_order)
    cat_order.sort(key=lambda n: (cat_key(n), n.lower()))

    # ---- costruzione prodotti
    products = []
    next_num = old_max
    used_fids = set()

    for cname in cat_order:
        c = cats[cname]
        old_c = next((o for o in (prev["categories"] if prev else [])
                      if o["name"].lower() == cname.lower()), None)
        old_sub_order = [s["name"] for s in old_c["subcategories"]] if old_c else []

        # ordine sottocategorie: file diretti in categoria, poi vecchio ordine,
        # poi le nuove nell'ordine di visualizzazione Drive
        def sub_key(name):
            low = [s.lower() for s in old_sub_order]
            return low.index(name.lower()) if name.lower() in low else len(old_sub_order)
        named = sorted((s for s in c["groups"] if s is not None),
                       key=lambda s: (sub_key(s), s.lower()))
        sub_order = ([None] if None in c["groups"] else []) + named

        for sname in sub_order:
            group = c["groups"].get(sname)
            if not group:
                continue
            # sopravvissuti (stesso file ID) nell'ordine del vecchio catalogo…
            old_pos = {p["id"]: i for i, p in enumerate(prev["products"])} if prev else {}
            keep, fresh = [], []
            for fid, fname in group:
                if fid in old_by_fid:
                    keep.append((old_pos.get(old_by_fid[fid]["id"], 10**9), old_by_fid[fid]))
                    used_fids.add(fid)
                else:
                    fresh.append((fid, fname))
            keep.sort(key=lambda kf: kf[0])
            # …poi i nuovi, nell'ordine di visualizzazione Drive
            items = [p for _pos, p in keep] + fresh
            gname = sname if sname is not None else cname
            for k, item in enumerate(items, 1):
                if isinstance(item, dict):
                    p = item
                else:
                    fid, fname = item
                    next_num += 1
                    p = {
                        "id": f"p{next_num}",
                        "code": f"MT-{next_num:04d}",
                        "ref": fname,
                    }
                p["name"] = gname
                p["title"] = f"{gname} — n. {k}"
                p["category"] = cname
                p["subcategory"] = sname
                p["price"] = None
                if "img" not in p:
                    fid = item[0]
                    p["img"] = f"https://drive.google.com/thumbnail?id={fid}&sz=w800"
                    p["imgLarge"] = f"https://drive.google.com/thumbnail?id={fid}&sz=w1600"
                products.append(p)

    # prezzi: ultimo importo nel nome dell'ultima cartella di ogni sottocategoria
    sub_price = {}
    for cname in cat_order:
        for sname, group in cats[cname]["groups"].items():
            if sname is None:
                continue
            last_seg = sname.split(" – ")[-1]
            sub_price[(cname, sname)] = price_of(last_seg)
    for p in products:
        key = (p["category"], p["subcategory"])
        if key in sub_price:
            p["price"] = sub_price[key]

    # ---- categorie: conteggi e sottocategorie
    categories = []
    for cname in cat_order:
        prods = [p for p in products if p["category"] == cname]
        if not prods:
            continue  # categoria svuotata: fuori dal catalogo
        subs = []
        for sname in cats[cname]["sub_order"]:
            sp = [p for p in prods if p["subcategory"] == sname]
            if not sp:
                continue
            subs.append({
                "name": sname,
                "slug": slugify(sname),
                "price": sub_price.get((cname, sname)),
                "count": len(sp),
            })
        categories.append({
            "name": cname,
            "slug": slugify(cname),
            "count": len(prods),
            "subcategories": subs,
        })

    gone = [p for f, p in old_by_fid.items() if f not in used_fids]
    summary = {
        "prodotti": len(products),
        "categorie": len(categories),
        "nuovi": sum(1 for p in products if int(re.sub(r"\D", "", p["id"])) > old_max),
        "sopravvissuti": sum(1 for f in used_fids if f in old_by_fid),
        "rimossi": len(gone),
    }
    print("Riepilogo: " + json.dumps(summary, ensure_ascii=False), file=sys.stderr)
    for p in gone:
        print(f"  rimosso: {p['id']} {p['category']} / {p['ref']}", file=sys.stderr)

    # ---- scrittura
    doc = {"categories": categories, "products": products}
    body = json.dumps(doc, ensure_ascii=False, separators=(",", ":"))
    with open(out_path, "w", encoding="utf-8") as fh:
        fh.write(f"// Catalogo generato automaticamente — {len(products)} prodotti"
                 f" — non modificare a mano\n")
        fh.write(f"window.CATALOG = {body};\n")
    print(f"OK {out_path} ({len(products)} prodotti, {len(categories)} categorie)")


def main():
    ap = argparse.ArgumentParser(description="Rigenera js/products.js da Google Drive")
    ap.add_argument("folder_id", help="ID della cartella Google Drive (parte finale dell'URL)")
    ap.add_argument("--prev", default="js/products.js",
                    help="catalogo precedente per la stabilità di id e codici MT (default: js/products.js)")
    ap.add_argument("--out", default="js/products.js", help="file di output")
    a = ap.parse_args()
    build(a.folder_id, a.prev, a.out)


if __name__ == "__main__":
    main()
