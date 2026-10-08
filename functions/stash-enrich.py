import re
import json
import html as htmllib
from urllib.parse import urlparse, quote
from collections import Counter

import requests

UA = "Mozilla/5.0 (compatible; StashSenseBot/1.0) AppleWebKit/537.36 Chrome/120 Safari/537.36"
TIMEOUT = 8

STOP = set("""a about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just let me more most my myself no nor not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up us very was we were what when where which while who whom why will with would you your yours yourself yourselves via get got new one two use using used make made like really much many even still way want need see say said says dont isnt arent https http www com amp""".split())

POS = set("love great amazing awesome excellent best good fantastic brilliant helpful win wins success happy excited powerful beautiful incredible easy simple improve growth proud thrilled recommend enjoy perfect".split())
NEG = set("hate terrible awful worst bad fail fails failure broken disaster angry sad problem problems crisis scam wrong poor annoying frustrating risk layoffs decline loss lose losing warning concern concerns fear dead death".split())

TYPE_RULES = [
    ("recipe", r"\b(recipe|ingredients?|tablespoons?|teaspoons?|bake|simmer|preheat|cook(ing)? time)\b"),
    ("tutorial", r"\b(how to|tutorial|step[- ]by[- ]step|guide|learn|beginner|walkthrough|cheat ?sheet|explained)\b"),
    ("news", r"\b(breaking|announces?|announced|launch(es|ed)?|reports?|reuters|according to|acquires?|acquisition|funding round|released)\b"),
    ("product", r"\b(buy now|pricing|add to cart|unboxing|available now|pre-?order|subscription|tiers?)\b"),
    ("opinion", r"\b(i think|i believe|unpopular opinion|hot take|in my opinion|imo|my take|here'?s why|lessons?|mistakes?|stop doing)\b"),
    ("meme", r"\b(meme|lol|lmao|pov|when you|me when|nobody:)\b"),
    ("research", r"\b(study|research|paper|arxiv|findings|journal|abstract|dataset|experiment)\b"),
    ("video", r"\b(watch|video|episode|vlog|stream)\b"),
]

LANG_HINTS = {
    "es": set("el la los las de que y en un una es por con para no se su al lo como mas pero sus le ya este si porque esta entre cuando muy sin sobre tambien hasta hay donde quien desde todo nos".split()),
    "fr": set("le la les des un une est et en que qui dans pour pas sur au avec ce il elle nous vous ils sont mais ou comme plus cette par aussi fait etre tout leur bien sans tres".split()),
    "de": set("der die das und ist nicht ein eine zu den mit von sich auf fur auch es dem wie aber nach bei oder noch nur wird aus wenn ich sie wir".split()),
    "pt": set("o a os as de que e do da em um uma para com nao por mais mas como foi ele ela se seu sua ao muito tambem pelo ja voce".split()),
    "it": set("il lo la i gli le di che e in un una per con non sono del della piu ma come anche questo questa suo sua tra fra gia molto".split()),
}

KNOWN_ORGS = set("""Google Apple Microsoft Amazon Meta Facebook Instagram YouTube LinkedIn Twitter OpenAI Anthropic Tesla Netflix Spotify Stripe Shopify Salesforce HubSpot Slack Notion Figma Adobe Nvidia Intel AMD IBM Oracle SAP Uber Airbnb Zoom Atlassian Datadog Snowflake Databricks Cloudflare Vercel GitHub GitLab Reddit TikTok Pinterest Snapchat Samsung Sony Nike Adidas Starbucks Walmart Target Costco Disney Bloomberg Reuters Forbes TechCrunch Wired BBC CNN""".split())
KNOWN_PLACES = set("""London Paris Tokyo Berlin Madrid Rome Mumbai Delhi Bangalore Bengaluru Sydney Melbourne Toronto Vancouver Dubai Singapore Seoul Beijing Shanghai Mexico Brazil India China Japan France Germany Spain Italy Canada Australia Texas California Florida Seattle Austin Boston Chicago Denver Miami Atlanta Dublin Amsterdam Lisbon Stockholm Zurich Geneva Europe Asia Africa America Manhattan Brooklyn Hollywood""".split())


