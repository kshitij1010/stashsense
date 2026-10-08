import re
import json
from urllib.parse import quote
from datetime import datetime, timedelta
from collections import Counter

import requests

# TaruviBase sandbox rules honoured here: no names starting with "_", no augmented
# assignment to items/slices, `main(params, user_data, sdk_client)` entry point.

UA = "Mozilla/5.0 (compatible; StashSenseBot/3.0) AppleWebKit/537.36 Chrome/120 Safari/537.36"
TIMEOUT = 10
GRAPH = "https://graph.facebook.com/v25.0"
IG_GRAPH = "https://graph.instagram.com/v25.0"
CRED_TABLE = "stash_meta_credentials"
ITEM_TABLE = "stash_items"
SECRET_KEY = "META_CREDENTIALS_ADMIN"
SECRET_FIELDS = ("app_id", "client_token", "access_token", "ig_user_id", "login_type")

STOP = set("a an and are as at be but by for from has have he her his i in is it its me my of on or our she so than that the their them they this to us was we were what when which who will with you your just not no yes do does did can could would should about into over also more most very".split())


# ----------------------------------------------------------------------
# helpers
# ----------------------------------------------------------------------

def unescape(s):
    s = s or ""
    s = s.replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
    s = s.replace("&quot;", '"').replace("&#39;", "'").replace("&#x27;", "'").replace("&apos;", "'")
    s = s.replace("&nbsp;", " ").replace("&#064;", "@").replace("&#x40;", "@")
    s = re.sub(r"&#(\d+);", lambda m: chr(int(m.group(1))) if int(m.group(1)) < 1114112 else "", s)
    return s


def strip_html(s):
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def user_id_of(user_data):
    if isinstance(user_data, dict):
        v = user_data.get("id")
        if v is not None:
            return str(v)
    return ""


def first_row(res):
    rows = []
    if isinstance(res, dict):
        rows = res.get("data") or []
    elif isinstance(res, list):
        rows = res
    if isinstance(rows, dict):
        rows = [rows]
    return rows[0] if rows else None


def own_credentials(sdk_client, uid):
    """The caller's credentials row, or None. Never raises."""
    if not uid:
        return None
    try:
        res = sdk_client.database.from_(CRED_TABLE).filter("owner_user_id", "eq", uid).page_size(1).execute()
        return first_row(res)
    except Exception:
        return None


def secret_credentials(sdk_client):
    """Admin-managed TaruviBase secret. When present it wins over the user's row."""
    try:
        sec = sdk_client.secrets.get(SECRET_KEY)
    except Exception:
        return None
    val = None
    if isinstance(sec, dict):
        val = sec.get("value")
        if val is None and isinstance(sec.get("data"), dict):
            val = sec["data"].get("value")
    if isinstance(val, str):
        try:
            val = json.loads(val)
        except Exception:
            val = None
    if not isinstance(val, dict):
        return None
    clean = {}
    for key in SECRET_FIELDS:
        v = val.get(key)
        if isinstance(v, str) and v.strip():
            clean[key] = v.strip()
    return clean or None


def resolve_credentials(sdk_client, uid):
    """Merge secret over row, field by field, and report where each came from."""
    row = own_credentials(sdk_client, uid) or {}
    sec = secret_credentials(sdk_client) or {}

    def pick(secret_key, row_key):
        sv = sec.get(secret_key)
        if sv:
            return sv, "secret"
        rv = row.get(row_key)
        if rv:
            return rv, "user"
        return "", ""

    app_id, app_src = pick("app_id", "app_id")
    client_token, client_src = pick("client_token", "client_token")
    ig_token, ig_src = pick("access_token", "ig_access_token")
    ig_user, ig_user_src = pick("ig_user_id", "ig_user_id")
    login_type = sec.get("login_type") or row.get("ig_login_type") or "instagram"
    return {
        "app_id": app_id,
        "client_token": client_token,
        "ig_access_token": ig_token,
        "ig_user_id": ig_user,
        "login_type": login_type,
        "row_id": row.get("id"),
        "sources": {"app": app_src or client_src, "instagram": ig_src},
    }


def app_token_of(c):
    if c.get("app_id") and c.get("client_token"):
        return c["app_id"] + "|" + c["client_token"]
    return ""


def http_get(url, params=None):
    return requests.get(url, params=params, headers={"User-Agent": UA, "Accept-Language": "en-US,en;q=0.9"}, timeout=TIMEOUT, allow_redirects=True)


