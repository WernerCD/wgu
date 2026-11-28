"""WGU Classes site check. CI runs it before every deploy; a failure blocks the deploy.
    python tools/check_site.py
Checks every page's shell, local links, menus, the offline precache, and the data files
(including a guard that no WGU assessment item is ever published).
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "site")
fails = []


def fail(msg):
    fails.append(msg)


def read(p):
    with open(os.path.join(SITE, p), encoding="utf-8") as f:
        return f.read()


pages = sorted(f for f in os.listdir(SITE) if f.endswith(".html"))


def menu(html, cls):
    m = re.search(r'<(nav|ul) class="%s"[^>]*>(.*?)</\1>' % cls, html, re.S)
    return re.findall(r'<a href="([^"]+)"[^>]*>([^<]+)</a>', m.group(2)) if m else None


index = read("index.html")
nav0, foot0 = menu(index, "hub-nav"), menu(index, "foot-links")

for p in pages:
    h = read(p)
    if '<html lang="en">' not in h: fail(p + ": no lang")
    if not re.search(r"<title>[^<]+</title>", h): fail(p + ": no title")
    if h.count("<h1") != 1: fail(p + ": needs exactly one h1")
    for part in ('class="wrap hub-bar"', 'class="site-footer"', "localStorage.getItem('wgu.theme')", 'theme.js'):
        if part not in h: fail(p + ": missing " + part)
    if p != "404.html":
        for part in ('name="description"', 'property="og:title"', 'name="theme-color"', 'version.js?v=dev', 'rel="manifest"'):
            if part not in h: fail(p + ": missing " + part)
        if menu(h, "hub-nav") != nav0: fail(p + ": header menu differs from index.html")
        if menu(h, "foot-links") != foot0: fail(p + ": footer links differ from index.html")
        for href, label in (menu(h, "hub-nav") or []):
            cur = re.search(r'<a href="%s" aria-current="page">' % re.escape(href), h)
            if (href == p or (href == "./" and p == "index.html")) and not cur:
                fail(p + ": menu does not mark itself as the current page")
    for ref in re.findall(r'(?:href|src)="([^"#]+)"', h):
        if re.match(r"(https?:|mailto:)", ref): continue
        path = ref.split("?")[0]
        if path.startswith("/wgu/"): path = path[len("/wgu/"):]
        if path in ("", "./"): path = "index.html"
        if not os.path.exists(os.path.join(SITE, path)): fail("%s: broken local link %s" % (p, ref))

# Scripts and data fetched from JS
for js in (f for f in os.listdir(SITE) if f.endswith(".js")):
    for ref in re.findall(r"fetch\('([^'?]+)", read(js)):
        if not os.path.exists(os.path.join(SITE, ref)): fail("%s: fetches missing %s" % (js, ref))

# Offline precache
sw = read("sw.js")
pre = re.findall(r"'([^']+)'", re.search(r"PRECACHE = \[(.*?)\];", sw, re.S).group(1))
for f in pre:
    if f != "./" and not os.path.exists(os.path.join(SITE, f)): fail("sw.js PRECACHE: missing file " + f)
for p in pages:
    if p not in pre: fail("sw.js PRECACHE: page not precached " + p)

# Courses
courses = json.loads(read("data/courses.json"))["courses"]
codes = [c["code"] for c in courses]
if len(set(codes)) != len(codes): fail("courses.json: duplicate course code")
for c in courses:
    if c.get("status") not in ("current", "done", "planned", "unknown"): fail("courses.json %s: bad status" % c.get("code"))
    if c.get("practice"):
        if not os.path.exists(os.path.join(SITE, c["practice"])): fail("courses.json %s: practice page missing" % c["code"])
        page = read(c["practice"])
        m = re.search(r'data-bank="([^"]+)"', page)
        if not m: fail(c["practice"] + ": no data-bank on #app")
    if not isinstance(c.get("cu"), int) or not c.get("term"): fail("courses.json %s: needs cu and term" % c["code"])
deg = json.loads(read("data/courses.json")).get("degree")
if deg:
    done = sum(c["cu"] for c in courses if c["status"] == "done")
    if deg["earned_cu"] != deg["transfer_cu"] + done:
        fail("courses.json: earned_cu %d != transfer %d + passed courses %d" % (deg["earned_cu"], deg["transfer_cu"], done))
    if sum(c["cu"] for c in courses) + deg["transfer_cu"] != deg["total_cu"]:
        fail("courses.json: courses + transfer CU do not add up to total_cu %d" % deg["total_cu"])

# Question banks
for f in sorted(os.listdir(os.path.join(SITE, "data"))):
    if not f.endswith(".json") or f == "courses.json": continue
    b = json.loads(read("data/" + f))
    if "questions" not in b: continue
    qs, topics = b["questions"], b["topics"]
    if sum(b["blueprint"].values()) != b["exam"]["items"]: fail(f + ": blueprint does not add up to exam items")
    for c, ts in b["competencies"].items():
        for t in ts:
            if t not in topics: fail(f + ": competency %s names unknown topic %s" % (c, t))
    seen = set()
    for i, q in enumerate(qs):
        if q["t"] not in topics: fail("%s #%d: unknown topic %s" % (f, i, q["t"]))
        if len(q["o"]) != 4 or len(set(o.strip().lower() for o in q["o"])) != 4: fail("%s #%d: needs 4 different options" % (f, i))
        if q.get("s") not in ("reading", "extra"):
            fail("%s #%d: source %r is not a study question -- WGU pre-assessment and course-quiz items must never be published" % (f, i, q.get("s")))
        k = re.sub(r"\W+", " ", q["q"].lower()).strip()
        if k in seen: fail("%s #%d: duplicate question" % (f, i))
        seen.add(k)
    for t, n in b["blueprint"].items():
        have = sum(1 for q in qs if q["t"] == t)
        if have < n: fail("%s: topic %s has %d questions, blueprint needs %d" % (f, t, have, n))
    code = os.path.splitext(f)[0]
    if ("%d questions" % len(qs)) not in index and code + ".html" in index:
        fail("index.html: %s card should say %d questions" % (code, len(qs)))

if fails:
    print("check_site FAILED (%d):" % len(fails))
    for m in fails: print("  - " + m)
    sys.exit(1)
print("check_site OK (%d pages, %d courses, %d precached files)" % (len(pages), len(courses), len(pre)))
