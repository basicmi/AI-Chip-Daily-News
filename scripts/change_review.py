#!/usr/bin/env python3
"""Compare catalog snapshots; optionally observe public source content without changing facts."""
import argparse
import hashlib
import json
import subprocess
from datetime import date, datetime, timezone
from pathlib import Path
from source_health import assess_source, read_json

ROOT = Path(__file__).resolve().parents[1]

def claims(catalog):
    result = {}
    for product in catalog["products"]:
        urls = {s["id"]: s["url"] for s in product["sources"]}
        for spec in product["specs"]:
            key = product["id"] + ":" + spec["key"]
            result[key] = {**spec, "productId": product["id"],
                           "sourceUrl": urls[spec["sourceId"]]}
    return result

def diff_claims(before, after):
    return [{"claimId": key, "kind": "added" if key not in before else
             "removed" if key not in after else "changed",
             "before": before.get(key), "after": after.get(key)}
            for key in sorted(before.keys() | after.keys())
            if before.get(key) != after.get(key)]

def compare_observations(previous, current):
    events = []
    for key, item in sorted(current.items()):
        old = previous.get(key)
        if item.get("status") != "ok":
            kind = "observation_failed"
        elif not old or old.get("status") != "ok" or old.get("url") != item.get("url"):
            kind = "baseline"
        elif old.get("sha256") != item.get("sha256"):
            kind = "content_changed"
        else:
            kind = "unchanged"
        events.append({"sourceId": key, "kind": kind, "before": old, "after": item})
    return events

def review_queue(registry, today, observations=()):
    changes = {e["sourceId"]: e["kind"] for e in observations
               if e["kind"] in ("content_changed", "observation_failed")}
    rows = []
    for source in registry["sources"]:
        health, due = assess_source(source, today)
        if health == "retired":
            continue
        reasons = []
        if health != "verified_current":
            reasons.append(health)
        if source["id"] in changes:
            reasons.append(changes[source["id"]])
        if reasons:
            priority = 0 if any(r in reasons for r in ("content_changed", "needs_review", "overdue")) else 1
            rows.append({"sourceId": source["id"], "url": source["url"],
                         "priority": priority, "reasons": reasons,
                         "reviewDue": due.isoformat() if due else None,
                         "references": source["references"]})
    return sorted(rows, key=lambda r: (r["priority"], -len(r["references"]), r["sourceId"]))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", help="Git revision containing previous product catalog")
    parser.add_argument("--previous-observations", type=Path)
    parser.add_argument("--observations", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "artifacts/change-review.json")
    args = parser.parse_args()
    current = claims(read_json("data/products.json"))
    previous = current
    if args.base:
        previous = claims(json.loads(subprocess.check_output(
            ["git", "show", args.base + ":data/products.json"], cwd=ROOT, text=True)))
    if bool(args.previous_observations) != bool(args.observations):
        parser.error("Provide both observation files or neither")
    events = []
    if args.observations:
        events = compare_observations(json.loads(args.previous_observations.read_text())["observations"],
                                      json.loads(args.observations.read_text())["observations"])
    report = {"schemaVersion": 1, "generatedAt": datetime.now(timezone.utc).isoformat(),
              "baseRevision": args.base, "claimChanges": diff_claims(previous, current),
              "sourceEvents": events,
              "reviewQueue": review_queue(read_json("data/source-registry.json"), date.today(), events),
              "note": "Changes are candidates for review, not verified corrections. No historical changes are inferred without a baseline."}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Review queue: {len(report['reviewQueue'])}; claim changes: {len(report['claimChanges'])}")

if __name__ == "__main__":
    main()
