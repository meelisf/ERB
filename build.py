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


def main():
    if not ERB_CSV.exists():
        sys.exit(f"Puudub {ERB_CSV}")
    records = read_erb()
    print(f"Loetud {len(records)} kirjet failist {ERB_CSV.name}")
    OUTPUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT_JSON, "w", encoding="utf-8") as handle:
        json.dump(records, handle, ensure_ascii=False)
    print(f"Kirjutatud {OUTPUT_JSON}")


if __name__ == "__main__":
    main()
