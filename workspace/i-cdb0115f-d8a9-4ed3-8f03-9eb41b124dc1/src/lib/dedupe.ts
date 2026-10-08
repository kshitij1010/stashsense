import type { StashItem } from "./types";

/** Query parameters that never change which page a URL points at. */
const TRACKING = /^(utm_[a-z]+|fbclid|gclid|igshid|igsh|si|feature|ref|ref_src|ref_url|s|t|mc_[a-z]+|spm|share_id|trk|trkEmail|lipi|midToken|midSig|rcm|utm|_hsenc|_hsmi)$/i;

const parse = (raw: string): URL | null => {
  try {
    return new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`);
  } catch {
    return null;
  }
};

/**
 * A stable key for "the same thing on the web". Platform post URLs collapse to
 * `platform:post-id` so every share variant of one post compares equal; other
 * URLs are lower-cased, stripped of tracking parameters, fragments, `www.`
 * and trailing slashes.
 */
export const canonicalKey = (raw?: string | null): string | null => {
  if (!raw) return null;
  const u = parse(raw);
  if (!u) return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|mobile)\./, "");
  const seg = u.pathname.split("/").filter(Boolean);

  if (host === "youtu.be" && seg[0]) return `youtube:${seg[0]}`;
  if (host.endsWith("youtube.com")) {
    if (seg[0] === "shorts" && seg[1]) return `youtube:${seg[1]}`;
    if ((seg[0] === "embed" || seg[0] === "live") && seg[1]) return `youtube:${seg[1]}`;
    const v = u.searchParams.get("v");
    if (v) return `youtube:${v}`;
  }
  if (host.endsWith("instagram.com") || host === "instagr.am") {
    const i = seg.findIndex((s) => ["p", "reel", "reels", "tv"].includes(s));
    if (i >= 0 && seg[i + 1]) return `instagram:${seg[i + 1]}`;
  }
  if (host === "x.com" || host === "twitter.com" || host === "fxtwitter.com" || host === "vxtwitter.com") {
    const i = seg.indexOf("status");
    if (i >= 0 && seg[i + 1]) return `x:${seg[i + 1].replace(/\D/g, "")}`;
  }
  if (host.endsWith("linkedin.com")) {
    const urn = u.pathname.match(/(?:activity|share|ugcPost)[-:](\d{10,})/);
    if (urn) return `linkedin:${urn[1]}`;
  }
  if (host.endsWith("tiktok.com")) {
    const i = seg.indexOf("video");
    if (i >= 0 && seg[i + 1]) return `tiktok:${seg[i + 1]}`;
  }

  const keep: string[] = [];
  const params = [...u.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b));
  for (const [k, v] of params) if (!TRACKING.test(k)) keep.push(`${k}=${v}`);
  const path = u.pathname.replace(/\/+$/, "");
  return `${host}${path}${keep.length ? `?${keep.join("&")}` : ""}`.toLowerCase();
};

export interface DuplicateIndex {
  byKey: Map<string, StashItem>;
  find: (url?: string | null) => StashItem | undefined;
}

export const buildDuplicateIndex = (items: StashItem[]): DuplicateIndex => {
  const byKey = new Map<string, StashItem>();
  for (const it of items) {
    const k = canonicalKey(it.url);
    if (k && !byKey.has(k)) byKey.set(k, it);
  }
  return {
    byKey,
    find: (url) => {
      const k = canonicalKey(url);
      return k ? byKey.get(k) : undefined;
    },
  };
};

/** Splits a list of URLs into fresh ones, ones already saved, and repeats inside the batch. */
export const partitionUrls = (
  urls: string[],
  index: DuplicateIndex
): { fresh: string[]; existing: Array<{ url: string; item: StashItem }>; repeated: string[] } => {
  const fresh: string[] = [];
  const existing: Array<{ url: string; item: StashItem }> = [];
  const repeated: string[] = [];
  const seen = new Set<string>();
  for (const url of urls) {
    const k = canonicalKey(url);
    if (!k) {
      fresh.push(url);
      continue;
    }
    if (seen.has(k)) {
      repeated.push(url);
      continue;
    }
    seen.add(k);
    const hit = index.byKey.get(k);
    if (hit) existing.push({ url, item: hit });
    else fresh.push(url);
  }
  return { fresh, existing, repeated };
};