def log_safe(msg):
    try:
        log(msg)
    except Exception:
        pass


def detect_platform(url):
    if not url:
        return "note"
    p = urlparse(url if re.match(r"^https?://", url, re.I) else "https://" + url)
    host = (p.netloc or "").lower().replace("www.", "")
    if "youtube.com" in host or "youtu.be" in host:
        return "youtube"
    if "instagram.com" in host:
        return "instagram"
    if "linkedin.com" in host or "lnkd.in" in host:
        return "linkedin"
    if host in ("x.com", "twitter.com", "mobile.twitter.com", "t.co"):
        return "x"
    if "tiktok.com" in host:
        return "tiktok"
    if "reddit.com" in host or "redd.it" in host:
        return "reddit"
    if "github.com" in host:
        return "github"
    return "web"


def http_get(url):
    h = {"User-Agent": UA, "Accept-Language": "en-US,en;q=0.9"}
    return requests.get(url, headers=h, timeout=TIMEOUT, allow_redirects=True)


def meta_tags(doc):
    out = {}
    for m in re.finditer(r"<meta\s+([^>]*?)/?>", doc, re.I | re.S):
        attrs = {}
        for k, q, v in re.findall(r"([\w:-]+)\s*=\s*(\"|')(.*?)\2", m.group(1), re.S):
            attrs[k.lower()] = v
        key = attrs.get("property") or attrs.get("name") or attrs.get("itemprop")
        val = attrs.get("content")
        if key and val is not None:
            k2 = key.lower()
            if k2 not in out:
                out[k2] = htmllib.unescape(val).strip()
    return out


def page_title(doc):
    m = re.search(r"<title[^>]*>(.*?)</title>", doc, re.I | re.S)
    return htmllib.unescape(re.sub(r"\s+", " ", m.group(1))).strip() if m else ""


def json_ld(doc):
    items = []
    for m in re.finditer(r"<script[^>]+type=[\"']application/ld\+json[\"'][^>]*>(.*?)</script>", doc, re.I | re.S):
        try:
            data = json.loads(m.group(1).strip())
        except Exception:
            continue
        if isinstance(data, list):
            items.extend(data)
        elif isinstance(data, dict):
            if isinstance(data.get("@graph"), list):
                items.extend(data["@graph"])
            else:
                items.append(data)
    return items


def body_text(doc, limit=4000):
    doc = re.sub(r"<(script|style|noscript|svg|head|nav|footer|header|form)[^>]*>.*?</\1>", " ", doc, flags=re.I | re.S)
    paras = re.findall(r"<(?:p|li|h1|h2|h3|blockquote)[^>]*>(.*?)</(?:p|li|h1|h2|h3|blockquote)>", doc, re.I | re.S)
    texts = []
    for p in paras:
        t = htmllib.unescape(re.sub(r"<[^>]+>", " ", p))
        t = re.sub(r"\s+", " ", t).strip()
        if len(t) > 40:
            texts.append(t)
    return " ".join(texts)[:limit]


def oembed(platform, url):
    q = quote(url, safe="")
    endpoints = {
        "youtube": "https://www.youtube.com/oembed?format=json&url=" + q,
        "x": "https://publish.twitter.com/oembed?omit_script=1&url=" + q,
        "tiktok": "https://www.tiktok.com/oembed?url=" + q,
        "reddit": "https://www.reddit.com/oembed?url=" + q,
    }
    ep = endpoints.get(platform)
    if not ep:
        return None
    try:
        r = http_get(ep)
        if r.status_code == 200:
            return r.json()
    except Exception as e:
        log_safe("oembed failed: %s" % e)
    return None


def youtube_id(url):
    p = urlparse(url)
    if "youtu.be" in p.netloc:
        return p.path.strip("/").split("/")[0]
    m = re.search(r"/(?:shorts|embed|live)/([\w-]{6,})", p.path)
    if m:
        return m.group(1)
    m = re.search(r"[?&]v=([\w-]{6,})", url)
    return m.group(1) if m else None


