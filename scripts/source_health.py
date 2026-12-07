#!/usr/bin/env python3
"""Validate source-registry coverage and generate a non-networked freshness report."""

import argparse
import json
import pathlib
import sys
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlparse

ROOT = pathlib.Path(__file__).resolve().parents[1]
VALID_CLASSES = {
    "official_primary", "official_documentation", "project_repository",
    "independent_benchmark", "benchmark_owner", "independent_analysis",
}
VALID_STATUSES = {"unverified", "verified", "needs_review", "retired"}


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def read_json(relative_path):
    path = ROOT / relative_path
    require(path.is_file(), f"Missing source-health input: {relative_path}")
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise SystemExit(f"Invalid JSON in {relative_path}: {exc}") from exc


def parse_date(value, label, allow_none=False):
    if value is None and allow_none:
        return None
    require(isinstance(value, str), f"{label} must be an ISO date")
    try:
        parsed = date.fromisoformat(value)
    except ValueError as exc:
        raise SystemExit(f"Invalid date for {label}: {value}") from exc
    require(parsed.isoformat() == value, f"{label} must use YYYY-MM-DD")
    return parsed


def valid_url(value):
    if not isinstance(value, str):
        return False
    parsed = urlparse(value)
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


def collect_references():
    expected = {}

    def add(url, kind, record_id, field, label):
        require(valid_url(url), f"Invalid source URL: {kind}/{record_id}/{field}")
        key = (kind, str(record_id), str(field))
        require(key not in expected, f"Duplicate source reference: {'/'.join(key)}")
        expected[key] = {"url": url, "label": str(label or record_id)}

    products = read_json("data/products.json").get("products", [])
    for product in products:
        source_by_id = {}
        for source in product.get("sources", []):
            source_id = source.get("id")
            source_by_id[source_id] = source.get("url")
            add(source.get("url"), "product", product.get("id"), f"sources.{source_id}",
                f"{product.get('name', product.get('id'))} — {source.get('label', '')}")
        for spec in product.get("specs", []):
            source_url = source_by_id.get(spec.get("sourceId"))
            if source_url:
                add(source_url, "product_spec", product.get("id"), f"specs.{spec.get('key')}",
                    f"{product.get('name', product.get('id'))} — {spec.get('label', '')}")

    technology = read_json("data/technology.json")
    for profile in technology.get("architectureProfiles", []):
        for index, url in enumerate(profile.get("sources", [])):
            add(url, "architecture_profile", profile.get("productId"), f"sources.{index}",
                f"{profile.get('vendor', '')} — {profile.get('architecture', '')}")
    for component in technology.get("softwareComponents", []):
        add(component.get("source"), "software_component", component.get("id"), "source",
            component.get("name"))

    models = read_json("data/model-support.json")
    for record in models.get("records", []):
        add(record.get("source"), "model_support", record.get("id"), "source",
            record.get("model"))

    benchmarks = read_json("data/benchmarks.json")
    for definition in benchmarks.get("benchmarkDefinitions", []):
        add(definition.get("source"), "benchmark_definition", definition.get("id"), "source",
            definition.get("name"))
    for result in benchmarks.get("results", []):
        add(result.get("url"), "benchmark_result", result.get("id"), "url",
            f"{result.get('system', '')} — {result.get('model', '')}")

    index = read_json("data/index.json")
    for edition in index.get("editions", []):
        edition_data = read_json(edition.get("path", ""))
        for story in edition_data.get("stories", []):
            for source_index, source in enumerate(story.get("sources", [])):
                add(source.get("url"), "news_story", str(edition.get("date")) + ":" + str(story.get("id")),
                    f"sources.{source_index}", story.get("title"))

    return expected


