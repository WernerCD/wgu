"""Writes every page's shared shell (head, header, footer, scripts) so the menus can't drift.

Each page's <main> content lives in tools/pages/<name>.main.html. Run after adding a page or changing
the menu:  python tools/make_pages.py   (then python tools/check_site.py).
To add a course practice test: add pages/<code>.main.html (copy d386), a PAGES row, a NAV/FOOT link,
site/data/<code>.json, and the files to site/sw.js PRECACHE.
"""
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "site")
PARTS = os.path.join(ROOT, "tools", "pages")
BASE = "https://wernercd.github.io/wgu/"

LOGO = ('<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4L1 11l15 7 12-5.6V21h3V11z'
        'M7 16.2V22c0 2.6 4 5 9 5s9-2.4 9-5v-5.8l-9 4.2z"/></svg>')
THEMEBTN = '''<button id="themeBtn" class="icon-btn" type="button" aria-label="Toggle dark mode" title="Toggle dark mode">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z"/></svg>
    </button>'''
NAV = [("./", "Classes"), ("d386.html", "D386 practice"), ("d385.html", "D385 practice"), ("changes.html", "Changes")]
FOOT = [("./", "WGU Classes"), ("d386.html", "D386 practice test"), ("d385.html", "D385 practice test"), ("changes.html", "Changes")]
FONTS = '''<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<script>try{var t=localStorage.getItem('wgu.theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t;}catch(e){}</script>'''
DISCLAIMER = ("Personal study site. Not affiliated with or endorsed by Western Governors University. "
              "Practice questions are written for study and are not WGU assessment items.")

# file, <title>, description, h1, tagline, page scripts, current menu href
PAGES = [
    ("index.html", "WGU Classes", "Tracking WGU courses, current and past, with practice tests for each.",
     "WGU Classes", "Courses, progress and practice tests", ["courses.js"], "./"),
    ("d386.html", "D386 Practice Test &middot; WGU Classes",
     "Timed mock exam and topic drills for WGU D386 Hardware and Operating Systems Essentials.",
     "D386 Practice Test", "Hardware and Operating Systems Essentials", ["test.js"], "d386.html"),
    ("d385.html", "D385 Practice Test &middot; WGU Classes",
     "Concept checks and topic drills for WGU D385 Software Security and Testing: secure Python, OWASP, pytest.",
     "D385 Practice Test", "Software Security and Testing", ["test.js"], "d385.html"),
    ("changes.html", "Changes &middot; WGU Classes", "What's new on the WGU Classes site.",
     "Changes", "What's new on this site", [], "changes.html"),
]


def render(fname, title, desc, h1, tagline, scripts, cur, main):
    url = BASE + ("" if fname == "index.html" else fname)
    cur_attr = lambda h: ' aria-current="page"' if h == cur else ''
    nav = "\n".join('      <a href="%s"%s>%s</a>' % (h, cur_attr(h), l) for h, l in NAV)
    foot = "\n".join('      <li><a href="%s"%s>%s</a></li>' % (h, cur_attr(h), l) for h, l in FOOT)
    sc = "\n".join('<script src="%s?v=dev"></script>' % s for s in ["theme.js"] + scripts + ["version.js"])
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#11151c" media="(prefers-color-scheme: dark)">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE}og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-192.png">
{FONTS}
<link rel="stylesheet" href="styles.css?v=dev">
</head>
<body>
<header class="site-header">
  <div class="wrap hub-bar">
    <a href="./"{cur_attr("./")}>WGU Classes</a>
    <nav class="hub-nav" aria-label="Site">
{nav}
    </nav>
  </div>
  <div class="wrap header-inner">
    <div class="brand">
      {LOGO}
      <div>
        <h1>{h1}</h1>
        <p class="tagline">{tagline}</p>
      </div>
    </div>
    {THEMEBTN}
  </div>
</header>

<main class="wrap">
{main.rstrip()}
</main>

<footer class="site-footer">
  <div class="wrap">
    <ul class="foot-links">
{foot}
      <li><a href="https://github.com/WernerCD/wgu" rel="noopener">Source code</a></li>
      <li><a href="https://github.com/WernerCD/wgu/issues" rel="noopener">Report a problem</a></li>
    </ul>
    <p>{DISCLAIMER}</p>
  </div>
</footer>
{sc}
</body>
</html>
'''


def not_found():
    html = render("404.html", "Page not found &middot; WGU Classes", "", "WGU Classes", "Page not found", [], None,
                  '  <p>That page doesn\'t exist. Go to the <a href="./">WGU Classes home page</a>.</p>')
    html = html.replace('<meta name="description" content="">', '<meta name="robots" content="noindex">')
    html = re.sub(r'<link rel="canonical".*?summary_large_image">\n', '', html, flags=re.S)
    html = html.replace('<script src="version.js?v=dev"></script>\n', '')
    # 404 can be served at any depth, so every local link is absolute
    return re.sub(r'(href|src)="(?!https?:|/|#)(?:\./)?([^"]*)"', r'\1="/wgu/\2"', html)


def main():
    for fname, title, desc, h1, tagline, scripts, cur in PAGES:
        part = os.path.join(PARTS, fname.replace(".html", ".main.html"))
        with open(part, encoding="utf-8") as f:
            body = f.read()
        with open(os.path.join(SITE, fname), "w", encoding="utf-8", newline="\n") as f:
            f.write(render(fname, title, desc, h1, tagline, scripts, cur, body))
    with open(os.path.join(SITE, "404.html"), "w", encoding="utf-8", newline="\n") as f:
        f.write(not_found())
    print("make_pages OK (%d pages + 404)" % len(PAGES))


if __name__ == "__main__":
    main()