def strip_html(s):
    return re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def detect_language(text):
    if not text:
        return "en"
    if re.search(r"[\u3040-\u30ff]", text):
        return "ja"
    if re.search(r"[\uac00-\ud7af]", text):
        return "ko"
    if re.search(r"[\u4e00-\u9fff]", text):
        return "zh"
    if re.search(r"[\u0900-\u097f]", text):
        return "hi"
    if re.search(r"[\u0600-\u06ff]", text):
        return "ar"
    if re.search(r"[\u0400-\u04ff]", text):
        return "ru"
    words = re.findall(r"[a-zA-Z\u00c0-\u017f']+", text.lower())
    if len(words) < 5:
        return "en"
    en = set("the and of to in is that it for with as was on are this be by at have from or an not but they you".split())
    en_score = len([w for w in words if w in en])
    best, score = "en", 0
    for lang, vocab in LANG_HINTS.items():
        s = len([w for w in words if w in vocab])
        if s > score:
            best, score = lang, s
    return best if score > en_score else "en"


def tokens(text):
    return [w for w in re.findall(r"[a-zA-Z][a-zA-Z0-9+#.-]{2,}", (text or "").lower()) if w not in STOP]


def extract_hashtags(text):
    seen, out = set(), []
    for h in re.findall(r"(?<![\w&])#([A-Za-z]\w{1,40})", text or ""):
        k = h.lower()
        if k not in seen:
            seen.add(k)
            out.append(h)
    return out[:15]


def extract_topics(text, hashtags, k=6):
    toks = tokens(text)
    uni = Counter(toks)
    bi = Counter()
    for a, b in zip(toks, toks[1:]):
        key = a + " " + b
        bi[key] = bi[key] + 1
    scored = {}
    for w, c in uni.items():
        if len(w) > 3:
            scored[w] = c
    for ph, c in bi.items():
        if c >= 2:
            scored[ph] = c * 2.5
    for h in hashtags:
        scored[h.lower()] = scored.get(h.lower(), 0) + 3
    ranked = sorted(scored.items(), key=lambda kv: (-kv[1], kv[0]))
    topics = []
    for t, _ in ranked:
        if any((t in e) or (e in t) for e in topics):
            continue
        topics.append(t)
        if len(topics) >= k:
            break
    return topics


def extract_entities(text, author, handles):
    ents = []
    seen = set()

    def add(e):
        e = e.strip(" .,:;-")
        if len(e) < 2:
            return
        k = e.lower()
        if k in seen or k in STOP:
            return
        seen.add(k)
        ents.append(e)

    t = text or ""
    for m in re.finditer(r"(?<=[a-z,;:] )([A-Z][a-zA-Z0-9&'-]+(?: [A-Z][a-zA-Z0-9&'-]+){0,3})\b", t):
        add(m.group(1))
    for w in sorted(KNOWN_ORGS | KNOWN_PLACES):
        if re.search(r"\b" + re.escape(w) + r"\b", t):
            add(w)
    for h in handles:
        add("@" + h)
    if author:
        add(author)
    typed = []
    for e in ents[:14]:
        base = e.lstrip("@")
        if e.startswith("@"):
            kind = "person"
        elif base in KNOWN_PLACES:
            kind = "place"
        elif base in KNOWN_ORGS or re.search(r"\b(Inc|Corp|LLC|Ltd|Labs|Technologies|Systems|Studio|Group)\b", e):
            kind = "company"
        elif len(e.split()) == 2 and all(p[0].isupper() for p in e.split()):
            kind = "person"
        else:
            kind = "product"
        typed.append(kind + ":" + e)
    return typed


def classify_type(text, platform):
    low = (text or "").lower()
    for name, rx in TYPE_RULES:
        if re.search(rx, low):
            return name
    if platform == "youtube":
        return "video"
    if platform in ("instagram", "tiktok"):
        return "social post"
    if platform in ("linkedin", "x"):
        return "opinion"
    return "article"


def sentiment_of(text):
    toks = re.findall(r"[a-z']+", (text or "").lower())
    p = len([t for t in toks if t in POS])
    n = len([t for t in toks if t in NEG])
    if p - n >= 2 or (p > n and len(toks) < 60):
        return "positive"
    if n - p >= 2 or (n > p and len(toks) < 60):
        return "negative"
    if p and n:
        return "mixed"
    return "neutral"