# ----------------------------------------------------------------------
# caption analysis: hashtags, mentions, topics
# ----------------------------------------------------------------------

def caption_hashtags(text):
    seen = set()
    out = []
    for h in re.findall(r"(?<![\w&])#([A-Za-z0-9_]{2,40})", text or ""):
        k = h.lower()
        if k not in seen and not k.isdigit():
            seen.add(k)
            out.append(h)
    return out[:20]


def caption_mentions(text):
    seen = set()
    out = []
    for h in re.findall(r"(?<![\w@])@([A-Za-z0-9_.]{2,30})", text or ""):
        h = h.rstrip(".")
        k = h.lower()
        if k and k not in seen:
            seen.add(k)
            out.append("@" + h)
    return out[:12]


def caption_topics(text, hashtags, k=6):
    clean = re.sub(r"https?://\S+", " ", text or "")
    clean = re.sub(r"[@#]\w+", " ", clean).lower()
    words = re.findall(r"[a-z][a-z0-9+'-]{2,}", clean)
    freq = Counter([w for w in words if w not in STOP])
    scored = {}
    for tag in hashtags:
        scored[tag.lower()] = scored.get(tag.lower(), 0) + 4
    # adjacent content-word pairs make better topics than lone words
    for i in range(len(words) - 1):
        a = words[i]
        b = words[i + 1]
        if a in STOP or b in STOP:
            continue
        key = a + " " + b
        scored[key] = scored.get(key, 0) + 1.5
    for w, n in freq.items():
        scored[w] = scored.get(w, 0) + n * 0.6
    ranked = sorted(scored.items(), key=lambda kv: (-kv[1], kv[0]))
    out = []
    for t, sc in ranked:
        if len(t) < 4:
            continue
        if any((t in e) or (e in t) for e in out):
            continue
        out.append(t)
        if len(out) >= k:
            break
    return out


def caption_title(caption, fallback):
    first = re.split(r"(?<=[.!?\n])\s", (caption or "").strip())[0] if caption else ""
    first = re.sub(r"(?:\s*#\w+)+\s*$", "", first).strip()
    if not first:
        return fallback
    return first[:90] + ("..." if len(first) > 90 else "")


# ----------------------------------------------------------------------
# Instagram oEmbed (Meta Graph API) with graceful degradation
# ----------------------------------------------------------------------

def instagram_oembed(url, creds):
    """Try an app-token request first, then the tokenless endpoint (live since June 2026)."""
    attempts = []
    tok = app_token_of(creds)
    if tok:
        attempts.append(("app-token", {"url": url, "access_token": tok, "omitscript": "true"}))
    attempts.append(("tokenless", {"url": url, "omitscript": "true"}))
    last_error = ""
    for mode, params in attempts:
        try:
            r = http_get(GRAPH + "/instagram_oembed", params)
        except Exception as e:
            last_error = "network: " + str(e)[:120]
            continue
        if r.status_code == 200:
            try:
                data = r.json()
            except Exception:
                last_error = "bad-json"
                continue
            if data.get("html"):
                return data, mode, ""
        else:
            try:
                msg = r.json().get("error", {}).get("message", "")
            except Exception:
                msg = ""
            last_error = "http " + str(r.status_code) + (": " + msg[:140] if msg else "")
    return None, "", last_error


def parse_ig_embed(html):
    """oEmbed no longer returns author_name/thumbnail_url, so mine the embed HTML."""
    out = {"author": "", "handle": "", "caption": ""}
    h = html or ""
    m = re.search(r"instagram\.com/([A-Za-z0-9_.]{2,30})/?\?utm_source=ig_embed", h)
    if not m:
        m = re.search(r"A post shared by ([^<(]+?)\s*\(@([A-Za-z0-9_.]+)\)", h)
        if m:
            out["author"] = unescape(m.group(1)).strip()
            out["handle"] = "@" + m.group(2)
    else:
        out["handle"] = "@" + m.group(1)
    m2 = re.search(r"A post shared by ([^<]+?)(?:\s*\(@([A-Za-z0-9_.]+)\))?\s*</a>", h)
    if m2:
        out["author"] = out["author"] or unescape(m2.group(1)).strip()
        if m2.group(2):
            out["handle"] = out["handle"] or "@" + m2.group(2)
    # the visible caption sits in the first <p> of the blockquote
    pm = re.search(r"<p[^>]*>(.*?)</p>", h, re.S)
    if pm:
        out["caption"] = strip_html(re.sub(r"<br\s*/?>", "\n", pm.group(1)))
    return out


