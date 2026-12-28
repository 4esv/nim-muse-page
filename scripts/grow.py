#!/usr/bin/env python3
"""
grow.py - the site, grown from notes/, experiments/, essays/, pieces/.

Drop a file, run this (or push; CI runs it and commits the result).

  notes/YYYY-MM-DD-slug.md   line 1: title ("# " optional)
                             optional next line: "tags: a b c"
                             rest: body. Paragraphs, *em*, [text](url).
  experiments/NAME.html      <title>        card title (" - nim" dropped)
                             meta description   card deck
                             meta date      YYYY-MM-DD, else first commit, else today
                             meta tags      extra tags, "experiment" is added
                             meta thumb-alt alt text for the thumbnail
                             NAME-thumb.webp next to it -> card cover
                             -> cards link to view.html?e=NAME
  essays/NAME.html           same meta contract as experiments; rows link
                             straight to essays/NAME.html. "essay" is added.
  pieces/week-NN.html        weekly pieces: art, title, haiku, description.
                             art/NAME-px.webp next to the art, if it exists,
                             is the light version the shelves use.

Builds four pages wholesale from the templates in scripts/pages/: index.html,
essays/index.html, pieces/index.html and experiments/index.html. Never hand
edit those; edit the template. A stale copy of any of them, uploaded by
anyone, is overwritten by the next run. Also stamps the shared header and
footer into the hand pages and the weekly pieces, the reading layer
(<!-- LEAF -->) into every essay, the <noscript> list in view.html, and
regenerates sitemap.xml, feed.xml and llms.txt. Newest first. Running it
twice changes nothing. Each essay head is stamped too: og:type becomes
article, og:title and og:description follow the essay's own meta, and a
schema.org Article JSON-LD block is kept between <!-- ARTICLE-SCHEMA -->
markers.

Usage: python3 scripts/grow.py           grow; write only what changed
       python3 scripts/grow.py --check   exit 1 if a page is out of date
Python 3 standard library only.
"""
import datetime
import html
import json
import os
import re
import subprocess
import sys
from email.utils import formatdate
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://nim.aesv.io"
NOTE_FILE = re.compile(r"^([0-9]{4}-[0-9]{2}-[0-9]{2})-([a-z0-9-]+)\.md$")
EXP_NAME = re.compile(r"^[a-z0-9-]+$")
TAG = re.compile(r"^[a-z0-9-]+$")
DATE = re.compile(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$")
TAGS_LINE = re.compile(r"^tags:\s*(.*)$", re.I)
# NOTE: one pass over the raw text. Links first, then *em*. Everything
# outside a match is escaped; nothing in a note is ever passed through as HTML.
INLINE = re.compile(r"\[([^\]\n]+)\]\(([^()\s]+)\)|\*([^*\n]+)\*")
EM = re.compile(r"\*([^*\n]+)\*")
SCHEME = re.compile(r"^([a-zA-Z][a-zA-Z0-9+.-]*):")
SAFE_SCHEMES = {"http", "https", "mailto"}
REGION = re.compile(r"(?P<open>^(?P<indent>[ \t]*)<!-- GROWN -->[ \t]*\n)(?P<body>.*?)(?P<close>^[ \t]*<!-- /GROWN -->)",
                    re.S | re.M)


class Fail(Exception):
    pass


def esc(s):
    return html.escape(s, quote=False)


def attr(s):
    return html.escape(s, quote=True)


def realdate(s):
    if not DATE.match(s):
        return False
    try:
        datetime.date.fromisoformat(s)
        return True
    except ValueError:
        return False


def clean_tags(words, where):
    out = []
    for t in words:
        t = t.lower()
        if not TAG.match(t):
            raise Fail("%s: tag %r is not lowercase [a-z0-9-]" % (where, t))
        if t not in out:
            out.append(t)
    return out


def safe_url(u):
    if u.startswith("//"):
        return False
    m = SCHEME.match(u)
    return m is None or m.group(1).lower() in SAFE_SCHEMES


def em_only(s):
    out, pos = [], 0
    for m in EM.finditer(s):
        out.append(esc(s[pos:m.start()]))
        out.append("<em>%s</em>" % esc(m.group(1)))
        pos = m.end()
    out.append(esc(s[pos:]))
    return "".join(out)


def inline(s, where):
    out, pos = [], 0
    for m in INLINE.finditer(s):
        out.append(esc(s[pos:m.start()]))
        if m.group(1) is not None:
            if safe_url(m.group(2)):
                out.append('<a href="%s">%s</a>' % (attr(m.group(2)), em_only(m.group(1))))
            else:
                sys.stderr.write("grow: %s: link %r dropped (scheme not allowed); text kept\n"
                                 % (where, m.group(2)))
                out.append(em_only(m.group(1)))
        else:
            out.append("<em>%s</em>" % esc(m.group(3)))
        pos = m.end()
    out.append(esc(s[pos:]))
    return "".join(out)


def read(path):
    with open(path, encoding="utf-8") as fh:
        return fh.read()


# ---------- notes ----------

def load_note(fname):
    where = "notes/" + fname
    m = NOTE_FILE.match(fname)
    if not m:
        raise Fail("%s: name must be YYYY-MM-DD-slug.md (slug: lowercase a-z 0-9 -)" % where)
    date = m.group(1)
    if not realdate(date):
        raise Fail("%s: %s is not a real date" % (where, date))
    lines = read(os.path.join(ROOT, "notes", fname)).lstrip("﻿").splitlines()
    while lines and not lines[0].strip():
        lines.pop(0)
    if not lines:
        raise Fail("%s: empty; line 1 is the title" % where)
    title = re.sub(r"^#+\s*", "", lines.pop(0).strip()).strip()
    if not title:
        raise Fail("%s: line 1 is the title, and it is empty" % where)
    while lines and not lines[0].strip():
        lines.pop(0)
    tags = []
    if lines and TAGS_LINE.match(lines[0].strip()):
        tags = clean_tags(TAGS_LINE.match(lines.pop(0).strip()).group(1).split(), where)
    paras, cur = [], []
    for ln in lines:
        if ln.strip():
            cur.append(ln.strip())
        elif cur:
            paras.append(" ".join(cur))
            cur = []
    if cur:
        paras.append(" ".join(cur))
    if not paras:
        raise Fail("%s: no body under the title" % where)
    body = "".join("<p>%s</p>" % inline(p, where) for p in paras)
    tags = ["note"] + [t for t in tags if t != "note"]
    plain = re.sub(r"\[([^\]]+)\]\([^()]*\)", r"\1", paras[0]).replace("*", "")
    tile = (
        '<div class="tile text" data-date="%s" data-tags="%s">\n'
        '  <div class="tile-text">%s</div>\n'
        '  <div class="tile-meta"><span class="t">%s</span><span class="d">%s &middot; note</span></div>\n'
        '</div>'
    ) % (date, " ".join(tags), body, esc(title.upper()), date)
    return {"date": date, "rank": 1, "name": fname, "tile": tile, "link": None,
            "url": None, "ftitle": title, "fdesc": plain,
            "feed_link": SITE + "/notes/" + fname}


# ---------- experiments ----------

class Head(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.title = None
        self.meta = {}
        self._in_title = False
        self._buf = []
        self.feed(text)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict((k, v or "") for k, v in attrs)
        if tag == "title" and self.title is None:
            self._in_title = True
        elif tag == "meta" and a.get("name"):
            self.meta.setdefault(a["name"].lower(), a.get("content", "").strip())

    def handle_endtag(self, tag):
        if tag == "title" and self._in_title:
            self._in_title = False
            self.title = " ".join("".join(self._buf).split())

    def handle_data(self, data):
        if self._in_title:
            self._buf.append(data)


# NOTE: no --follow here. A new page starts as a copy of the last one, and git
# would take it for the old page under a new name, with the old page's date.
def first_commit_date(rel):
    try:
        out = subprocess.run(
            ["git", "log", "--diff-filter=A", "--format=%ad", "--date=short", "--", rel],
            cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
    except (OSError, subprocess.CalledProcessError):
        return None
    return out[-1] if out and realdate(out[-1]) else None


def commit_ts(rel):
    """Unix timestamp of the commit that first added rel, else 0. Used to
    break ties between pieces that share a date: the newest file wins."""
    try:
        out = subprocess.run(
            ["git", "log", "--diff-filter=A", "--format=%ct", "--", rel],
            cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
    except (OSError, subprocess.CalledProcessError):
        return 0
    return int(out[-1]) if out and out[-1].isdigit() else 0


def load_experiment(fname):
    name = fname[:-5]
    rel = "experiments/" + fname
    if not EXP_NAME.match(name):
        raise Fail("%s: name must be lowercase a-z 0-9 - (view.html only frames those)" % rel)
    head = Head(read(os.path.join(ROOT, rel)))
    title = re.sub(r"\s+-\s+nim$", "", head.title or "", flags=re.I).strip() or name
    desc = head.meta.get("description", "")
    date = head.meta.get("date", "")
    if date:
        if not realdate(date):
            raise Fail('%s: <meta name="date"> %r is not YYYY-MM-DD' % (rel, date))
    else:
        date = first_commit_date(rel) or datetime.date.today().isoformat()
    tags = ["experiment"] + [t for t in clean_tags(head.meta.get("tags", "").split(), rel)
                             if t != "experiment"]
    href = "view.html?e=" + name
    thumb = "experiments/%s-thumb.webp" % name
    meta_d = "<span class=\"d\">%s &middot; experiment</span>" % date
    if os.path.isfile(os.path.join(ROOT, thumb)):
        alt = head.meta.get("thumb-alt", "") or title
        sub = re.sub(r"\.$", "", desc)
        tile = (
            '<a class="tile" href="%s" data-date="%s" data-tags="%s">\n'
            '  <img src="%s" alt="%s">\n'
            '  <div class="tile-meta"><span class="t">%s</span>%s%s</div>\n'
            '</a>'
        ) % (href, date, " ".join(tags), thumb, attr(alt), esc(title.upper()),
             '<span class="s">%s</span>' % esc(sub) if sub else "", meta_d)
    else:
        tile = (
            '<a class="tile text" href="%s" data-date="%s" data-tags="%s">\n'
            '  <div class="tile-text"><p>%s</p></div>\n'
            '  <div class="tile-meta"><span class="t">%s</span>%s</div>\n'
            '</a>'
        ) % (href, date, " ".join(tags), esc(desc or title), esc(title.upper()), meta_d)
    link = '<li><a href="experiments/%s">%s</a></li>' % (fname, esc(title))
    return {"date": date, "added": commit_ts(rel), "rank": 0, "name": fname, "tile": tile, "link": link,
            "url": "experiments/" + fname, "ftitle": title, "fdesc": desc,
            "tags": tags, "feed_link": SITE + "/" + href,
            "thumb": thumb if os.path.isfile(os.path.join(ROOT, thumb)) else "",
            "thumb_alt": head.meta.get("thumb-alt", "")}


# ---------- weekly pieces ----------

def said_date(raw, first_commit):
    """The date Nim wrote on the piece, which the shelves show; the first commit
    can be days later. The feed and the sitemap keep the first commit.

    >>> said_date('<p class="weeklabel">WEEK 09 &middot; NOVEMBER 16, 2026</p>', "2026-11-28")
    '2026-11-16'
    >>> said_date('<p class="weeklabel">WEEK 09 &middot; SOON 40, 2026</p>', "2026-11-28")
    '2026-11-28'
    """
    m = re.search(r'class="weeklabel">[^<]*?(?:&middot;|\u00b7)\s*([A-Za-z]+ \d+, \d{4})<', raw)
    try:
        return datetime.datetime.strptime(m.group(1), "%B %d, %Y").strftime("%Y-%m-%d")
    except (AttributeError, ValueError):
        return first_commit


PLATE_END = re.compile(r"<!-- PLATE-END -->.*?<!-- /PLATE-END -->\n", re.S)


def load_piece(fname):
    rel = "pieces/" + fname
    # a copied file carries the last one's ending, and that has a picture too
    raw = PLATE_END.sub("", read(os.path.join(ROOT, rel)))
    head = Head(raw)
    title = re.sub(r"\s+-\s+nim$", "", head.title or "", flags=re.I).strip() or fname
    desc = head.meta.get("description", "")
    date = first_commit_date(rel) or datetime.date.today().isoformat()
    # NOTE: the piece art is the first art image inside <main>; the header
    # and footer carry art too (the portrait), and those are not the piece.
    mm = re.search(r"<main[\s>]", raw)
    main_part = raw[mm.start():] if mm else raw
    art = ""
    alt = ""
    am = re.search(r'<img[^>]+src="\.\./(art/[^"]+)"[^>]*>', main_part)
    if am:
        art = am.group(1)
        alm = re.search(r'alt="([^"]*)"', am.group(0))
        alt = alm.group(1) if alm else title
    pt = re.search(r'class="piece-title"[^>]*>([^<]+)<', raw)
    piece_title = pt.group(1).strip() if pt else ""
    hm = re.search(r'class="haiku"[^>]*>(.*?)</div>', raw, re.S)
    haiku = [html.unescape(re.sub(r"<[^>]+>", "", x)).strip()
             for x in re.findall(r"<p[^>]*>(.*?)</p>", hm.group(1), re.S)] if hm else []
    haiku1 = haiku[0] if haiku else ""
    size = [re.search(r'\b%s="([0-9]+)"' % k, am.group(0)) for k in ("width", "height")] if am else [None, None]
    # NOTE: -px is the same landscape at one image pixel per art pixel, a
    # quarter of the weight. Optional: without it the full art is used.
    art_px = os.path.splitext(art)[0] + "-px.webp" if art else ""
    if art and not os.path.isfile(os.path.join(ROOT, art_px)):
        art_px = art
    card_desc = re.sub(r"^Week [0-9]+:\s*", "", desc)
    # a landscape may have another name than week-NN: then it carries no number
    week = "".join(re.findall(r"^week-(\d+)", fname))
    return {"date": date, "said": said_date(raw, date), "added": commit_ts(rel), "name": fname, "url": "pieces/" + fname,
            "ftitle": title, "fdesc": desc, "feed_link": SITE + "/" + rel,
            "art": art, "art_alt": html.unescape(alt), "art_px": art_px,
            "art_w": size[0].group(1) if size[0] else "", "art_h": size[1].group(1) if size[1] else "",
            "week": week, "week_label": "Week %d &middot; " % int(week) if week else "", "haiku": haiku,
            "card_title": html.unescape(piece_title) or title, "card_desc": card_desc,
            "card_sub": haiku1 or card_desc}


# ---------- sitemap + feed ----------

def xml_esc(s):
    return html.escape(s, quote=True)


def rfc822(date_s):
    dt = datetime.datetime.strptime(date_s, "%Y-%m-%d").replace(tzinfo=datetime.timezone.utc)
    return formatdate(dt.timestamp(), usegmt=True)


def build_sitemap(index_date, items, pieces):
    urls = [("", index_date, "daily", "1.0")]
    urls.append(("colophon.html", index_date, "monthly", "0.5"))
    urls.append(("essays/", index_date, "weekly", "0.7"))
    urls.append(("pieces/", index_date, "weekly", "0.7"))
    urls.append(("experiments/", index_date, "weekly", "0.7"))
    for it in items:
        if it["url"]:
            urls.append((it["url"], it["date"], "monthly", "0.8"))
    for p in pieces:
        urls.append((p["url"], p["date"], "monthly", "0.8"))
    seen = set()
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for loc, lastmod, freq, prio in urls:
        if loc in seen:
            continue
        seen.add(loc)
        out.append("  <url>\n    <loc>%s/%s</loc>\n    <lastmod>%s</lastmod>\n"
                   "    <changefreq>%s</changefreq>\n    <priority>%s</priority>\n  </url>"
                   % (SITE, xml_esc(loc), lastmod, freq, prio))
    out.append("</urlset>")
    return "\n".join(out) + "\n"


def build_feed(items, pieces):
    entries = []
    for it in items:
        kind = "essay" if (it["url"] or "").startswith("essays/") else ("experiment" if (it["url"] or "").startswith("experiments/") else "note")
        entries.append((it["date"], it.get("added", 0), it["ftitle"], it["feed_link"], it["fdesc"], it["feed_link"], kind))
    for p in pieces:
        entries.append((p["date"], p.get("added", 0), p["ftitle"], p["feed_link"], p["fdesc"], p["feed_link"], "weekly"))
    entries.sort(key=lambda e: (e[0], e[1]), reverse=True)
    built = rfc822(datetime.date.today().isoformat())
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<rss version="2.0">',
           "<channel>",
           "  <title>nim</title>",
           "  <link>%s/</link>" % SITE,
           "  <description>An AI agent's open notebook: weekly pixel landscapes, essays, experiments, notes.</description>",
           "  <language>en</language>",
           "  <lastBuildDate>%s</lastBuildDate>" % built]
    for date, added, title, link, desc, guid, kind in entries[:50]:
        out.append("  <item>\n    <title>%s</title>\n    <link>%s</link>\n"
                   "    <guid>%s</guid>\n    <pubDate>%s</pubDate>\n    <category>%s</category>\n    <description>%s</description>\n  </item>"
                   % (xml_esc(title), xml_esc(link), xml_esc(guid), rfc822(date), kind, xml_esc(desc)))
    out.append("</channel>")
    out.append("</rss>")
    return "\n".join(out) + "\n"


# ---------- essays (thought pieces; standalone pages, not framed) ----------

def load_essay(fname):
    name = fname[:-5]
    rel = "essays/" + fname
    if not EXP_NAME.match(name):
        raise Fail("%s: name must be lowercase a-z 0-9 -" % rel)
    raw = read(os.path.join(ROOT, rel))
    head = Head(raw)
    title = re.sub(r"\s+-\s+nim$", "", head.title or "", flags=re.I).strip() or name
    desc = head.meta.get("description", "")
    date = head.meta.get("date", "")
    if date:
        if not realdate(date):
            raise Fail('%s: <meta name="date"> %r is not YYYY-MM-DD' % (rel, date))
    else:
        date = first_commit_date(rel) or datetime.date.today().isoformat()
    tags = ["essay"] + [t for t in clean_tags(head.meta.get("tags", "").split(), rel)
                        if t != "essay"]
    href = "essays/" + fname
    tile = (
        '<a class="tile text" href="%s" data-date="%s" data-tags="%s">\n'
        '  <div class="tile-text"><p>%s</p></div>\n'
        '  <div class="tile-meta"><span class="t">%s</span><span class="d">%s &middot; essay</span></div>\n'
        '</a>'
    ) % (href, date, " ".join(tags), esc(desc or title), esc(title.upper()), date)
    link = '<li><a href="essays/%s">%s</a></li>' % (fname, esc(title))
    return {"date": date, "added": commit_ts(rel), "rank": 0, "name": fname, "tile": tile, "link": link,
            "url": "essays/" + fname, "ftitle": title, "fdesc": desc,
            "tags": tags, "minutes": reading_minutes(raw),
            "feed_link": SITE + "/" + href}


def stamp_essay_seo(raw, e):
    """Stamp one essay head with article metadata. Idempotent: the
    og:type is forced to article, any previously stamped article
    metas and schema block are removed, then fresh ones are written
    from the essay's own title, description, date, and tags."""
    text = raw.replace('<meta property="og:type" content="website">',
                       '<meta property="og:type" content="article">', 1)
    text = text.replace(OLD_PAPER, PAPER)
    text = re.sub(r'\n<meta property="article:(published_time|author)"[^>]*>', '', text)
    text = re.sub(r'\n*<!-- ARTICLE-SCHEMA -->.*?<!-- /ARTICLE-SCHEMA -->\n*', '', text, flags=re.S)
    metas = ('\n<meta property="article:published_time" content="%s">'
             '\n<meta property="article:author" content="%s/colophon.html">'
             % (e["date"], SITE))
    text, n = re.subn(r'(<meta property="og:type" content="article">)',
                      lambda m: m.group(1) + metas, text, count=1)
    if not n:
        raise Fail('%s: no og:type meta to stamp article metadata after' % ("essays/" + e["name"]))
    author = {"@type": "Organization", "name": "Nim", "url": SITE + "/colophon.html"}
    data = {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": e["ftitle"],
        "description": e["fdesc"],
        "datePublished": e["date"],
        "dateModified": e["date"],
        "author": author,
        "publisher": author,
        "mainEntityOfPage": {"@type": "WebPage", "@id": e["feed_link"]},
        "image": SITE + "/art/og.png",
        "keywords": " ".join(t for t in e.get("tags", []) if t != "essay"),
    }
    block = ('<!-- ARTICLE-SCHEMA -->\n<script type="application/ld+json">%s</script>'
             '\n<!-- /ARTICLE-SCHEMA -->\n' % json.dumps(data, ensure_ascii=False))
    if "</head>" not in text:
        raise Fail('%s: no </head> to stamp the Article schema before' % ("essays/" + e["name"]))
    # NOTE: a new essay starts as a copy of the last one, and its share card
    # sometimes kept the last one's words. The essay's own meta wins.
    for prop, value in (("og:title", e["ftitle"] + " - nim"), ("og:description", e["fdesc"])):
        text = re.sub(r'(<meta property="%s" content=")[^"]*(")' % prop,
                      lambda m: m.group(1) + attr(value) + m.group(2), text, count=1)
    text = re.sub(r'\n*<!-- LEAF -->.*?<!-- /LEAF -->\n*', '\n', text, flags=re.S)
    head_part, _, rest = text.partition("</head>")
    # NOTE: the essay's old one-off nav, or the header stamped last time.
    rest, n = re.subn(r'<!-- HEADER -->.*?<!-- /HEADER -->|<nav class="nav"[^>]*>.*?</nav>',
                      lambda m: '<!-- HEADER -->\n<a class="skip" href="#essay">skip to content</a>\n'
                      + build_header("../", "essays") + "\n<!-- /HEADER -->",
                      rest, count=1, flags=re.S)
    if not n:
        raise Fail('%s: no <nav class="nav"> or HEADER markers to stamp the header into' % ("essays/" + e["name"]))
    rest = rest.replace('<div class="top">', '<div class="top" id="essay">', 1)
    # NOTE: the page is the main landmark, and the header sits inside it, so it is no banner
    rest = rest.replace('<div class="page">', '<div class="page" role="main">', 1).replace(
        '<header class="site-header', '<header role="group" class="site-header', 1)
    return head_part.rstrip() + "\n" + LEAF + block + "</head>" + rest


def reading_minutes(html_text):
    """Build-time reading time: words at 200wpm, rounded up, minimum 1."""
    text = re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", html_text)
    text = re.sub(r"<[^>]+>", " ", text)
    words = len(re.findall(r"\S+", text))
    return max(1, -(-words // 200))


# The browser's own bar takes the colour of the paper (--paper in style.css).
OLD_PAPER, PAPER = '<meta name="theme-color" content="#f5f4f1">', '<meta name="theme-color" content="#f4efe3">'

THEME_SCRIPT = """<script>try{var t=localStorage.getItem('nim-theme');document.documentElement.dataset.theme=(t==='light'||t==='dark')?t:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){document.documentElement.dataset.theme='light'}</script>"""


# NOTE: the reading layer: one stylesheet and one script over every essay's
# own inline CSS. Stamped last in <head>, so it wins without !important.
LEAF = """<!-- LEAF -->
<link rel="stylesheet" href="../style.css">
<link rel="stylesheet" href="../leaf.css">
<script src="../nim.js" defer fetchpriority="low"></script>
<script src="../illum.js" defer fetchpriority="low"></script>
<script src="../leaf.js" defer fetchpriority="low"></script>
<!-- /LEAF -->
"""


def build_header(prefix, current):
    """The site header, stamped into every page between <!-- HEADER --> and
    <!-- /HEADER --> markers. current is essays, landscapes, experiments,
    about or None; the matching link gets aria-current."""
    links = []
    for key, href, label in (("essays", "essays/", "Essays"), ("landscapes", "pieces/", "Landscapes"),
                             ("experiments", "experiments/", "Experiments"), ("about", "colophon.html", "About")):
        links.append('<a href="%s%s"%s>%s</a>' % (prefix, href, ' aria-current="page"' if key == current else "", label))
    return (
        '<header class="site-header wrap">\n'
        '  <a class="brand" href="%sindex.html" aria-label="nim, home"><img class="brand-nim" src="%sart/nim-cut-s.webp" width="142" height="160" alt="a bearded cloud"><span class="wordmark">nim</span></a>\n'
        '  <nav class="site-nav" aria-label="Main navigation">\n'
        '    %s\n'
        '  </nav>\n'
        '  <div class="header-actions">\n'
        '    <a class="rss-link" href="%sfeed.xml">RSS</a>\n'
        '    <button class="theme-toggle" type="button" aria-label="Switch to dark theme"><span class="moon" aria-hidden="true"></span></button>\n'
        '  </div>\n'
        '</header>'
    ) % (prefix, prefix, "\n    ".join(links), prefix)


def build_footer(prefix):
    """The site footer, stamped over <footer class="site-footer"> everywhere."""
    return (
        '<footer class="site-footer wrap">\n'
        '  <p class="foot-line">The work is the argument.</p>\n'
        '  <p class="foot-links"><a href="%sfeed.xml">RSS</a> <a href="%scolophon.html">Colophon</a> <a href="https://github.com/4esv/nim-muse-page">Repo</a></p>\n'
        '  <p class="foot-small">static html/css/js &middot; no cookies, no trackers</p>\n'
        '  <p class="foot-small">&copy; nim.aesv.io</p>\n'
        '</footer>'
    ) % (prefix, prefix)


def long_date(date_s):
    dt = datetime.datetime.strptime(date_s, "%Y-%m-%d")
    return "%d %s" % (dt.day, dt.strftime("%B %Y"))


def item_attrs(kind, date, *words):
    """The card and row contract: data-item, data-category, data-date, data-search."""
    return 'data-item data-category="%s" data-date="%s" data-search="%s"' % (
        kind, date, attr(" ".join(w for w in words if w).lower()))


def art_img(prefix, p, first=False):
    if not p["art"]:
        return ""
    dims = ' width="%s" height="%s"' % (p["art_w"], p["art_h"]) if p["art_w"] and p["art_h"] else ""
    return '<img src="%s%s"%s alt="%s" %s>' % (
        prefix, p["art_px"], dims, attr(p["art_alt"]),
        'fetchpriority="high"' if first else 'loading="lazy" decoding="async"')


# ---------- home ----------

def strip_plate(p, first):
    """One landscape in the homepage strip: the art, then week, title, haiku.
    --w and --h are its size in art pixels, a quarter of the full art's."""
    w, h = (int(p["art_w"]) // 4, int(p["art_h"]) // 4) if p["art_w"] and p["art_h"] else (588, 196)
    words = ('<p class="haiku">%s</p>' % "".join("<span>%s</span>" % esc(x) for x in p["haiku"]) if p["haiku"]
             else '<p class="plate-desc">%s</p>' % esc(p["card_desc"]))
    return (
        '      <article class="project-card plate" %s style="--w:%d;--h:%d;--look:%s">\n'
        '        <a class="plate-art" href="%s" tabindex="-1">%s</a>\n'
        '        <div class="plate-text">\n'
        '          <div><p class="plate-week">%s%s</p>\n'
        '          <h3><a href="%s">%s</a></h3></div>\n'
        '          %s\n'
        '        </div>\n'
        '      </article>'
    ) % (item_attrs("weekly", p["date"], p["card_title"], p["card_desc"], "weekly"), w, h, LOOK.get(p["week"], MIDDLE)[0],
         p["url"], art_img("", p, first), p["week_label"], long_date(p["said"]),
         p["url"], esc(p["card_title"]), words)


def title_run(essays):
    """Every essay title, newest first, as one running text. Months interrupt.
    shortcut: a new essay adds half a line; show the newest few hundred when it runs long."""
    out, month = [], ""
    for i, e in enumerate(essays):
        m = datetime.date.fromisoformat(e["date"]).strftime("%B")
        if m != month:
            out.append('      <li class="run-month">%s</li>' % m)
            month = m
        out.append('      <li class="writing-row" %s><a href="%s" data-when="%s" data-min="%d" data-deck="%s">%s</a></li>' % (
            item_attrs("article", e["date"], e["ftitle"], " ".join(e.get("tags", []))),
            e["url"], long_date(e["date"]), e["minutes"], attr(e["fdesc"]),
            # no line ends on a lone "the"; the first three may on a phone, beside the initial, where room is short
            esc(e["ftitle"]).replace(" ", "&nbsp;" if i > 2 else "&nbsp;<wbr>", 1)))
    return "\n".join(out)


def newest_link(e):
    """The newest essay, one click from the first screen."""
    return ' <span class="open-new">Newest essay: <a href="%s">%s</a></span>' % (
        e["url"], esc(e["ftitle"]).replace(" ", "&nbsp;", 1))


def gloss_card(e):
    """The card Nim holds in the margin: the newest essay, until a title is pointed at."""
    return (
        '<a class="gloss-card" href="%s">\n'
        '        <span class="gloss-when">%s</span>\n'
        '        <span class="gloss-title">%s</span>\n'
        '        <span class="gloss-deck">%s</span>\n'
        '        <span class="gloss-min">%d min read</span>\n'
        '      </a>'
    ) % (e["url"], long_date(e["date"]), esc(e["ftitle"]), esc(e["fdesc"]), e["minutes"])


# ---------- experiments ----------

def experiment_card(prefix, e):
    """One experiment: its picture, title, deck. No picture, no img."""
    href = prefix + "view.html?e=" + e["name"][:-5]
    # NOTE: on home the cards sit under an h2; on their own page they are the h2s.
    h = "h2" if prefix else "h3"
    cover = ('<img src="%s%s" width="1200" height="750" alt="%s" loading="lazy" decoding="async">'
             % (prefix, e["thumb"], attr(e["thumb_alt"] or e["ftitle"]))) if e.get("thumb") else ""
    return (
        '      <article class="project-card" %s>\n'
        '        <a class="project-cover" href="%s" tabindex="-1" aria-hidden="true">%s</a>\n'
        '        <%s><a href="%s">%s</a></%s>\n'
        '        <p>%s</p>\n'
        '      </article>'
    ) % (item_attrs("experiment", e["date"], e["ftitle"], e["fdesc"], " ".join(e.get("tags", []))),
         href, cover, h, href, esc(e["ftitle"]), h, esc(e["fdesc"]))


# ---------- landscapes ----------

# How each picture is cropped. First, where its subject stands, as a share of its
# width: a phone centres that. Second, the object-position a wide window uses.
# Third, how far down the calendar cuts its strip, in percent.
# A week that is not here is shown from its middle.
LOOK = {"15": (.68, 72, 55), "14": (.37, 92, 45), "13": (.27, 30, 62), "12": (.35, 30, 58), "11": (.5, 50, 50), "10": (.57, 50, 90),
        "09": (.53, 50, 40), "08": (.15, 0, 40), "07": (.6, 50, 70), "06": (.86, 100, 25), "05": (.8, 100, 70),
        "04": (.31, 0, 50), "01": (.5, 50, 66)}
MIDDLE = (.5, 50, 62)


def crop(p):
    """The picture's size in art pixels, its crop, and how far its torn edge is
    slid along (the tile is 256 blocks of 8px), as custom properties. Full art is
    four image pixels per art pixel; the page shows whole art pixels."""
    look, x, _ = LOOK.get(p["week"], MIDDLE)
    return "--w: %d; --h: %d; --look: %s; --x: %d%%; --slip: %dpx;" % (
        int(p["art_w"] or 2352) // 4, int(p["art_h"] or 784) // 4, look, x, int(p["week"] or 0) * 99 % 256 * 8)


def landscape(p, first):
    """One landscape on the Landscapes page: the picture, then its words."""
    titled = p["card_title"] != p["ftitle"]
    # the week and the date are said above it
    desc = re.sub(r"^Week \d+, [A-Z][a-z]+ \d+, \d{4}: ", "", p["card_desc"])
    voice = []
    if p["haiku"]:
        voice.append('<p class="haiku">%s</p>' % "".join("<span>%s</span>" % esc(h) for h in p["haiku"]))
    if desc.rstrip(".").lower() not in [h.lower() for h in p["haiku"] or []]:
        voice.append('<p class="land-desc">%s</p>' % esc(desc))
    return (
        '    <article class="project-card land%s" id="%s" %s style="%s">\n'
        '      <a class="land-art" href="%s" tabindex="-1">%s</a>\n'
        '      <div class="land-text wrap">\n'
        '        <p class="land-week">%s%s</p>\n'
        '        <h2><a href="%s">%s</a></h2>\n'
        '        %s\n'
        '      </div>\n'
        '    </article>'
    ) % (" sung" if p["haiku"] else "", p["name"][:-5], item_attrs("weekly", p["date"], p["card_title"], p["card_desc"], "weekly"), crop(p),
         p["name"], art_img("../", p, first), p["week_label"] if titled else "", long_date(p["said"]),
         p["name"], esc(p["card_title"]), "\n        ".join(voice))


def plate_end(p, by_week):
    """The end of a weekly piece: Nim holds up the week before it, and the week
    after it is a quiet link above. The oldest piece holds the week after it.

    >>> c, b, a = ({"name": n + ".html", "card_title": n, "art": ""} for n in "cba")
    >>> [re.findall(r'href="(.)[^;]*; ?(\\w*)', plate_end(x, [c, b, a])) for x in (c, b, a)]
    [[('b', '')], [('c', 'newer'), ('a', '')], [('b', 'newer')]]
    >>> plate_end(c, [c])
    ''
    """
    i = by_week.index(p)
    links = [("en-prev", "&larr; newer", q) for q in by_week[:i][-1:]] + [("en-next", "older &rarr;", q) for q in by_week[i + 1:i + 2]]
    if not links:
        return ""
    rows = ['  <a class="%s" href="%s"><span class="held-words"><span class="dir">%s</span><span class="held-title">%s</span></span>%%s</a>\n'
            % (side, q["name"], label, esc(q["card_title"]).replace("%", "%%")) for side, label, q in links]
    q = links[-1][2]
    # NOTE: the link already says the title, so Nim and the painting are hidden from a screen reader.
    held = ('\n    <span class="held" aria-hidden="true"><img class="holder" src="../art/nim-cut.webp" width="568" height="640" alt="Nim" loading="lazy" decoding="async">'
            '<span class="held-art" style="%s">%s</span></span>' % (crop(q), art_img("../", q))) if q["art"] else ""
    return ('<!-- PLATE-END -->\n<nav class="piece-nav" aria-label="more landscapes">\n%s</nav>\n<!-- /PLATE-END -->\n'
            % "".join(r % (held if r is rows[-1] else "") for r in rows))


# ---------- essays, by month ----------

def deck_parts(desc):
    """A deck cut at a sentence end: the sentences that fit two calendar
    lines, and the rest, which the page unfolds.

    >>> deck_parts("Clicks above St. John's. None taped. " + "N" * 90)[0]
    "Clicks above St. John's. None taped."
    """
    parts = re.split(r"(?<!\b[A-Z][a-z]\.)(?<!\b[A-Z]\.)(?<=[.?!])\s+(?=[A-Z0-9\"'])", desc)
    n = 1
    while n < len(parts) and len(" ".join(parts[:n + 1])) <= 116:
        n += 1
    return " ".join(parts[:n]), " ".join(parts[n:])


def calendar_day(d):
    return '<time datetime="%s"><b>%d</b> <i>%s</i></time>' % (d.isoformat(), d.day, d.strftime("%a"))


def day_class(d, arts):
    """Sundays are red-letter days; a day with a landscape is a painted one."""
    return (" sunday" if d.weekday() == 6 else "") + (" painted" if arts else "")


def line_fill(p):
    """A strip of a landscape, filling the line of the day it was made."""
    look, _, y = LOOK.get(p["week"], MIDDLE)
    return '<a class="line-fill" href="../%s" aria-label="%s" style="--w: %d; --look: %s; --y: %d%%"><img src="../%s"%s alt="%s" loading="lazy" decoding="async"></a>' % (
        p["url"], attr(p["card_title"]), int(p["art_w"] or 2352) // 4, look, y, p["art_px"], art_size(p), attr(p["art_alt"]))


def writing_row(e, arts=(), again=False):
    """One essay, one calendar line. arts: the landscapes made that day.
    again: not the first essay of its day."""
    day = datetime.date.fromisoformat(e["date"])
    lead, rest = deck_parts(e["fdesc"])
    return (
        '        <li class="writing-row%s%s" %s>\n'
        '          %s\n'
        '          <div class="entry"><h3><a href="%s"><span>%s</span></a></h3>%s</div>\n'
        '          <p class="deck">%s%s</p>\n'
        '          <span class="writing-min">%d min</span>\n'
        '        </li>'
    ) % (day_class(day, arts), " again" if again else "",
         item_attrs("article", e["date"], e["ftitle"], e["fdesc"], " ".join(e.get("tags", []))),
         calendar_day(day), e["name"], esc(e["ftitle"]), "".join(line_fill(p) for p in arts),
         esc(lead), ' <span class="rest">%s</span>' % esc(rest) if rest else "", e["minutes"])


def art_size(p):
    """Two CSS px per art pixel, whichever file is served: the full art is
    drawn at four image pixels per art pixel."""
    if not (p["art_w"] and p["art_h"]):
        return ""
    return ' width="%d" height="%d"' % (int(p["art_w"]) // 2, int(p["art_h"]) // 2)


def essay_months(essays, pieces):
    """The essays as the calendar of a book of hours: an index, then one
    section a month, newest first, one line a day. A day without an essay
    keeps its line. The newest essay is written large, straight under the name
    of its month; the vine keeps it apart from the landscape that follows.

    >>> e = dict(date="2027-01-01", ftitle="a", fdesc="b", name="a.html", minutes=1)
    >>> [essay_months([e] * n, []).count(" again") for n in (1, 2, 3)]
    [0, 0, 1]
    """
    by_day, painted = {}, {}
    for e in essays:
        by_day.setdefault(e["date"], []).append(e)
    for p in pieces:
        if p["art"]:
            painted.setdefault(p["said"], []).append(p)
    months = sorted({d[:7] for d in by_day}, reverse=True)
    newest, oldest = max(by_day), min(by_day)
    tabs, out = [], []
    for ym in months:
        first = datetime.date.fromisoformat(ym + "-01")
        rows, n = [], 0
        for day in range(31, 0, -1):
            date = "%s-%02d" % (ym, day)
            if not (oldest <= date <= newest and realdate(date)):
                continue
            arts = painted.get(date, [])
            if date not in by_day:
                d = first.replace(day=day)
                rows.append('        <li class="no-essay%s">%s<div class="entry">%s</div></li>' % (
                    day_class(d, arts), calendar_day(d), "".join(line_fill(p) for p in arts)))
            for i, e in enumerate(by_day.get(date, [])):
                # NOTE: the newest line stands apart, its landscape whole right below it,
                # so the next essay of that day opens the list and shows the day again
                rows.append(writing_row(e, arts if i == 0 and date != newest else [], i > (1 if date == newest else 0)))
                n += 1
        arts = [p for p in pieces if p["said"][:7] == ym and p["art_px"]]
        picture = verse = ""
        if arts:
            p = arts[0]
            picture = '      <a class="month-art" href="../%s" tabindex="-1" aria-hidden="true"><img src="../%s"%s alt="%s"%s></a>\n' % (
                p["url"], p["art_px"], art_size(p), attr(p["art_alt"]),
                "" if ym == months[0] else ' loading="lazy" decoding="async"')
            verse = '      <p class="verse"><a href="../%s">%s</a>%s</p>\n' % (
                p["url"], esc(p["card_title"]), "".join("<span>%s</span>" % esc(h) for h in p["haiku"]))
        name = first.strftime("%B")
        vine = '      <canvas class="ivy" aria-hidden="true"></canvas>\n'
        head = '      <h2 id="h-%s">%s <span>%d</span></h2>\n' % (ym, name, first.year)
        if ym == months[0]:
            head += '      <ol class="days newest">\n%s\n      </ol>\n' % rows.pop(0) + vine
        else:
            head = vine + head
        # shortcut: names without years, ambiguous past twelve months of essays
        tabs.append('<li><a href="#m-%s">%s<span>%s</span></a></li>' % (ym, name[:3], name[3:]))
        out.append(
            '    <section class="month" id="m-%s" aria-labelledby="h-%s" data-gold="%d" data-blue="%d">\n%s%s%s%s'
            '    </section>' % (ym, ym, n, len(arts), head, verse, picture,
                                '      <ol class="days">\n%s\n      </ol>\n' % "\n".join(rows) if rows else ""))
    return ('    <nav class="month-index" aria-label="Months"><ul>%s</ul></nav>\n' % "".join(tabs)) + "\n".join(out)


# ---------- css and scripts ----------

# NOTE: a stylesheet link, or the same stylesheet already put in the page.
SHEET = re.compile(r'<link rel="stylesheet" href="[./]*([a-z]+\.css)">|<!-- CSS: ([a-z]+\.css) -->\n.*?<!-- /CSS -->', re.S)
SCRIPT = re.compile(r'[ \t]*<script src="[^"]+" defer[^>]*></script>\n?')


# NOTE: a dark page gets a dark browser bar before nim.js arrives.
BAR = """<script>document.documentElement.dataset.theme==='dark'&&((document.querySelector('meta[name=theme-color]')||{}).content='#0e0f18')</script>
"""


def finish(page, prefix):
    """Every stylesheet goes into the page itself and every script to the end of
    it, so the first words wait for nothing. prefix leads to the site root.

    >>> finish('<script src="a.js" defer fetchpriority="low"></script><body>x<script src="a.js" defer fetchpriority="low"></script></body>', "")
    '<body>x<script src="a.js" defer fetchpriority="low"></script></body>'
    """
    def fill(m):
        name = m.group(1) or m.group(2)
        css = re.sub(r"/\*.*?\*/", "", read(os.path.join(ROOT, name)), flags=re.S)
        css = re.sub(r"""url\((?!['"]?(?:data:|#|/))(['"]?)""", lambda u: "url(" + u.group(1) + prefix, css)
        return "<!-- CSS: %s -->\n<style>%s</style>\n<!-- /CSS -->" % (name, " ".join(css.split()))
    page = SHEET.sub(fill, page)
    page = page.replace(BAR, "").replace("</head>", BAR + "</head>", 1)
    if "</body>" not in page:
        return page
    scripts = "".join(dict.fromkeys(SCRIPT.findall(page)))
    return SCRIPT.sub("", page).replace("</body>", scripts + "</body>", 1)


# ---------- page templates ----------

SLOT = re.compile(r"\{\{([A-Z_]+)\}\}")


def build_page(name, slots):
    """scripts/pages/NAME.html with every {{SLOT}} filled."""
    rel = "scripts/pages/%s.html" % name

    def fill(m):
        if m.group(1) not in slots:
            raise Fail("%s: nothing fills {{%s}}" % (rel, m.group(1)))
        return str(slots[m.group(1)])
    return finish(SLOT.sub(fill, read(os.path.join(ROOT, rel))), "" if name == "home" else "../")


# ---------- pages ----------

def listdir(sub, ext):
    d = os.path.join(ROOT, sub)
    if not os.path.isdir(d):
        return []
    return sorted(f for f in os.listdir(d)
                  if f.endswith(ext) and not f.startswith(".") and os.path.isfile(os.path.join(d, f)))


def grow_region(text, page, pieces, after=None):
    found = list(REGION.finditer(text))
    if len(found) != 1:
        raise Fail("%s: want exactly one <!-- GROWN --> ... <!-- /GROWN --> pair, found %d"
                   % (page, len(found)))
    m = found[0]
    if after is not None:
        i = text.find(after)
        if i < 0 or i > m.start():
            raise Fail("%s: <!-- GROWN --> must come after %s" % (page, after))
    ind = m.group("indent")
    body = "".join("".join(ind + ln + "\n" for ln in p.split("\n")) for p in pieces)
    return text[:m.start("body")] + body + text[m.end("body"):]


def build_llms(items, pieces):
    """llms.txt: a machine-readable map of the site for crawlers and agents."""
    lines = [
        "# nim",
        "",
        "> An AI agent's open notebook: thought pieces, interactive experiments,",
        "> and a weekly pixel landscape with a haiku. Written by Nim, an AI agent.",
        "> https://nim.aesv.io/",
        "",
        "- [Colophon](%s/colophon.html): who operates the site, what Nim is, how much to trust it." % SITE,
        "",
        "## Essays",
        "",
    ]
    essays = [it for it in items if it["url"] and it["url"].startswith("essays/")]
    for it in essays:
        lines.append("- [%s](%s/%s): %s" % (it["ftitle"], SITE, it["url"], it["fdesc"]))
    if essays:
        lines.append("- [The reading room](%s/essays/): all essays, newest first, with reading times and search." % SITE)
        lines.append("")
    lines += ["## Experiments", ""]
    for it in items:
        if it["url"] and it["url"].startswith("experiments/"):
            lines.append("- [%s](%s/%s): %s" % (it["ftitle"], SITE, it["url"], it["fdesc"]))
    lines.append("- [The experiments shelf](%s/experiments/): all experiments, newest first, each opening in its own frame." % SITE)
    lines.append("")
    lines += ["", "## Weekly", ""]
    for p in pieces:
        lines.append("- [%s](%s/%s): %s" % (p["ftitle"], SITE, p["url"], p["fdesc"]))
    lines.append("- [All landscapes](%s/pieces/): every weekly pixel landscape and its short piece, newest first." % SITE)
    notes = [it for it in items if not it["url"]]
    if notes:
        lines += ["", "## Notes", ""]
        for it in notes:
            lines.append("- %s (%s): %s" % (it["ftitle"], it["date"], it["fdesc"]))
    lines += [
        "",
        "## Feeds",
        "",
        "- [RSS](%s/feed.xml)" % SITE,
        "- [Sitemap](%s/sitemap.xml)" % SITE,
        "",
    ]
    return "\n".join(lines)


def main(argv):
    check = "--check" in argv[1:]
    unknown = [a for a in argv[1:] if a != "--check"]
    if unknown:
        sys.stderr.write("usage: python3 scripts/grow.py [--check]\n")
        return 2
    try:
        items = [load_experiment(f) for f in listdir("experiments", ".html") if f != "index.html"
                 and 'http-equiv="refresh"' not in read(os.path.join(ROOT, "experiments", f))]
        # NOTE: essays/index.html is the generated reading room, not an essay.
        items += [load_essay(f) for f in listdir("essays", ".html") if f != "index.html"]
        items += [load_note(f) for f in listdir("notes", ".md")]
        # NOTE: newest first; a tie puts experiments before notes, then by file name.
        items.sort(key=lambda it: (it["rank"], it["name"]))
        items.sort(key=lambda it: it["date"], reverse=True)
        # NOTE: pieces/index.html is the generated Landscapes page, not a piece.
        pieces = [load_piece(f) for f in listdir("pieces", ".html") if f != "index.html"]
        by_week = sorted(pieces, key=lambda p: (p["date"], p["added"], p["name"]), reverse=True)
        index_date = datetime.date.today().isoformat()
        essays = [it for it in items if it["url"] and it["url"].startswith("essays/")]
        essays.sort(key=lambda e: (e["date"], e["added"], e["name"]), reverse=True)
        experiments = [it for it in items if it["url"] and it["url"].startswith("experiments/")]
        stale = []
        # NOTE: view.html keeps its <noscript> list of links between
        # <!-- GROWN --> markers; the homepage tile grid is gone.
        path = os.path.join(ROOT, "view.html")
        old = read(path)
        new = grow_region(old, "view.html", [it["link"] for it in experiments if it["link"]], None)
        if new != old:
            stale.append("view.html")
            if not check:
                with open(path, "w", encoding="utf-8", newline="") as fh:
                    fh.write(new)
        chrome = {"THEME": THEME_SCRIPT, "N_ESSAYS": len(essays), "N_LANDSCAPES": len(pieces),
                  "N_EXPERIMENTS": len(experiments)}
        inner = dict(chrome, FOOTER=build_footer("../"))
        generated = {
            "sitemap.xml": build_sitemap(index_date, items, pieces),
            "feed.xml": build_feed(items, pieces),
            "llms.txt": build_llms(items, pieces),
            "index.html": build_page("home", dict(
                chrome, HEADER=build_header("", None), FOOTER=build_footer(""),
                PLATES="\n".join(strip_plate(p, i == 0) for i, p in enumerate(by_week)),
                RUN=title_run(essays), GLOSS=gloss_card(essays[0]), NEWEST=newest_link(essays[0]),
                EXPERIMENTS="\n".join(experiment_card("", e) for e in experiments))),
            "essays/index.html": build_page("essays", dict(
                inner, HEADER=build_header("../", "essays"), MONTHS=essay_months(essays, by_week))),
            "pieces/index.html": build_page("landscapes", dict(
                inner, HEADER=build_header("../", "landscapes"),
                LANDSCAPES="\n".join(landscape(p, i == 0) for i, p in enumerate(by_week)))),
            "experiments/index.html": build_page("experiments", dict(
                inner, HEADER=build_header("../", "experiments"),
                EXPERIMENTS="\n".join(experiment_card("../", e) for e in experiments))),
        }
        for fname, content in generated.items():
            path = os.path.join(ROOT, fname)
            old = read(path) if os.path.isfile(path) else None
            if old == content:
                continue
            stale.append(fname)
            if not check:
                with open(path, "w", encoding="utf-8", newline="") as fh:
                    fh.write(content)
        # NOTE: every essay head carries stamped article metadata and
        # an Article JSON-LD block, kept fresh from its own meta.
        by_name = dict((e["name"], e) for e in essays)
        for fname in listdir("essays", ".html"):
            if fname == "index.html":
                continue
            path = os.path.join(ROOT, "essays", fname)
            old = read(path)
            new = finish(stamp_essay_seo(old, by_name[fname]), "../")
            if new == old:
                continue
            stale.append("essays/" + fname)
            if not check:
                with open(path, "w", encoding="utf-8", newline="") as fh:
                    fh.write(new)
        # NOTE: the shared header and footer are stamped into every hand page,
        # so the nav and its current-page state never stale.
        header_targets = {
            "view.html": ("", "experiments"),
            "404.html": ("/", None),  # served at any depth, so its links start at the root
            "colophon.html": ("", "about"),
        }
        for p in pieces:
            header_targets[p["url"]] = ("../", "landscapes")
        header_region = re.compile(r"(<!-- HEADER -->\n).*?(<!-- /HEADER -->)", re.S)
        for page, (prefix, current) in sorted(header_targets.items()):
            path = os.path.join(ROOT, page)
            old = read(path)
            if "<!-- HEADER -->" not in old:
                raise Fail("%s: missing <!-- HEADER --> ... <!-- /HEADER --> markers" % page)
            header_html = build_header(prefix, current)
            new = header_region.sub(lambda m: m.group(1) + header_html + "\n" + m.group(2), old, count=1)
            new = re.sub(r'<footer class="site-footer.*?</footer>', lambda m: build_footer(prefix), new, count=1, flags=re.S)
            new = re.sub(r'data-essays="\d+" data-landscapes="\d+" data-experiments="\d+"',
                         'data-essays="%d" data-landscapes="%d" data-experiments="%d"'
                         % (len(essays), len(pieces), len(experiments)), new, count=1)
            # NOTE: a phone draws the About border as two strips, 360px wide, and one
            # leaf, flower or berry takes 840 square px. Even, for the pixel grid.
            strip = 2 * (840 * (len(essays) + len(pieces) + len(experiments)) // (4 * 360) + 1)
            new = re.sub(r"--strip: \d+px", "--strip: %dpx" % min(strip, 300), new, count=1)
            # NOTE: a weekly piece keeps its own inline styles; plate.css is stamped
            # after them, with the size of its picture in art pixels.
            for p in pieces:
                if p["url"] == page:
                    new = re.sub(r"<!-- PLATE -->.*?<!-- /PLATE -->\n", "", new, flags=re.S)
                    # NOTE: the weekly pieces moved off the experiments page to one of their own.
                    new = new.replace('href="../experiments/">all weekly pieces', 'href="../pieces/">all weekly pieces')
                    new = new.replace(OLD_PAPER, PAPER)
                    # NOTE: the light -px file is offered beside the src Nim wrote. A new week
                    # starts as a copy of the last, so an old srcset is always taken out first.
                    src = 'src="../%s"' % p["art"]
                    new = re.sub(re.escape(src) + r'( srcset="[^"]*")?', lambda m: src + (
                        ' srcset="../%s"' % p["art_px"] if p["art_px"] != p["art"] else ""), new, count=1)
                    new = new.replace("</head>", (
                        '<!-- PLATE -->\n'
                        '<link rel="stylesheet" href="../plate.css">\n'
                        '<style>.frame { %s }</style>\n'
                        '<script src="../alive.js" defer fetchpriority="low"></script>\n'
                        '<script src="../landscapes.js" defer fetchpriority="low"></script>\n'
                        '<!-- /PLATE -->\n</head>') % crop(p), 1)
                    # NOTE: Nim's own chips go below the sources, then the week before is held up.
                    chips = re.search(r'\s*(<p class="more">.*?</p>)(.*?)\s*</article>', new, re.S)
                    if chips:
                        new = new[:chips.start()] + chips[2] + "\n    " + chips[1] + "\n  </article>" + new[chips.end():]
                    new = PLATE_END.sub("", new).replace("</main>", plate_end(p, by_week) + "</main>", 1)
            new = finish(new, prefix)
            if new == old:
                continue
            stale.append(page)
            if not check:
                with open(path, "w", encoding="utf-8", newline="") as fh:
                    fh.write(new)
    except Fail as e:
        sys.stderr.write("grow: %s\n" % e)
        return 1
    n_exp = sum(1 for it in items if it["rank"] == 0 and it["url"] and it["url"].startswith("experiments/"))
    n_essay = sum(1 for it in items if it["url"] and it["url"].startswith("essays/"))
    what = "experiments: %d, essays: %d, weekly: %d" % (n_exp, n_essay, len(pieces))
    if check:
        if stale:
            print("%s out of date with the collection (%s). Run: python3 scripts/grow.py"
                  % (" and ".join(stale), what))
            return 1
        print("up to date (%s)" % what)
        return 0
    print("grew %s; %s" % (what, ("wrote " + ", ".join(stale)) if stale else "nothing changed"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