def summarize(text, title, n=3):
    text = re.sub(r"\s+", " ", text or "").strip()
    if not text:
        return title or ""
    sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if len(s.strip()) > 25]
    if not sents:
        return text[:280]
    if len(sents) <= 2:
        return " ".join(sents)[:480]
    freq = Counter(tokens(text))
    scored = []
    for i, s in enumerate(sents[:25]):
        ts = tokens(s)
        if not ts:
            continue
        sc = sum(freq[t] for t in ts) / (len(ts) ** 0.6)
        if i == 0:
            sc = sc * 1.25
        scored.append((sc, i, s))
    top = sorted(scored, reverse=True)[:n]
    top.sort(key=lambda x: x[1])
    return " ".join(s for _, _, s in top)[:560]


def suggest_tags(topics, hashtags, content_type, entities):
    tags = []
    for h in hashtags[:4]:
        tags.append(h.lower())
    for t in topics[:4]:
        tags.append(t.replace(" ", "-"))
    if content_type and content_type not in ("article", "social post"):
        tags.append(content_type)
    for e in entities[:4]:
        kind, _, name = e.partition(":")
        if kind in ("company", "product") and len(name) > 2:
            tags.append(name.lower().replace(" ", "-"))
    out, seen = [], set()
    for t in tags:
        t = re.sub(r"[^a-z0-9+#-]", "", t.lower())
        if t and t not in seen and t not in STOP:
            seen.add(t)
            out.append(t)
    return out[:8]


def parse_date(s):
    if not s:
        return None
    try:
        from dateutil import parser as dp
        return dp.parse(s).isoformat()
    except Exception:
        return None