def og_preview(url):
    """Public Open Graph preview for the thumbnail and caption fallback."""
    try:
        r = http_get(url)
    except Exception:
        return {}
    if r.status_code >= 400 or "html" not in r.headers.get("content-type", ""):
        return {}
    doc = r.text[:400000]
    pairs = {}
    for m in re.finditer(r"<meta\s+([^>]*?)/?>", doc, re.I | re.S):
        attrs = dict([(a.lower(), v) for a, q, v in re.findall(r"([\w:-]+)\s*=\s*(\"|')(.*?)\2", m.group(1), re.S)])
        key = attrs.get("property") or attrs.get("name")
        if key and attrs.get("content") is not None and key.lower() not in pairs:
            pairs[key.lower()] = unescape(attrs["content"]).strip()
    title = pairs.get("og:title", "")
    if title.strip().lower() in ("instagram", "login", "log in"):
        return {}
    return {
        "title": title,
        "description": pairs.get("og:description", ""),
        "image": pairs.get("og:image", ""),
    }


def do_oembed(params, sdk_client, uid):
    url = (params.get("url") or "").strip()
    if not url:
        return {"ok": False, "error": "url is required"}
    creds = resolve_credentials(sdk_client, uid)
    data, mode, err = instagram_oembed(url, creds)
    og = og_preview(url)
    result = {
        "ok": bool(data or og),
        "mode": mode or ("opengraph" if og else "none"),
        "html": (data or {}).get("html", ""),
        "author": "",
        "handle": "",
        "caption": "",
        "thumbnail_url": og.get("image", ""),
        "title": "",
        "login_required": not (data or og),
        "error": err if not data else "",
        "credentials_source": creds["sources"]["app"] or "none",
    }
    if data:
        emb = parse_ig_embed(data.get("html", ""))
        result["author"] = (data.get("author_name") or emb["author"] or "")
        result["handle"] = emb["handle"]
        result["caption"] = emb["caption"]
        if data.get("thumbnail_url"):
            result["thumbnail_url"] = data["thumbnail_url"]
    if og and not result["caption"]:
        desc = og.get("description", "")
        m = re.search(r"on [A-Z][a-z]+ \d{1,2}, \d{4}[^:]*:\s*[\"\u201c](.*)[\"\u201d]\.?\s*$", desc, re.S)
        result["caption"] = (m.group(1) if m else desc).strip()
        t = og.get("title", "")
        tm = re.match(r"^(.*?) on Instagram", t)
        if tm and not result["author"]:
            result["author"] = tm.group(1).strip()
    cap = result["caption"]
    tags = caption_hashtags(cap)
    result["hashtags"] = tags
    result["mentions"] = caption_mentions(cap)
    result["topics"] = caption_topics(cap, tags)
    result["title"] = caption_title(cap, og.get("title", ""))
    return result


# ----------------------------------------------------------------------
# Import my reels (Instagram API with Instagram Login)
# ----------------------------------------------------------------------

def ig_host(creds):
    return GRAPH if creds.get("login_type") == "facebook" else IG_GRAPH


def parse_ts(s):
    if not s:
        return None
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})", str(s))
    if not m:
        return None
    return m.group(1) + "-" + m.group(2) + "-" + m.group(3) + "T" + m.group(4) + ":" + m.group(5) + ":" + m.group(6) + "Z"


def existing_urls(sdk_client, uid):
    seen = set()
    try:
        page = 1
        while page <= 10:
            res = sdk_client.database.from_(ITEM_TABLE).filter("owner_user_id", "eq", uid).filter("platform", "eq", "instagram").page(page).page_size(200).execute()
            rows = (res or {}).get("data") or []
            for r in rows:
                u = (r.get("url") or "").lower().rstrip("/")
                if u:
                    seen.add(u)
            if len(rows) < 200:
                break
            page = page + 1
    except Exception:
        pass
    return seen


