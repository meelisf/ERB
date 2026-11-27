"""ERB märksõnade vormistuse ühtlustus. Kasutus: puhasta.py CSV [--kirjuta]"""
import csv, re, sys, collections as C

KASITSI = {  # kirjavead, mida tähe-võti ei ühenda
    "Koolid - Tallinna Gümnaaskum - kutsed.": "Koolid - Tallinna Gümnaasium - kutsed.",
    "Kalendrid - Tallinna linna ja gümnaasiumitrükikoda (Dullo).":
        "Kalendrid - Tallinna linna ja gümnaasiumi trükikoda (Dullo).",
    "Vene-Rootsi sõda (1656-1661).": "Sõjategevus - Vene-Rootsi sõda (1656-1661).",
}

def vormista(m):
    m = re.sub(r"\s+", " ", m).strip()
    m = re.sub(r" (–|--) ", " - ", m)
    m = re.sub(r" -(?=[A-ZÄÖÜÕ])|(?<=\w)- (?=[A-ZÄÖÜÕ])", " - ", m)  # sidekriips suurtähe ees = tase
    m = re.sub(r"\b([A-ZÄÖÜ])\.(?=[A-ZÄÖÜ]\.)", r"\1. ", m)  # J.J. → J. J.
    m = re.sub(r" \. ", " - ", m)
    osad = [o.strip() for o in m.rstrip(".").split(" - ")]
    osad = [o.rstrip(".").strip() for o in osad if o.strip(" -")]
    return " - ".join(osad) + "." if osad else ""

def voti(m):
    return re.sub(r"[^0-9a-zäöüõšžå]", "", m.lower())

def main(tee, kirjuta):
    with open(tee, encoding="utf-8", newline="") as f:
        lugeja = csv.DictReader(f); valjad = lugeja.fieldnames; read = list(lugeja)
    loend = C.Counter()
    for r in read:
        for m in r["märksõna"].split(";"):
            if m.strip() and m.strip() != "NA": loend[vormista(m)] += 1
    ryhmad = C.defaultdict(list)
    for m, n in loend.items(): ryhmad[voti(m)].append((n, m))
    kanoon = {}
    for v in ryhmad.values():
        parim = max(v, key=lambda x: (x[0], x[1].count(" - ")))[1]
        for _, m in v: kanoon[m] = parim
    kanoon = {m: KASITSI.get(k, k) for m, k in kanoon.items()}
    muutused = C.Counter(); muudetud_ridu = 0
    for r in read:
        if r["märksõna"] in ("", "NA"): continue
        uus = ";".join(kanoon[vormista(m)] for m in r["märksõna"].split(";") if m.strip())
        if uus != r["märksõna"]:
            muudetud_ridu += 1
            for m in r["märksõna"].split(";"):
                if m.strip() and kanoon[vormista(m)] != m: muutused[(m, kanoon[vormista(m)])] += 1
            r["märksõna"] = uus
    for (a, b), n in sorted(muutused.items(), key=lambda x: x[0][1]):
        print(f"{n:4} {a!r}\n     → {b!r}")
    for m in sorted(set(kanoon.values())):
        if re.search(r"\w- [A-ZÄÖÜÕa-zäöüõ]|[^ja,] -\w|  |–", m) and not re.search(r"\w- ja ", m):
            print("KONTROLLI", repr(m))
    print(f"muudetud ridu {muudetud_ridu}, eri märksõnu enne {len(loend)}, pärast {len(set(kanoon.values()))}")
    if kirjuta:
        with open(tee, "w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=valjad, lineterminator=LT); w.writeheader(); w.writerows(read)

if __name__ == "__main__":
    tee = sys.argv[1]
    LT = "\r\n" if b"\r\n" in open(tee, "rb").read(5000) else "\n"
    main(tee, "--kirjuta" in sys.argv)