def main(params, user_data, sdk_client):
    url = (params.get("url") or "").strip()
    user_text = (params.get("text") or "").strip()
    kind = params.get("kind") or ("link" if url else "note")
    extracted = (params.get("extracted_text") or "").strip()
    image_desc = (params.get("image_description") or "").strip()

    platform = detect_platform(url) if url else ("image" if kind == "image" else "note")
    result = {
        "platform": platform,
        "author": "",
        "posted_at": None,
        "title": "",
        "thumbnail_url": "",
        "embed_html": "",
        "preview_status": "none",
    }
    body = ""
    notes = []

    if url:
        if not re.match(r"^https?://", url, re.I):
            url = "https://" + url
        status = "none"
        oe = oembed(platform, url)
        if oe:
            status = "oembed"
            result["title"] = oe.get("title") or ""
            result["author"] = oe.get("author_name") or ""
            result["thumbnail_url"] = oe.get("thumbnail_url") or ""
            if platform == "x" and oe.get("html"):
                result["embed_html"] = oe["html"]
                tweet_text = strip_html(oe["html"])
                tweet_text = re.sub(r"\s*\u2014.*$", "", tweet_text)
                body = tweet_text
                if not result["title"]:
                    result["title"] = tweet_text[:90] + ("..." if len(tweet_text) > 90 else "")
                dm = re.search(r"([A-Z][a-z]+ \d{1,2}, \d{4})\s*</a>", oe["html"])
                if dm:
                    result["posted_at"] = parse_date(dm.group(1))
        if platform == "youtube":
            vid = youtube_id(url)
            if vid:
                if not result["thumbnail_url"]:
                    result["thumbnail_url"] = "https://i.ytimg.com/vi/%s/hqdefault.jpg" % vid
                result["embed_html"] = "yt:%s" % vid
        try:
            r = http_get(url)
            ctype = r.headers.get("content-type", "")
            if r.status_code < 400 and "html" in ctype:
                doc = r.text[:600000]
                mt = meta_tags(doc)
                ld = json_ld(doc)
                og_title = mt.get("og:title") or mt.get("twitter:title") or page_title(doc)
                og_desc = mt.get("og:description") or mt.get("twitter:description") or mt.get("description") or ""
                og_img = mt.get("og:image") or mt.get("twitter:image") or ""
                og_author = mt.get("author") or mt.get("article:author") or mt.get("og:site_name") or ""
                pub = mt.get("article:published_time") or mt.get("og:updated_time") or mt.get("date") or mt.get("pubdate") or ""
                for node in ld:
                    if not isinstance(node, dict):
                        continue
                    pub = pub or node.get("datePublished") or node.get("uploadDate") or ""
                    a = node.get("author")
                    if isinstance(a, list) and a:
                        a = a[0]
                    if isinstance(a, dict):
                        og_author = a.get("name") or og_author
                    elif isinstance(a, str) and a:
                        og_author = a
                    og_desc = og_desc or node.get("description") or ""
                    og_title = og_title or node.get("headline") or node.get("name") or ""
                if not result["title"]:
                    result["title"] = og_title
                if not result["thumbnail_url"]:
                    result["thumbnail_url"] = og_img
                if not result["author"]:
                    result["author"] = og_author
                if not result["posted_at"]:
                    result["posted_at"] = parse_date(pub)
                if status == "none" and (og_title or og_desc or og_img):
                    status = "opengraph"
                if platform in ("web", "github", "reddit") or len(body) < 80:
                    body = (body + " " + og_desc + " " + body_text(doc)).strip()
                else:
                    body = (body + " " + og_desc).strip()
                if "authwall" in str(r.url) or "login" in str(r.url):
                    notes.append("login-required")
            elif r.status_code in (401, 403, 429, 999):
                notes.append("login-required")
        except Exception as e:
            log_safe("page fetch failed: %s" % e)
            notes.append("fetch-failed")
        if status == "none":
            status = "limited"
        result["preview_status"] = status

        if not result["author"]:
            p = urlparse(url)
            seg = [s for s in p.path.split("/") if s]
            if platform == "x" and seg:
                result["author"] = "@" + seg[0]
            elif platform == "instagram" and seg and seg[0] not in ("p", "reel", "reels", "tv", "stories"):
                result["author"] = "@" + seg[0]
            elif platform == "linkedin" and len(seg) > 1 and seg[0] == "in":
                result["author"] = seg[1].replace("-", " ").title()
            elif platform == "youtube":
                for s in seg:
                    if s.startswith("@"):
                        result["author"] = s
        if platform == "instagram" and result["title"]:
            m = re.match(r"^(.*?) on Instagram\s*:\s*[\"\u201c](.*)[\"\u201d]\s*$", result["title"], re.S)
            if m:
                if not result["author"]:
                    result["author"] = m.group(1)
                body = (m.group(2) + " " + body).strip()
                result["title"] = m.group(2)[:90]
        if platform == "linkedin" and result["title"]:
            m = re.match(r"^(.*?)\s+on LinkedIn\s*:\s*(.*)$", result["title"], re.S)
            if m:
                result["author"] = m.group(1).strip()
                body = (m.group(2) + " " + body).strip()
                result["title"] = m.group(2)[:100]

    full = " ".join(x for x in [result["title"], body, user_text, extracted, image_desc] if x)
    full = re.sub(r"\s+", " ", full).strip()

    hashtags = extract_hashtags(full)
    handles = re.findall(r"(?<![\w@])@([A-Za-z0-9_.]{2,30})", full)[:6]
    if not result["title"]:
        base = user_text or extracted or image_desc or ""
        first = re.split(r"(?<=[.!?\n])\s", base.strip())[0] if base else ""
        result["title"] = (first[:90] + ("..." if len(first) > 90 else "")) if first else ("Untitled " + platform)
    topics = extract_topics(full, hashtags)
    entities = extract_entities(full, result["author"], handles[:4])
    content_type = classify_type(full, platform)
    sentiment = sentiment_of(full)
    language = detect_language(full)
    summary_src = (user_text + " " + body).strip() if user_text else (body or extracted or image_desc)
    summary = summarize(summary_src, result["title"]) or result["title"]
    tags = suggest_tags(topics, hashtags, content_type, entities)

    result.update({
        "summary": summary,
        "topics": topics,
        "entities": entities,
        "hashtags": hashtags,
        "content_type": content_type,
        "sentiment": sentiment,
        "language": language,
        "suggested_tags": tags,
        "notes": notes,
        "page_text": body[:3000],
    })
    return result