def do_import_reels(params, sdk_client, uid):
    creds = resolve_credentials(sdk_client, uid)
    token = creds.get("ig_access_token")
    if not token:
        return {"ok": False, "error": "no-instagram-token", "message": "Add an Instagram access token in Settings to import your own reels."}
    limit = int(params.get("limit") or 25)
    if limit > 100:
        limit = 100
    only_reels = params.get("only_reels", True)
    host = ig_host(creds)
    fields = "id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp,username"
    try:
        r = http_get(host + "/me/media", {"fields": fields, "limit": limit, "access_token": token})
    except Exception as e:
        return {"ok": False, "error": "network", "message": "Could not reach Instagram: " + str(e)[:140]}
    if r.status_code != 200:
        msg = ""
        code = r.status_code
        try:
            msg = r.json().get("error", {}).get("message", "")
        except Exception:
            msg = ""
        hint = "Your Instagram token was rejected or has expired. Generate a fresh long-lived token and save it in Settings." if code in (400, 401, 403) else "Instagram returned an error."
        return {"ok": False, "error": "instagram-" + str(code), "message": hint, "detail": msg[:200]}
    body = r.json()
    media = body.get("data") or []
    seen = existing_urls(sdk_client, uid)
    now = datetime.utcnow().isoformat() + "Z"
    created = []
    skipped = 0
    for m in media:
        is_reel = (m.get("media_product_type") or "").upper() in ("REELS", "REEL") or m.get("media_type") == "VIDEO"
        if only_reels and not is_reel:
            skipped = skipped + 1
            continue
        link = (m.get("permalink") or "").strip()
        if not link or link.lower().rstrip("/") in seen:
            skipped = skipped + 1
            continue
        cap = m.get("caption") or ""
        tags = caption_hashtags(cap)
        mentions = caption_mentions(cap)
        topics = caption_topics(cap, tags)
        handle = ("@" + m["username"]) if m.get("username") else ""
        title = caption_title(cap, "Instagram reel" + ((" by " + handle) if handle else ""))
        record = {
            "owner_user_id": uid,
            "kind": "link",
            "url": link,
            "platform": "instagram",
            "author": handle,
            "posted_at": parse_ts(m.get("timestamp")),
            "title": title,
            "summary": re.sub(r"(?:\s*#\w+)+\s*$", "", cap).strip()[:400] or "Imported from your Instagram account.",
            "content_type": "reel" if is_reel else "social post",
            "sentiment": "neutral",
            "language": "en",
            "thumbnail_url": m.get("thumbnail_url") or m.get("media_url") or "",
            "user_text": cap,
            "notes": "",
            "topics": topics,
            "entities": ["person:" + x for x in mentions],
            "hashtags": tags,
            "tags": [],
            "suggested_tags": ([t.lower() for t in tags[:3]] + ["reels"])[:6],
            "is_favorite": False,
            "is_archived": False,
            "enrich_status": "complete",
            "created_at": now,
            "updated_at": now,
        }
        try:
            sdk_client.database.create(ITEM_TABLE, record)
            created.append({"url": link, "title": title})
            seen.add(link.lower().rstrip("/"))
        except Exception as e:
            skipped = skipped + 1
    return {"ok": True, "imported": len(created), "skipped": skipped, "scanned": len(media), "items": created[:50]}


# ----------------------------------------------------------------------
# Weekly digest
# ----------------------------------------------------------------------

def do_digest(params, sdk_client, uid):
    days = int(params.get("days") or 7)
    since = (datetime.utcnow() - timedelta(days=days)).isoformat() + "Z"
    try:
        res = sdk_client.database.from_(ITEM_TABLE).filter("owner_user_id", "eq", uid).filter("created_at", "gte", since).sort("created_at", "desc").page_size(200).execute()
    except Exception as e:
        return {"ok": False, "error": str(e)[:200]}
    rows = (res or {}).get("data") or []
    live = [r for r in rows if not r.get("is_archived")]
    platforms = Counter([r.get("platform") or "web" for r in live])
    types = Counter([r.get("content_type") or "article" for r in live])
    topic_counter = Counter()
    tag_counter = Counter()
    for r in live:
        for t in (r.get("topics") or []):
            topic_counter.update({t: 1})
        for t in (r.get("tags") or []):
            tag_counter.update({t: 1})
        if not (r.get("tags") or []):
            for t in (r.get("suggested_tags") or []):
                tag_counter.update({t: 1})
    top_topics = [t for t, n in topic_counter.most_common(8)]
    highlights = []
    for r in live[:5]:
        highlights.append({
            "id": r.get("id"),
            "title": r.get("title") or "Untitled",
            "platform": r.get("platform"),
            "summary": (r.get("summary") or "")[:160],
        })
    resurface = []
    try:
        old = sdk_client.database.from_(ITEM_TABLE).filter("owner_user_id", "eq", uid).filter("created_at", "lt", since).filter("is_archived", "eq", False).sort("created_at", "asc").page_size(60).execute()
        pool = [r for r in ((old or {}).get("data") or []) if not (r.get("notes") or "").strip()]
        for r in pool[:3]:
            resurface.append({"id": r.get("id"), "title": r.get("title") or "Untitled", "platform": r.get("platform")})
    except Exception:
        resurface = []
    headline = "You saved " + str(len(live)) + " item" + ("" if len(live) == 1 else "s") + " in the last " + str(days) + " days."
    if top_topics:
        headline = headline + " Recurring themes: " + ", ".join(top_topics[:3]) + "."
    return {
        "ok": True,
        "days": days,
        "count": len(live),
        "favorites": len([r for r in live if r.get("is_favorite")]),
        "headline": headline,
        "platforms": dict(platforms),
        "types": dict(types),
        "top_topics": top_topics,
        "top_tags": [t for t, n in tag_counter.most_common(8)],
        "highlights": highlights,
        "resurface": resurface,
        "generated_at": datetime.utcnow().isoformat() + "Z",
    }


