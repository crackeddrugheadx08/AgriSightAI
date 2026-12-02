"""Keyless public-source retrieval. Only the server chooses outbound hosts and links."""

from concurrent.futures import ThreadPoolExecutor
import hashlib
from html import unescape
from html.parser import HTMLParser
import json
import re
import ssl
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

import certifi

TLS = ssl.create_default_context()
TLS.load_verify_locations(cafile=certifi.where())
WISCONSIN = "https://hort.extension.wisc.edu"
LABEL = "https://ppqs.gov.in/sites/default/files/azoxystrobin_18.2_difenoconazole_11.4_sc93fsyngenta_india_limited_1-merged.pdf"
# Reviewed English label: tomato, early and late blight, Syngenta India,
# azoxystrobin 18.2% w/w + difenoconazole 11.4% w/w SC. Fail closed on revision.
LABEL_SHA256 = "47d38f1c327102f100399b243b39efa430f8414bbc347646fbb7c610a82ea4a8"
FORMULATION = "Azoxystrobin 18.2% + difenoconazole 11.4% SC"
SELLER = "https://www.bighaat.com/products/amistar-top-fungicide"
KVK = {"id": "uas-kvk", "title": "Krishi Vigyan Kendra, Bengaluru Rural (directory)",
       "publisher": "University of Agricultural Sciences Bangalore", "region": "Karnataka, India",
       "url": "https://www.uasbangalore.edu.in/wp-content/uploads/attachments/UASBTD2022.pdf#page=45"}


def fetch(url, limit=3_000_000):
    req = Request(url, headers={"User-Agent": "AgriSightAI/1.0 (agricultural reference lookup)"})
    with urlopen(req, timeout=6, context=TLS) as response:
        if urlsplit(response.geturl()).hostname != urlsplit(url).hostname:
            raise ValueError("Unexpected publisher")
        data = response.read(limit + 1)
        if len(data) > limit:
            raise ValueError("Response too large")
        return data


class TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.hidden = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.hidden += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.hidden = max(0, self.hidden - 1)

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)


def plain(markup):
    parser = TextExtractor()
    parser.feed(markup)
    return " ".join(" ".join(parser.parts).split())


def extension_search(query):
    params = urlencode({"search": query, "per_page": 3, "subtype": "ext_article"})
    rows = json.loads(fetch(f"{WISCONSIN}/wp-json/wp/v2/search?{params}"))
    results = {}
    for row in rows:
        ident = int(row["id"])
        if urlsplit(row["url"]).netloc != "hort.extension.wisc.edu":
            continue
        article = json.loads(fetch(f"{WISCONSIN}/wp-json/wp/v2/ext_article/{ident}?_fields=content"))
        summary = plain(article["content"]["rendered"])[:6500]
        if summary:
            results[f"uw-{ident}"] = dict(title=unescape(row["title"]), url=row["url"],
                publisher="University of Wisconsin–Madison Extension", region="Wisconsin, USA",
                summary=summary, origin="retrieved")
    return results


def literature_search(query):
    params = urlencode({"query": query, "pageSize": 3, "resultType": "core", "format": "json"})
    data = json.loads(fetch("https://www.ebi.ac.uk/europepmc/webservices/rest/search?" + params))
    results = {}
    for item in data["resultList"]["result"]:
        ident, source = item["id"], item["source"]
        if not re.fullmatch(r"[\w.-]+", ident) or not source.isalpha() or not item.get("abstractText"):
            continue
        results[f"epmc-{source}-{ident}"] = dict(title=plain(item["title"]),
            url=f"https://europepmc.org/article/{source}/{ident}", region="",
            publisher=item.get("journalInfo", {}).get("journal", {}).get("title") or "Europe PMC",
            summary=plain(item["abstractText"])[:4000], origin="retrieved")
    return results


def search(query):
    results, completed = {}, 0
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs = [pool.submit(fn, query) for fn in (extension_search, literature_search)]
        for job in jobs:
            try:
                results.update(job.result())
                completed += 1
            except (OSError, ValueError, KeyError, TypeError):
                continue
    return results, "completed" if completed else "unavailable"


def karnataka(text):
    return bool(re.search(r"karnataka|bengaluru|bangalore|कर्नाटक|बेंगलुरु|ಕರ್ನಾಟಕ|ಬೆಂಗಳೂರು", text, re.I))


def treatment_lookup(prediction, location):
    """A reviewed label is evidence only while its exact published bytes still match."""
    result = {"status": "no_local_guidance", "sources": [], "leads": [], "expert": None}
    india = location.country.strip().casefold() in {"india", "in", "भारत", "ಭಾರತ"}
    if india and karnataka(location.region):
        result["expert"] = KVK
    try:
        digest = hashlib.sha256(fetch(LABEL)).hexdigest()
        if digest != LABEL_SHA256:
            return {**result, "status": "search_unavailable"}
    except (OSError, ValueError):
        return {**result, "status": "search_unavailable"}
    if not (india and prediction in ("Tomato Early Blight", "Tomato Late Blight")):
        return result
    result.update(status="verified_match", formulation=FORMULATION, sources=[{
        "id": "in-ppqs-label", "title": FORMULATION, "url": LABEL,
        "publisher": "Directorate of Plant Protection, Quarantine & Storage, India",
        "region": "India", "origin": "retrieved"}])
    try:
        listing = plain(fetch(SELLER, 5_000_000).decode("utf-8")).lower()
        if "amistar top" in listing and re.search(
            r"azoxystrobin\s+18\.2%\s*(?:w/w)?\s*\+\s*difenoconazole\s+11\.4%\s*(?:w/w)?\s*sc\b", listing
        ):
            result["leads"].append({"id": "bighaat-amistar", "title": "Syngenta Amistar Top",
                "publisher": "BigHaat", "url": SELLER, "region": "India"})
    except (OSError, ValueError):
        pass
    return result
