#!/usr/bin/env python3
"""Compile terms/*.yaml into one terms.json, and refuse anything broken.

Runs inside the Docker build, so a bad entry fails `docker compose up --build`
instead of shipping a dictionary with a dead link in it.

    python3 build.py terms/ out/terms.json

One file per class. Later files may also *extend* a term an earlier class
introduced - an entry with only `id` and `seen` adds that class's steps to it:

    - id: idor
      seen: [D3]
"""
import json
import re
import sys
from pathlib import Path

import yaml

GROUPS = ["The web", "Status codes", "Staying logged in", "Burp Suite",
          "Techniques", "Bugs", "The job"]
FIELDS = {"id", "term", "aka", "group", "means", "burp", "why", "seen"}
REQUIRED = ("id", "term", "group", "means", "why")
ID_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
STEP_RE = re.compile(r"^[FD]\d{1,2}$")          # Solo steps (S..) are refused on purpose
LINK_RE = re.compile(r"\[\[([^\]|]+)(?:\|[^\]]+)?\]\]")
MAX_WORDS = 60


def main(src, dest):
    errors, warnings = [], []
    terms, order = {}, []
    classes = []

    files = sorted(Path(src).glob("*.yaml"))
    docs = []
    for f in files:
        doc = yaml.safe_load(f.read_text(encoding="utf-8")) or {}
        if not doc.get("class") or not isinstance(doc.get("terms"), list):
            errors.append(f"{f.name}: needs `class:` and a `terms:` list")
            continue
        docs.append((doc.get("order", 999), f.name, doc))
    docs.sort()

    for _, fname, doc in docs:
        cls = str(doc["class"])
        classes.append(cls)
        for i, t in enumerate(doc["terms"]):
            where = f"{fname} #{i + 1}"
            if not isinstance(t, dict) or "id" not in t:
                errors.append(f"{where}: every entry needs an id")
                continue
            tid = str(t["id"])
            where = f"{fname} [{tid}]"

            unknown = set(t) - FIELDS
            if unknown:
                errors.append(f"{where}: unknown field(s) {sorted(unknown)}")

            seen = [str(s) for s in (t.get("seen") or [])]
            bad = [s for s in seen if not STEP_RE.match(s)]
            if bad:
                errors.append(f"{where}: seen {bad} - only F/D steps (never Solo)")

            # an extension: adds this class's steps to an earlier term
            if set(t) <= {"id", "seen"}:
                if tid not in terms:
                    errors.append(f"{where}: extends a term that doesn't exist")
                else:
                    terms[tid]["seen"].append({"class": cls, "steps": seen})
                continue

            if tid in terms:
                errors.append(f"{where}: id already used by {terms[tid]['class']}")
                continue
            if not ID_RE.match(tid):
                errors.append(f"{where}: id must be lowercase-with-dashes")
            for k in REQUIRED:
                if not str(t.get(k) or "").strip():
                    errors.append(f"{where}: missing `{k}`")
            if t.get("group") not in GROUPS:
                errors.append(f"{where}: group must be one of {GROUPS}")

            means = " ".join(str(t.get("means", "")).split())
            why = " ".join(str(t.get("why", "")).split())
            words = len((means + " " + why).split())
            if words > MAX_WORDS:
                warnings.append(f"{where}: {words} words (aim for {MAX_WORDS} or fewer)")

            terms[tid] = {
                "id": tid,
                "term": str(t.get("term", "")).strip(),
                "aka": str(t.get("aka") or "").strip(),
                "group": t.get("group"),
                "means": means,
                "burp": str(t.get("burp") or "").rstrip(),
                "why": why,
                "class": cls,
                "seen": [{"class": cls, "steps": seen}] if seen else [],
            }
            order.append(tid)

    # every [[link]] must land on a real term
    for tid in order:
        for field in ("means", "why"):
            for target in LINK_RE.findall(terms[tid][field]):
                if target not in terms:
                    errors.append(f"[{tid}] {field}: links to [[{target}]], which doesn't exist")

    for w in warnings:
        print(f"warning: {w}", file=sys.stderr)
    if errors:
        for e in errors:
            print(f"error: {e}", file=sys.stderr)
        sys.exit(f"\n{len(errors)} error(s) - nothing built.")

    Path(dest).parent.mkdir(parents=True, exist_ok=True)
    Path(dest).write_text(json.dumps({
        "classes": classes,
        "groups": GROUPS,
        "terms": [terms[t] for t in order],
    }, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(order)} terms from {len(classes)} class(es) -> {dest}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
