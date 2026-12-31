#!/usr/bin/env python3
"""Compares every daily reading with the World English Bible, word for word.

Download eng-web_vpl.zip from https://ebible.org/Scriptures/ and unpack it in an empty folder outside this one. Then:
    python3 -I tools/check-readings.py /that/folder/eng-web_vpl.txt
"""
import json
import pathlib
import re
import sys

BOOKS = {"MRK": "MAR", "JHN": "JOH", "PHP": "PHI", "JAS": "JAM", "1JN": "1JO"}      # bible.com's short name -> ebible.org's
NAMES = {"PSA": "Psalm", "PRO": "Proverbs", "MAT": "Matthew", "MRK": "Mark", "LUK": "Luke", "JHN": "John", "ROM": "Romans", "1CO": "1 Corinthians", "2CO": "2 Corinthians",
         "GAL": "Galatians", "EPH": "Ephesians", "PHP": "Philippians", "COL": "Colossians", "HEB": "Hebrews", "JAS": "James", "1PE": "1 Peter", "1JN": "1 John"}
HEADING = re.compile(r"(?:(?:For the Chief Musician|By the sons of Korah|According to Alamoth|To Jeduthun|A Psalm by David|A Song of Ascents|By David)\. )+")


def plain(s):
    return " ".join(re.sub("[“”]", '"', re.sub("[‘’]", "'", s.replace("¶", ""))).split())


web = {}
for line in pathlib.Path(sys.argv[1]).read_text("utf-8-sig").splitlines():
    if m := re.match(r"(\w+) (\d+):(\d+) (.*)", line):
        web[m[1], int(m[2]), int(m[3])] = m[4]
src = (pathlib.Path(__file__).resolve().parent.parent / "web/js/readings.js").read_text("utf-8")
rows = [json.loads("[" + r + "]") for r in re.findall(r"^  \[(.*)\],$", src, re.M)]
bad, seen = [], set()
for ref, code, words, ask in rows:
    book, chapter, verses = code.split(".")
    a, _, z = verses.partition("-")
    span = range(int(a), int(z or a) + 1)
    found = [web.get((BOOKS.get(book, book), int(chapter), v)) for v in span]
    if ref != f"{NAMES[book]} {chapter}:{verses}" or not 1 <= len(span) <= 4 or None in found:
        bad.append(f"{ref}: no such passage, or not 1 to 4 verses")
        continue
    if book == "PSA" and span[0] == 1:
        found[0] = HEADING.sub("", found[0], count=1)
    if plain(" ".join(found)) != plain(words):
        bad.append(f"{ref}:\n  here   {plain(words)}\n  source {plain(' '.join(found))}")
    for v in span:
        if (book, chapter, v) in seen:
            bad.append(f"{ref}: verse {v} is used twice")
        seen.add((book, chapter, v))
print("\n".join(bad) or f"  ok  all {len(rows)} readings match the World English Bible word for word, none used twice")
sys.exit(bool(bad) or not rows)
