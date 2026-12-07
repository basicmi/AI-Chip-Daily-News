import json, pathlib, re
from urllib.parse import urlparse

root = pathlib.Path(__file__).resolve().parents[1]

def require(ok, message):
    if not ok:
        raise SystemExit(message)

def read(path):
    return json.loads((root / path).read_text(encoding="utf-8"))

def valid_url(value):
    if not isinstance(value, str):
        return False
    parsed = urlparse(value)
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)

def valid_date(value):
    return isinstance(value, str) and bool(re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value))

def summary_count(summary):
    if isinstance(summary, list):
        return len([part for part in summary if isinstance(part, str) and part.strip()])
    if isinstance(summary, str):
        return len(re.findall(r"[。！？!?]+", summary))
    return 0

idx = read("data/index.json")
dates = [entry["date"] for entry in idx["editions"]]
require(bool(dates), "Archive must contain at least one edition")
require(dates == sorted(set(dates), reverse=True), "Archive dates must be unique and descending")
require(idx["latest"] == dates[0], "Latest date mismatch")

event_stages = {"announced", "validation", "sampling", "production", "deployment", "financials", "regulatory", "ongoing"}

for entry in idx["editions"]:
    date = entry["date"]
    require(valid_date(date), f"Invalid edition date: {date}")
    require(entry["path"] == f"data/news/{date}.json", f"Invalid archive path: {date}")
    require(bool(entry.get("title")) and bool(entry.get("summary")), f"Missing archive title/summary: {date}")
    data = read(entry["path"])
    require(data["date"] == date and data["schemaVersion"] == 1, f"Edition metadata mismatch: {date}")
    stories = data.get("stories", [])
    signals = data.get("signals", [])
    require(len(stories) <= 5 and len(stories) == entry["storyCount"], f"Story count mismatch: {date}")
    require(len(signals) == entry["signalCount"], f"Signal count mismatch: {date}")

    if date == idx["latest"]:
        brief = data.get("managementBrief", {})
        require(bool(brief.get("headline")), f"Missing managementBrief.headline: {date}")
        required_brief = ("demand", "competition", "capital", "supplyChain", "policy")
        require(all(bool(brief.get(key)) for key in required_brief), f"Incomplete managementBrief: {date}")

    story_ids = [story.get("id") for story in stories]
    story_titles = [story.get("title") for story in stories]
    require(len(story_ids) == len(set(story_ids)), f"Duplicate story IDs: {date}")
    require(len(story_titles) == len(set(story_titles)), f"Duplicate story titles: {date}")

    for story in stories:
        story_id = story.get("id", "unknown")
        for key in ("title", "category", "summary", "whyItMatters", "impact", "publishedAt"):
            require(bool(story.get(key)), f"Missing {key}: {date}/{story_id}")
        require(story["confidence"] in ("high", "medium"), f"Invalid confidence: {date}/{story_id}")
        require(valid_date(story["publishedAt"][:10]), f"Invalid publishedAt: {date}/{story_id}")
        count = summary_count(story["summary"])
        require(2 <= count <= 4, f"Summary must contain 2–4 sentences: {date}/{story_id}")
        sources = story.get("sources", [])
        require(bool(sources), f"Missing source: {date}/{story_id}")
        require(all(bool(source.get("label")) and valid_url(source.get("url")) for source in sources), f"Invalid source: {date}/{story_id}")
        require(not story.get("imageUrl") or valid_url(story["imageUrl"]), f"Invalid image URL: {date}/{story_id}")
        themes = story.get("themes", [])
        entities = story.get("entities", [])
        require(isinstance(themes, list) and len(themes) <= 3 and all(isinstance(item, str) and item.strip() for item in themes), f"Invalid themes: {date}/{story_id}")
        require(isinstance(entities, list) and len(entities) <= 5 and all(isinstance(item, str) and item.strip() for item in entities), f"Invalid entities: {date}/{story_id}")
        if date == idx["latest"]:
            require(bool(story.get("managementRelevance")), f"Missing management relevance: {date}/{story_id}")
        event_id = story.get("eventId")
        event_stage = story.get("eventStage")
        require(not event_id or bool(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", event_id)), f"Invalid eventId: {date}/{story_id}")
        require(not event_id or event_stage in event_stages, f"Invalid eventStage: {date}/{story_id}")
        require(not event_stage or bool(event_id), f"eventStage requires eventId: {date}/{story_id}")

    signal_titles = {signal.get("title") for signal in signals}
    require(not (set(story_titles) & signal_titles), f"Formal story duplicated as a signal: {date}")
    for signal in signals:
        require(all(signal.get(key) for key in ("title", "status", "note")), f"Invalid signal: {date}")
        source = signal.get("source")
        require(not source or (bool(source.get("label")) and valid_url(source.get("url"))), f"Invalid signal source: {date}")

company_data = read("data/companies.json")
require(company_data.get("schemaVersion") == 1, "Invalid company watchlist schema")
require(company_data.get("windowDays") == 30, "Company coverage window must be 30 editions")
companies = company_data.get("companies", [])
company_names = [company.get("name") for company in companies]
require(bool(companies) and len(company_names) == len(set(company_names)), "Company watchlist must have unique names")
aliases_seen = {}
for company in companies:
    require(all(company.get(key) for key in ("name", "segment", "region")), f"Invalid company record: {company}")
    aliases = company.get("aliases", [])
    require(isinstance(aliases, list) and company["name"] in aliases, f"Company aliases must include canonical name: {company['name']}")
    for alias in aliases:
        normalized = alias.strip().lower()
        require(bool(normalized), f"Empty company alias: {company['name']}")
        require(normalized not in aliases_seen or aliases_seen[normalized] == company["name"], f"Ambiguous company alias: {alias}")
        aliases_seen[normalized] = company["name"]

products_data = read("data/products.json")
require(products_data.get("schemaVersion") == 1, "Invalid product catalog schema")
require(valid_date(products_data.get("asOf")), "Invalid product catalog asOf date")
products = products_data.get("products", [])
product_ids = [product.get("id") for product in products]
require(bool(products) and len(product_ids) == len(set(product_ids)), "Product catalog must contain unique product IDs")
company_name_set = set(company_names)
product_statuses = {"announced", "listed", "generally_available", "shipping", "delivered"}
claim_types = {"vendor_spec", "vendor_peak", "vendor_claim", "company_disclosure", "independent_benchmark"}
for product in products:
    product_id = product.get("id", "unknown")
    for key in ("vendor", "name", "productType", "productForm", "architecture", "status", "statusNote"):
        require(bool(product.get(key)), f"Missing product field {key}: {product_id}")
    require(product["status"] in product_statuses, f"Invalid product status: {product_id}")
    require(product["vendor"] in company_name_set, f"Product vendor missing from company registry: {product_id}")
    sources = product.get("sources", [])
    source_ids = [source.get("id") for source in sources]
    require(bool(sources) and len(source_ids) == len(set(source_ids)), f"Product sources must have unique IDs: {product_id}")
    for source in sources:
        require(bool(source.get("id")) and bool(source.get("label")) and valid_url(source.get("url")), f"Invalid product source: {product_id}")
        require(source.get("publishedAt") is None or valid_date(source.get("publishedAt")), f"Invalid product source date: {product_id}")
    source_id_set = set(source_ids)
    spec_keys = [spec.get("key") for spec in product.get("specs", [])]
    require(len(spec_keys) == len(set(spec_keys)), f"Duplicate product spec keys: {product_id}")
    for spec in product.get("specs", []):
        require(all(spec.get(key) for key in ("key", "label", "scope", "claimType", "sourceId")), f"Incomplete product specification: {product_id}")
        require(spec.get("claimType") in claim_types, f"Invalid product claim type: {product_id}/{spec.get('key')}")
        require(spec.get("sourceId") in source_id_set, f"Product spec references unknown source: {product_id}/{spec.get('key')}")
        require(isinstance(spec.get("value"), (int, float, str)) and str(spec.get("value")).strip(), f"Invalid product spec value: {product_id}/{spec.get('key')}")
    for field in ("memory", "interconnect"):
        require(isinstance(product.get(field), dict), f"Missing {field} object: {product_id}")
    for key in ("capacity", "bandwidth"):
        value = product["memory"].get(key)
        require(value is None or (isinstance(value, (int, float)) and value > 0), f"Invalid memory {key}: {product_id}")

html = (root / "index.html").read_text(encoding="utf-8")
js = (root / "assets/js/app.js").read_text(encoding="utf-8")
for marker in ("managementViewButton", "technicalViewButton", "managementBrief", "trendRadarGrid", "newerEdition", "olderEdition", "companyCoverageGrid", "companyCoverageSummary", "companyCoverageSearch", "companyCoverageSegment", "productSearch", "productVendorFilter", "productTypeFilter", "productGrid", "productCompareBar", "productCompareTable", "clearProductCompare", "productCatalogFootnote"):
    require(marker in html and marker in js, f"Missing frontend binding: {marker}")
require("function renderCompanyCoverage()" in js and "coverage.evidence.push" in js, "Missing company evidence aggregation/rendering")
require("function renderProductExplorer()" in js and "function renderProductComparison()" in js, "Missing product explorer/comparison rendering")
require("data/products.json" in js, "Product catalog is not loaded by the frontend")
print(f"Validated {len(dates)} daily editions, {len(companies)} company watchlist entries, {len(products)} sourced products, product comparison, company evidence explorer, story quality gates, event tracking and frontend bindings")
