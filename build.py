#!/usr/bin/env python3
"""
Valmistab ERB otsinguliidese andmefaili.

Loeb erb_1840.csv, lisab enb_books.tsv-st digiteeritud eksemplaride URL-id
ja kirjutab docs/data.json.

Kasutus:
    python3 build.py

Sõltuvused: ainult Pythoni standardteek.
"""
import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

# Ajapiir. Ainus koht, kus see number esineb — piiri nihutamiseks
# muuda ainult siin.
YEAR_LIMIT = 1840

ROOT = Path(__file__).resolve().parent
ERB_CSV = ROOT / "erb_1840.csv"
ENB_TSV = ROOT / "enb_books.tsv"
OUTPUT_JSON = ROOT / "docs" / "data.json"

# Veerud, mis on erb_1840.csv-s 100% tühjad — ballast.
EMPTY_COLUMNS = ("X922.a", "X922.d")

# Mitu tähemärki pealkirjast vastendusvõtmesse.
TITLE_KEY_LENGTH = 60

_PUNCTUATION = re.compile(r"[^a-zäöüõšžßåæœ0-9 ]")
_WHITESPACE = re.compile(r"\s+")


def clean_value(value):
    """'NA' on CSV-s tekstina — see tähendab puuduvat väärtust, mitte sisu."""
    if value is None:
        return ""
    stripped = str(value).strip()
    return "" if stripped == "NA" else stripped


def clean_record(record):
    """Puhastab väärtused ja eemaldab alati tühjad veerud."""
    return {
        key: clean_value(value)
        for key, value in record.items()
        if key not in EMPTY_COLUMNS
    }


def normalize_title(title):
    """
    Pealkirja vastendusvõti: väiketähed, kirjavahemärgid eemaldatud,
    tühikud kokku surutud, esimesed 60 tähemärki.

    Säilitab tähestiku:
    - Eesti (äöüõšž), saksa (ß), rootsi (å), ladina ligatuurid (æœ)
    Neid on säilitatud, sest korpus sisaldab peamiselt saksa (5622),
    ladina (2868) ja rootsi (300) tekste, ja nende tähtede eemaldamine
    pooldaks sõnad (näit. saksa 'muß' → 'mu').

    60 on kompromiss: vanade trükiste barokk-pealkirjad algavad tihti
    sarnaselt, aga transkriptsioonierinevused kuhjuvad pikemas tekstis.
    """
    if not title:
        return ""
    lowered = str(title).lower()
    without_punctuation = _PUNCTUATION.sub(" ", lowered)
    collapsed = _WHITESPACE.sub(" ", without_punctuation).strip()
    return collapsed[:TITLE_KEY_LENGTH]


def read_erb(path=ERB_CSV):
    """Loeb erb_1840.csv puhastatud kirjetena."""
    with open(path, encoding="utf-8", newline="") as handle:
        return [clean_record(row) for row in csv.DictReader(handle)]


def build_url_index(enb_rows):
    """
    Indeks võtmega (normaliseeritud pealkiri, aasta) -> URL-ide hulk.

    Hulk, mitte üksik väärtus: sama võtmega võib olla mitu kirjet ja
    peame teadma, kas nad on omavahel nõus.
    """
    index = defaultdict(set)
    for row in enb_rows:
        url = clean_value(row.get("access_uri"))
        if not url:
            continue
        key = (normalize_title(row.get("title")),
               clean_value(row.get("publication_date_cleaned")))
        index[key].add(url)
    return index


def resolve_url(index, title, year):
    """
    URL ainult siis, kui vastus on üheselt selge.

    Kui sama võtmega kirjed viitavad ERINEVATELE URL-idele, ei saa me
    teada, milline neist on õige — sel juhul jääb väli tühjaks.
    Vale link skanni juurde on halvem kui link puudu.
    """
    urls = index.get((normalize_title(title), clean_value(year)))
    if not urls or len(urls) > 1:
        return ""
    return next(iter(urls))


def add_urls(records, index):
    """Lisab igale kirjele 'url' välja. Tagastab lisatud URL-ide arvu."""
    added = 0
    for record in records:
        url = resolve_url(index, record.get("pealkiri"), record.get("aasta"))
        record["url"] = url
        if url:
            added += 1
    return added


