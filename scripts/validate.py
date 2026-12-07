import json, pathlib, re
from urllib.parse import urlparse
root=pathlib.Path(__file__).resolve().parents[1]
def require(ok,msg):
    if not ok: raise SystemExit(msg)
def read(path): return json.loads((root/path).read_text(encoding="utf-8"))
def valid_url(s): return isinstance(s,str) and urlparse(s).scheme in ("http","https") and bool(urlparse(s).netloc)
idx=read("data/index.json")
dates=[e["date"] for e in idx["editions"]]
require(bool(dates) and dates==sorted(set(dates),reverse=True),"Archive dates must be unique and descending")
require(idx["latest"]==dates[0],"Latest date mismatch")
for e in idx["editions"]:
    date=e["date"]
    require(bool(re.fullmatch(r"\d{4}-\d{2}-\d{2}",date)),f"Invalid date: {date}")
    require(e["path"]==f"data/news/{date}.json",f"Invalid path: {date}")
    d=read(e["path"])
    require(d["date"]==date and d["schemaVersion"]==1,f"Edition metadata mismatch: {date}")
    stories=d["stories"]
    require(len(stories)<=5 and len(stories)==e["storyCount"],f"Story count mismatch: {date}")
    require(len(d.get("signals",[]))==e["signalCount"],f"Signal count mismatch: {date}")
    if date==idx["latest"]:
        brief=d.get("managementBrief",{})
        require(bool(brief.get("headline")),f"Missing managementBrief.headline: {date}")
        require(all(bool(brief.get(k)) for k in ("demand","competition","capital","supplyChain","policy")),f"Incomplete managementBrief: {date}")
    ids=[s["id"] for s in stories]
    require(len(ids)==len(set(ids)),f"Duplicate story IDs: {date}")
    for s in stories:
        for k in ("title","category","summary","whyItMatters","impact","publishedAt"):
            require(bool(s.get(k)),f"Missing {k}: {date}/{s['id']}")
        require(s["confidence"] in ("high","medium"),f"Unverified formal story: {date}")
        require(bool(s.get("sources")) and all(valid_url(x["url"]) for x in s["sources"]),f"Invalid source: {date}")
        require(not s.get("themes") or (isinstance(s["themes"],list) and all(isinstance(x,str) and x.strip() for x in s["themes"])),f"Invalid themes: {date}/{s['id']}")
        require(not s.get("entities") or (isinstance(s["entities"],list) and all(isinstance(x,str) and x.strip() for x in s["entities"])),f"Invalid entities: {date}/{s['id']}")
        require(not s.get("imageUrl") or valid_url(s["imageUrl"]),f"Invalid image URL: {date}")
    for s in d["signals"]:
        require(all(s.get(k) for k in ("title","status","note")),f"Invalid signal: {date}")
        require(not s.get("source") or valid_url(s["source"]["url"]),f"Invalid signal source: {date}")
html=(root/"index.html").read_text(encoding="utf-8")
js=(root/"assets/js/app.js").read_text(encoding="utf-8")
for marker in ("managementViewButton","technicalViewButton","managementBrief","trendRadarGrid"):
    require(marker in html and marker in js,f"Missing frontend binding: {marker}")
print(f"Validated {len(dates)} daily editions and executive/trend UI bindings")
