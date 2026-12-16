#!/usr/bin/env python3
"""Capture bounded public HTTPS response fingerprints, not factual verification."""
import argparse
import hashlib
import ipaddress
import json
import socket
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler, ProxyHandler
from source_health import read_json

MAX_BYTES = 4 * 1024 * 1024

def check_url(url):
    parts = urlsplit(url)
    if parts.scheme != "https" or parts.username or parts.password or not parts.hostname or parts.port not in (None, 443):
        raise ValueError("Only public HTTPS URLs on port 443 are allowed")
    addresses = socket.getaddrinfo(parts.hostname, 443, type=socket.SOCK_STREAM)
    if not addresses or any(not ipaddress.ip_address(a[4][0]).is_global for a in addresses):
        raise ValueError("Non-public destination")
    return url

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def observe(source):
    url = source["url"]
    result = {"url": url, "observedAt": datetime.now(timezone.utc).isoformat()}
    try:
        check_url(url)
        opener = build_opener(ProxyHandler({}), NoRedirect())
        request = Request(url, headers={"User-Agent": "AI-Chip-Daily-News/1.1 source-review", "Accept-Encoding": "identity"})
        with opener.open(request, timeout=12) as response:
            body = response.read(MAX_BYTES + 1)
            if len(body) > MAX_BYTES:
                raise ValueError("Response exceeds size limit")
            result.update(status="ok", sha256=hashlib.sha256(body).hexdigest(),
                          bytes=len(body), contentType=response.headers.get("Content-Type"))
    except Exception as exc:
        result.update(status="error", error=type(exc).__name__ + ": " + str(exc)[:200])
    return result

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--limit", type=int, default=10)
    args = parser.parse_args()
    if not 1 <= args.limit <= 50:
        parser.error("limit must be between 1 and 50")
    sources = [s for s in read_json("data/source-registry.json")["sources"]
               if s["verificationStatus"] != "retired"]
    observations = {s["id"]: observe(s) for s in sources[:args.limit]}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps({"schemaVersion": 1, "observations": observations},
                                     ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Observed {len(observations)} sources; successful: {sum(v['status']=='ok' for v in observations.values())}")

if __name__ == "__main__":
    main()