# ----------------------------------------------------------------------
# credentials management (never returns token values)
# ----------------------------------------------------------------------

def credential_status(sdk_client, uid):
    c = resolve_credentials(sdk_client, uid)
    return {
        "ok": True,
        "has_app": bool(c["app_id"] and c["client_token"]),
        "has_instagram": bool(c["ig_access_token"]),
        "app_id_hint": ("..." + c["app_id"][-4:]) if c["app_id"] else "",
        "ig_user_id": c["ig_user_id"],
        "login_type": c["login_type"],
        "source_app": c["sources"]["app"],
        "source_instagram": c["sources"]["instagram"],
        "secret_active": bool(secret_credentials(sdk_client)),
    }


def save_credentials(params, sdk_client, uid):
    if not uid:
        return {"ok": False, "error": "not-signed-in"}
    now = datetime.utcnow().isoformat() + "Z"
    row = own_credentials(sdk_client, uid)
    patch = {}
    for key in ("app_id", "client_token", "ig_access_token", "ig_user_id", "ig_login_type"):
        v = params.get(key)
        if isinstance(v, str) and v.strip():
            patch[key] = v.strip()
    if not patch:
        return {"ok": False, "error": "nothing-to-save"}
    patch["updated_at"] = now
    if row and row.get("id"):
        sdk_client.database.update(CRED_TABLE, record_id=row["id"], data=patch)
    else:
        patch["owner_user_id"] = uid
        patch["created_at"] = now
        sdk_client.database.create(CRED_TABLE, patch)
    out = credential_status(sdk_client, uid)
    out["saved"] = True
    return out


def clear_credentials(params, sdk_client, uid):
    row = own_credentials(sdk_client, uid)
    if row and row.get("id"):
        sdk_client.database.delete(CRED_TABLE, record_id=row["id"])
    out = credential_status(sdk_client, uid)
    out["cleared"] = True
    return out


def test_connection(params, sdk_client, uid):
    c = resolve_credentials(sdk_client, uid)
    report = {"ok": True, "app": "not-configured", "instagram": "not-configured"}
    tok = app_token_of(c)
    if tok:
        try:
            r = http_get(GRAPH + "/instagram_oembed", {"url": "https://www.instagram.com/p/BsOGulcndj-/", "access_token": tok, "omitscript": "true"})
            report["app"] = "ok" if r.status_code == 200 else "rejected (" + str(r.status_code) + ")"
        except Exception:
            report["app"] = "unreachable"
    if c["ig_access_token"]:
        try:
            r = http_get(ig_host(c) + "/me", {"fields": "id,username", "access_token": c["ig_access_token"]})
            if r.status_code == 200:
                report["instagram"] = "ok"
                report["username"] = r.json().get("username", "")
            else:
                report["instagram"] = "rejected (" + str(r.status_code) + ")"
        except Exception:
            report["instagram"] = "unreachable"
    return report


def main(params, user_data, sdk_client):
    action = (params.get("action") or "status").strip()
    uid = user_id_of(user_data)
    if action == "status":
        return credential_status(sdk_client, uid)
    if action == "save_credentials":
        return save_credentials(params, sdk_client, uid)
    if action == "clear_credentials":
        return clear_credentials(params, sdk_client, uid)
    if action == "test":
        return test_connection(params, sdk_client, uid)
    if action == "oembed":
        return do_oembed(params, sdk_client, uid)
    if action == "import_reels":
        if not uid:
            return {"ok": False, "error": "not-signed-in"}
        return do_import_reels(params, sdk_client, uid)
    if action == "digest":
        if not uid:
            return {"ok": False, "error": "not-signed-in"}
        return do_digest(params, sdk_client, uid)
    return {"ok": False, "error": "unknown-action", "action": action}