# ESTERi kirjenumber on meie id ilma viimase margita (kontrollnumber).
# Naide: id b16114565 -> https://www.ester.ee/record=b1611456*est
_ESTER_ID = re.compile(r"^b\d{6,8}[0-9x]$")


def ester_id(raw_id):
    """
    Teisendab MARC 001 valja ESTERi kirjenumbriks.

    Kontrollnumber (viimane mark, vahel 'x') tuleb ara loigata - ilma
    selleta ESTER kirjet ei leia. Ootamatu kujuga vaartus lykatakse
    tagasi, et see ei satuks ehitatavasse URL-i.
    """
    value = clean_value(raw_id)
    if not _ESTER_ID.match(value):
        return ""
    return value[:-1]


def build_id_index(enb_rows):
    """Indeks votmega (normaliseeritud pealkiri, aasta) -> ESTERi ID-de hulk."""
    index = defaultdict(set)
    for row in enb_rows:
        eid = ester_id(row.get("id"))
        if not eid:
            continue
        key = (normalize_title(row.get("title")),
               clean_value(row.get("publication_date_cleaned")))
        index[key].add(eid)
    return index


def resolve_ester_id(index, title, year):
    """
    ESTERi ID ainult ainsa vaste korral.

    Erinevalt URL-idest ei saa siin vasted kunagi "kokku langeda": iga
    enb_books kirje on omaette ESTERi kirje, nii et mitmene vaste
    tahendab alati, et me ei tea, milline neist on oige.
    """
    ids = index.get((normalize_title(title), clean_value(year)))
    if not ids or len(ids) > 1:
        return ""
    return next(iter(ids))


def add_ester_ids(records, index):
    """Lisab igale kirjele 'ester_id' valja. Tagastab lisatud ID-de arvu."""
    added = 0
    for record in records:
        eid = resolve_ester_id(index, record.get("pealkiri"), record.get("aasta"))
        record["ester_id"] = eid
        if eid:
            added += 1
    return added


def read_enb(path=ENB_TSV):
    """
    Loeb enb_books.tsv kuni-YEAR_LIMIT kirjed.

    Fail on 185 MB ja seetõttu .gitignore'is — loeme voona, mitte mällu.
    csv.field_size_limit on vajalik, sest mõned väljad on väga pikad.
    """
    csv.field_size_limit(10 ** 9)
    with open(path, encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle, delimiter="\t"):
            try:
                year = int(row["publication_date_cleaned"])
            except (ValueError, TypeError, KeyError):
                continue
            if year <= YEAR_LIMIT:
                yield row


def main():
    if not ERB_CSV.exists():
        sys.exit(f"Puudub {ERB_CSV}")
    records = read_erb()
    print(f"Loetud {len(records)} kirjet failist {ERB_CSV.name}")

    if ENB_TSV.exists():
        # Fail on 185 MB — loeme selle ÜHE korra ja ehitame mõlemad
        # indeksid korraga, mitte kaks eraldi läbikäiku.
        url_index = defaultdict(set)
        id_index = defaultdict(set)
        for row in read_enb():
            key = (normalize_title(row.get("title")),
                   clean_value(row.get("publication_date_cleaned")))
            url = clean_value(row.get("access_uri"))
            if url:
                url_index[key].add(url)
            eid = ester_id(row.get("id"))
            if eid:
                id_index[key].add(eid)

        added = add_urls(records, url_index)
        print(f"Lisatud {added} URL-i ({added / len(records) * 100:.1f}%)")
        added_ids = add_ester_ids(records, id_index)
        print(f"Lisatud {added_ids} ESTERi ID-d "
              f"({added_ids / len(records) * 100:.1f}%)")
    else:
        # enb_books.tsv on .gitignore'is — leht peab ehituma ka ilma selleta,
        # lihtsalt ilma linkideta digiteeritud eksemplaridele ja ESTERisse.
        for record in records:
            record["url"] = ""
            record["ester_id"] = ""
        print(f"HOIATUS: {ENB_TSV.name} puudub, linke ei lisata.")
        print("Laadi alla: https://doi.org/10.5281/zenodo.14083326")

    OUTPUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT_JSON, "w", encoding="utf-8") as handle:
        json.dump(records, handle, ensure_ascii=False)
    size_mb = OUTPUT_JSON.stat().st_size / 1e6
    print(f"Kirjutatud {OUTPUT_JSON} ({size_mb:.1f} MB)")


if __name__ == "__main__":
    main()