def assess_source(source, today):
    status = source["verificationStatus"]
    last_verified = parse_date(source.get("lastVerifiedAt"),
                               f"{source['id']}.lastVerifiedAt", allow_none=True)
    next_review = parse_date(source.get("nextReviewAt"),
                             f"{source['id']}.nextReviewAt", allow_none=True)
    interval = source["reviewIntervalDays"]

    if status == "unverified":
        return "unverified", None
    if status == "needs_review":
        return "needs_review", next_review
    if status == "retired":
        return "retired", next_review

    due_date = next_review or (last_verified + timedelta(days=interval))
    if today > due_date:
        return "overdue", due_date
    if due_date <= today + timedelta(days=14):
        return "due_soon", due_date
    return "verified_current", due_date


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", help="Write a Markdown report to this path.")
    parser.add_argument("--json", dest="json_output", help="Write a machine-readable JSON report to this path.")
    args = parser.parse_args()

    expected = collect_references()
    registry = read_json("data/source-registry.json")
    require(registry.get("schemaVersion") == 1, "Invalid source registry schemaVersion")
    parse_date(registry.get("asOf"), "source registry asOf")
    sources = registry.get("sources", [])
    ids = [item.get("id") for item in sources]
    urls = [item.get("url") for item in sources]
    require(bool(sources), "Source registry must not be empty")
    require(len(ids) == len(set(ids)), "Source registry IDs must be unique")
    require(len(urls) == len(set(urls)), "Source registry URLs must be unique")

    actual_references = {}
    by_url = {}
    today = date.today()
    health_rows = []
    for source in sources:
        source_id = source.get("id", "unknown")
        require(all(source.get(key) for key in ("id", "publisher", "sourceClass", "verificationStatus")),
                f"Incomplete source registry entry: {source_id}")
        require(valid_url(source.get("url")), f"Invalid source registry URL: {source_id}")
        require(urlparse(source["url"]).hostname.lower() == source["publisher"].lower(),
                f"Publisher must match source URL host: {source_id}")
        require(source.get("sourceClass") in VALID_CLASSES, f"Invalid source class: {source_id}")
        require(source.get("verificationStatus") in VALID_STATUSES, f"Invalid verification status: {source_id}")
        require(isinstance(source.get("sourceTypes", []), list) and
                all(isinstance(value, str) and value.strip() for value in source.get("sourceTypes", [])),
                f"Invalid sourceTypes: {source_id}")
        interval = source.get("reviewIntervalDays")
        require(isinstance(interval, int) and not isinstance(interval, bool) and interval > 0,
                f"Invalid reviewIntervalDays: {source_id}")
        last_verified = parse_date(source.get("lastVerifiedAt"),
                                   f"{source_id}.lastVerifiedAt", allow_none=True)
        parse_date(source.get("nextReviewAt"), f"{source_id}.nextReviewAt", allow_none=True)
        if source["verificationStatus"] == "verified":
            require(last_verified is not None, f"Verified source must have lastVerifiedAt: {source_id}")
            require(last_verified <= today, f"lastVerifiedAt cannot be in the future: {source_id}")
            next_review = parse_date(source.get("nextReviewAt"),
                                     f"{source_id}.nextReviewAt", allow_none=True)
            require(next_review is None or next_review > last_verified,
                    f"nextReviewAt must be after lastVerifiedAt: {source_id}")
        refs = source.get("references", [])
        require(bool(refs), f"Orphan source registry entry has no references: {source_id}")
        for ref in refs:
            require(all(ref.get(key) for key in ("type", "recordId", "field")),
                    f"Incomplete source reference: {source_id}")
            key = (ref["type"], str(ref["recordId"]), ref["field"])
            require(key not in actual_references, f"Duplicate registered source reference: {'/'.join(key)}")
            actual_references[key] = source["url"]
        by_url[source["url"]] = source
        category, due_date = assess_source(source, today)
        health_rows.append({
            "id": source_id,
            "url": source["url"],
            "publisher": source["publisher"],
            "sourceClass": source["sourceClass"],
            "verificationStatus": source["verificationStatus"],
            "health": category,
            "lastVerifiedAt": source.get("lastVerifiedAt"),
            "reviewDue": due_date.isoformat() if due_date else None,
            "referenceCount": len(refs),
        })

    missing_urls = sorted({item["url"] for item in expected.values()} - set(by_url))
    extra_urls = sorted(set(by_url) - {item["url"] for item in expected.values()})
    require(not missing_urls, "Sources missing from registry: " + ", ".join(missing_urls))
    require(not extra_urls, "Unused sources in registry: " + ", ".join(extra_urls))
    missing_refs = sorted(set(expected) - set(actual_references))
    extra_refs = sorted(set(actual_references) - set(expected))
    require(not missing_refs, "Source references missing from registry: " + repr(missing_refs))
    require(not extra_refs, "Orphan source references in registry: " + repr(extra_refs))
    for key, expected_item in expected.items():
        require(actual_references[key] == expected_item["url"],
                f"Source reference URL mismatch: {'/'.join(key)}")

    counts = Counter(row["health"] for row in health_rows)
    class_counts = Counter(row["sourceClass"] for row in health_rows)
    report = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "registryAsOf": registry["asOf"],
        "totalSources": len(sources),
        "totalReferences": len(expected),
        "healthCounts": dict(sorted(counts.items())),
        "sourceClassCounts": dict(sorted(class_counts.items())),
        "sources": sorted(health_rows, key=lambda row: (row["health"], row["publisher"], row["id"])),
        "networkChecksPerformed": False,
        "note": "Unverified means registered but not content-reviewed. This report does not test URL reachability.",
    }

    lines = [
        "# Source Health Report",
        "",
        f"- Generated (UTC): {report['generatedAt']}",
        f"- Registry as of: {registry['asOf']}",
        f"- Sources: {len(sources)}",
        f"- Claim/source references: {len(expected)}",
        "",
        "## Verification status",
        "",
        "| Status | Count |",
        "|---|---:|",
    ]
    labels = [
        ("verified_current", "Verified and within review window"),
        ("due_soon", "Verified; review due within 14 days"),
        ("overdue", "Verified; review overdue"),
        ("needs_review", "Needs manual review"),
        ("unverified", "Registered; not content-verified"),
        ("retired", "Retired"),
    ]
    for key, label in labels:
        lines.append(f"| {label} | {counts.get(key, 0)} |")
    lines.extend([
        "",
        "## Sources requiring attention",
        "",
        "| Health | Publisher | References | Source |",
        "|---|---|---:|---|",
    ])
    attention = [row for row in report["sources"] if row["health"] != "verified_current"]
    for row in attention:
        lines.append(f"| {row['health']} | {row['publisher']} | {row['referenceCount']} | [Open source]({row['url']}) |")
    if not attention:
        lines.append("| — | — | 0 | All sources are within their review windows. |")
    lines.extend([
        "",
        "## Interpretation",
        "",
        "- Registration is not verification. An unverified source is not automatically stale; its content has not yet been reviewed.",
        "- A verified source becomes overdue when its review date passes.",
        "- URL reachability is not checked. A reachable page may still be outdated or may not support the associated claim.",
        "- Source references are checked against the product, architecture, software, model, benchmark and news datasets; missing, mismatched and orphan references fail CI.",
        "",
    ])
    markdown = "\n".join(lines)
    if args.output:
        output_path = pathlib.Path(args.output)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(markdown, encoding="utf-8")
    else:
        sys.stdout.write(markdown)
    if args.json_output:
        json_path = pathlib.Path(args.json_output)
        json_path.parent.mkdir(parents=True, exist_ok=True)
        json_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        f"Validated {len(sources)} registered sources and {len(expected)} references; "
        f"{counts.get('unverified', 0)} unverified, {counts.get('overdue', 0)} overdue, "
        f"{counts.get('needs_review', 0)} needing review.",
        file=sys.stderr,
    )


if __name__ == "__main__":
    main()
