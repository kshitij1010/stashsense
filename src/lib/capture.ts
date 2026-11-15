import { analyzeImage, prepareForVision } from "./imageAnalysis";
import { createItem, enrich, geminiAnalyze, geminiImage, geminiTags, structureItem, uploadImage } from "./api";
import { detectPlatformFromUrl } from "./platforms";
import { metaOEmbed, type MetaOEmbed } from "./meta";
import { canonicalKey, type DuplicateIndex } from "./dedupe";
import type { EnrichResult, GeminiTags, StashItem, StructuredRecord } from "./types";

/** `person:Name` style entries from the structured people, companies, products and places lists. */
export const entitiesFromRecord = (r: StructuredRecord): string[] => [
  ...r.people.map((n) => `person:${n}`),
  ...r.companies.map((n) => `company:${n}`),
  ...r.products.map((n) => `product:${n}`),
  ...r.places.map((n) => `place:${n}`),
];

/**
 * The fields of a StashItem that come from a structured record. Used both when saving a
 * new item and when re-reading an old one, so both always agree. Empty values are left
 * out so a thin read never wipes out something the user already corrected by hand.
 */
export const patchFromRecord = (
  r: StructuredRecord,
  status: string,
  options: { keepTitle?: boolean } = {}
): Partial<StashItem> => {
  const patch: Partial<StashItem> = {
    structured: JSON.stringify(r),
    structured_status: status,
    structured_source: r.source,
    structured_at: new Date().toISOString(),
    metrics: r.metrics && Object.keys(r.metrics).length ? JSON.stringify(r.metrics) : null,
  };
  if (!options.keepTitle && r.headline) patch.title = r.headline.slice(0, 480);
  if (r.summary) patch.summary = r.summary;
  if (r.topics.length) patch.topics = r.topics;
  if (r.tags.length) patch.suggested_tags = r.tags.slice(0, 8);
  if (r.hashtags.length) patch.hashtags = r.hashtags;
  const ents = entitiesFromRecord(r);
  if (ents.length) patch.entities = ents.slice(0, 14);
  if (r.mentions.length) patch.mentions = r.mentions.map((m) => (m.startsWith("@") ? m : `@${m}`)).slice(0, 10);
  if (r.links.length) patch.outbound_links = r.links.slice(0, 8);
  if (r.key_points.length) patch.key_points = r.key_points.slice(0, 6);
  if (r.content_type && r.content_type !== "other") patch.content_type = r.content_type;
  if (r.sentiment) patch.sentiment = r.sentiment;
  if (r.language) patch.language = r.language;
  const who = [r.creator, r.creator_handle && !r.creator.includes(r.creator_handle) ? `(${r.creator_handle})` : ""].filter(Boolean).join(" ");
  if (who) patch.author = who;
  if (/^20\d{2}-\d{2}-\d{2}$/.test(r.posted_date)) patch.posted_at = `${r.posted_date}T12:00:00`;
  if (r.thumbnail_url) patch.thumbnail_url = r.thumbnail_url;
  if (r.embed_html) patch.embed_html = r.embed_html;
  if (r.on_screen_text) patch.extracted_text = r.on_screen_text;
  return patch;
};

export type CaptureInput =
  | { id: string; kind: "link"; url: string; text?: string }
  | { id: string; kind: "image"; file: File; text?: string }
  | { id: string; kind: "note"; text: string };

export type CaptureStage =
  | "queued"
  | "uploading"
  | "reading"
  | "enriching"
  | "saving"
  | "done"
  | "duplicate"
  | "error";

export interface CaptureProgress {
  stage: CaptureStage;
  pct: number;
  label: string;
  error?: string;
  item?: StashItem;
  /** set when the stage is "duplicate": the item that was already in the library */
  existing?: StashItem;
}

const URL_RX = /(https?:\/\/[^\s<>"')]+|(?:www\.)[^\s<>"')]+|(?:[a-z0-9-]+\.)+(?:com|org|net|io|co|ai|dev|app|me|tv|ly|so|to|xyz)\/[^\s<>"')]*)/gi;

const trimUrl = (u: string) => u.replace(/[.,;:!?)\]]+$/, "");

/** Split pasted text into any number of link / note inputs. */
export const parsePasted = (raw: string): Array<{ kind: "link" | "note"; value: string; extra?: string }> => {
  const text = raw.trim();
  if (!text) return [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const allLinks = lines.every((l) => /^(https?:\/\/|www\.)\S+$/i.test(l));
  if (allLinks) return lines.map((l) => ({ kind: "link" as const, value: l }));

  const urls = (text.match(URL_RX) ?? []).map(trimUrl);
  if (urls.length === 1) {
    const url = urls[0];
    const rest = text.replace(url, "").trim();
    return [{ kind: "link", value: url, extra: rest || undefined }];
  }
  if (urls.length > 1) {
    const rest = text.replace(URL_RX, " ").replace(/\s+/g, " ").trim();
    return urls.map((u, i) => ({ kind: "link" as const, value: u, extra: i === 0 && rest ? rest : undefined }));
  }
  return [{ kind: "note", value: text }];
};

/**
 * Bulk import: pull every link out of a blob of text (a browser export, a
 * spreadsheet column, a chat log, CSV, Markdown). Order is kept, repeats inside
 * the blob are removed, and trailing punctuation is trimmed.
 */
export const extractLinks = (raw: string): string[] => {
  const found = (raw.match(URL_RX) ?? []).map(trimUrl).filter((u) => u.length > 6);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of found) {
    const k = canonicalKey(u) ?? u.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(/^https?:\/\//i.test(u) ? u : `https://${u}`);
  }
  return out;
};

const normaliseUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);

const PLACE_WORDS = /\b(Zoo|Museum|Park|Beach|Island|Mountain|Mountains|Lake|River|Valley|Bridge|Airport|Station|Stadium|Square|Street|Avenue|Harbor|Harbour|Bay|Canyon|Desert|Forest|Falls|Castle|Palace|Cathedral|Temple|Square|Heights|County|City|Village)\b/;
const COMPANY_WORDS = /\b(Inc|Corp|Corporation|LLC|Ltd|Labs|Technologies|Systems|Studios?|Group|Capital|Ventures|Partners|Foundation|University|Institute|Agency|Company|Bank|Media|Networks|Software|Solutions)\b/;

/** The extractor types any capitalised multi-word name as a person; correct the obvious places and companies. */
export const retypeEntity = (e: string): string => {
  const i = e.indexOf(":");
  if (i <= 0) return e;
  const kind = e.slice(0, i);
  const name = e.slice(i + 1);
  if (kind !== "person") return e;
  if (PLACE_WORDS.test(name)) return `place:${name}`;
  if (COMPANY_WORDS.test(name)) return `company:${name}`;
  return e;
};

export const cleanEntities = (list: string[] | undefined): string[] =>
  [...new Set((list ?? []).filter((e) => {
    const name = e.includes(":") ? e.split(":").slice(1).join(":") : e;
    return name.length > 2 && !/^(Video|Official|Image|Photo|Post|Link|Page|Home|Read|More|Click|Today|Subscribe)$/i.test(name);
  }).map(retypeEntity))].slice(0, 12);

const cleanTopics = (list: string[] | undefined): string[] =>
  [...new Set((list ?? []).map((t) => t.replace(/[.,;:!?]+$/g, "").trim()).filter((t) => t.length > 2))].slice(0, 8);

const uniq = (list: string[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of list) {
    const k = v.toLowerCase();
    if (v && !seen.has(k)) {
      seen.add(k);
      out.push(v);
    }
  }
  return out;
};

/** Opinion-style language outranks product keywords picked up from a subject. */
const refineContentType = (r: EnrichResult, text: string): string => {
  const low = text.toLowerCase();
  if (/\b(unpopular opinion|hot take|i think|i believe|my take|in my opinion)\b/.test(low)) return "opinion";
  return r.content_type || "article";
};

/** One readable line explaining why the sentiment label was chosen. */
export const sentimentDetail = (r: EnrichResult): string => {
  const pm = (r.post_meta ?? {}) as { sentiment_reasons?: Array<{ text: string; score: number }>; sentiment_confidence?: number };
  const conf = typeof pm.sentiment_confidence === "number" ? Math.round(pm.sentiment_confidence * 100) : null;
  const first = pm.sentiment_reasons?.[0]?.text;
  const head = `${r.sentiment || "neutral"}${conf !== null ? ` (${conf}% confidence)` : ""}`;
  return first ? `${head}. Strongest signal: "${first}"` : head;
};

export interface SaveOptions {
  onProgress: (p: CaptureProgress) => void;
  /** Items already saved. When given, a link that matches one is not saved again. */
  known?: DuplicateIndex;
  /** Save even when the link is already in the library. */
  allowDuplicates?: boolean;
}

const EMPTY_ENRICH: EnrichResult = {
  platform: "instagram",
  author: "",
  posted_at: null,
  title: "",
  thumbnail_url: "",
  embed_html: "",
  preview_status: "limited",
  summary: "",
  topics: [],
  entities: [],
  hashtags: [],
  content_type: "social post",
  sentiment: "neutral",
  language: "en",
  suggested_tags: [],
  notes: [],
  page_text: "",
};

/**
 * Merge Instagram's own data (oEmbed embed + caption) into the generic enrich
 * result. Caption hashtags, @mentions and topics are the most reliable signal
 * on Instagram, so they are added in front of the generic ones.
 */
const mergeInstagram = (r: EnrichResult | null, ig: MetaOEmbed | null): EnrichResult | null => {
  if (!ig || !ig.ok) return r;
  const base: EnrichResult = r ?? EMPTY_ENRICH;

  const hashtags = uniq([...(ig.hashtags ?? []), ...(base.hashtags ?? [])]);
  const mentions = (ig.mentions ?? []).map((m) => `person:${m}`);
  const author = base.author || ig.handle || ig.author;
  const display = ig.handle && ig.author && !author.includes(ig.handle) ? `${ig.author} (${ig.handle})` : author;
  const genericTitle = !base.title || /^Instagram (post|reel)/i.test(base.title);
  const genericSummary = !base.summary || /^Instagram (post|reel)/i.test(base.summary);
  return {
    ...base,
    author: display || author,
    title: genericTitle ? ig.title || base.title : base.title,
    summary: genericSummary ? ig.caption?.slice(0, 400) || base.summary : base.summary,
    thumbnail_url: base.thumbnail_url || ig.thumbnail_url,
    embed_html: ig.html || base.embed_html,
    hashtags,
    entities: uniq([...(base.entities ?? []), ...mentions]),
    topics: uniq([...(ig.topics ?? []), ...(base.topics ?? [])]).slice(0, 8),
    suggested_tags: uniq([...hashtags.slice(0, 3).map((h) => h.toLowerCase()), ...(base.suggested_tags ?? [])]).slice(0, 8),
  };
};

/**
 * Overlay Gemini's whole-video understanding on the generic enrich result.
 * Gemini watched and listened to the video, so its tags, topics, entities and
 * summary outrank the rule-based ones; the page fetch still supplies the
 * thumbnail, author, date and embed.
 */
export const mergeGemini = (base: EnrichResult, g: GeminiTags): EnrichResult => ({
  ...base,
  title: base.title && !/^Untitled/.test(base.title) ? base.title : g.title || base.title,
  summary: g.summary || base.summary,
  topics: g.topics?.length ? g.topics : base.topics,
  entities: g.entities?.length ? g.entities : base.entities,
  hashtags: uniq([...(g.hashtags ?? []), ...(base.hashtags ?? [])]).slice(0, 10),
  content_type: g.content_type && g.content_type !== "other" ? g.content_type : base.content_type,
  sentiment: g.sentiment || base.sentiment,
  language: g.language || base.language,
  suggested_tags: g.tags?.length ? g.tags : base.suggested_tags,
  key_points: [],
});

/** Text Gemini can analyse for an item that is not a watchable video. */
export const analysableText = (i: {
  title?: string | null;
  summary?: string | null;
  user_text?: string | null;
  extracted_text?: string | null;
  image_description?: string | null;
  transcript?: string | null;
  notes?: string | null;
  key_points?: string[] | null;
  author?: string | null;
}): string =>
  [
    i.title,
    i.author ? `By ${i.author}` : "",
    i.summary,
    i.user_text,
    i.transcript,
    i.extracted_text,
    i.image_description,
    ...(i.key_points ?? []),
    i.notes,
  ]
    .filter((s): s is string => !!s && s.trim().length > 0)
    .join("\n")
    .slice(0, 14000);

const MIN_ANALYSE = 60;

/** True when an item has enough text for Gemini to say something useful about it. */
export const canAnalyse = (i: Parameters<typeof analysableText>[0]): boolean => analysableText(i).length >= MIN_ANALYSE;

/** Ask Gemini to look at a File. Returns null when it cannot (not configured, rate limit, unreadable). */
export const lookWithGemini = async (
  file: File,
  hint?: string
): Promise<{ g: GeminiTags | null; reason?: string; notConfigured?: boolean }> => {
  try {
    const { base64, mimeType } = await prepareForVision(file);
    const g = await geminiImage({ base64, mimeType, text: hint });
    if (!g.ok) return { g: null, reason: g.message || "Gemini could not read the image", notConfigured: g.status === "not-configured" };
    return { g };
  } catch (e) {
    return { g: null, reason: e instanceof Error ? e.message : "Could not prepare the image" };
  }
};

/** Fetch a stored image back as a File so Gemini can look at it again. */
const fetchImageFile = async (url: string): Promise<File | null> => {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith("image/")) return null;
    return new File([blob], "stored-image", { type: blob.type });
  } catch {
    return null;
  }
};

/**
 * Fields to write back after Gemini re-tags an existing item. YouTube links are
 * watched end to end; screenshots are looked at again; everything else is read
 * from its saved text. Returns null with a reason when there is nothing to send
 * or Gemini declines.
 */
export const retagPatch = async (
  item: StashItem
): Promise<{ patch: Partial<StashItem> | null; reason?: string; notConfigured?: boolean }> => {
  const isVideo = item.platform === "youtube" && !!item.url;
  let g: GeminiTags;
  if (item.kind === "image" && item.image_url) {
    const file = await fetchImageFile(item.image_url);
    if (!file) return { patch: null, reason: "Could not load the saved image" };
    const seen = await lookWithGemini(file, item.user_text ?? undefined);
    if (!seen.g) return { patch: null, reason: seen.reason, notConfigured: seen.notConfigured };
    const v = seen.g;
    return {
      patch: {
        summary: v.summary || item.summary,
        topics: v.topics?.length ? v.topics : item.topics,
        suggested_tags: v.tags?.length ? v.tags : item.suggested_tags,
        hashtags: v.hashtags?.length ? uniq([...v.hashtags, ...(item.hashtags ?? [])]).slice(0, 10) : item.hashtags,
        entities: v.entities?.length ? cleanEntities(v.entities) : item.entities,
        sentiment: v.sentiment || item.sentiment,
        language: v.language || item.language,
        image_description: v.description || item.image_description,
        // never overwrite text the user corrected by hand with an empty read
        extracted_text: v.extracted_text || item.extracted_text,
        ai_status: "tagged",
        ai_model: v.model ?? null,
      },
    };
  }
  if (isVideo) {
    g = await geminiTags(item.url as string);
  } else {
    const text = analysableText(item);
    if (text.length < MIN_ANALYSE) return { patch: null, reason: "Not enough text to analyse" };
    g = await geminiAnalyze({ text, platform: item.platform, url: item.url ?? undefined });
  }
  if (!g.ok) return { patch: null, reason: g.message || "Gemini did not return tags", notConfigured: g.status === "not-configured" };
  return {
    patch: {
      summary: g.summary || item.summary,
      topics: g.topics?.length ? g.topics : item.topics,
      suggested_tags: g.tags?.length ? g.tags : item.suggested_tags,
      hashtags: g.hashtags?.length ? uniq([...g.hashtags, ...(item.hashtags ?? [])]).slice(0, 10) : item.hashtags,
      entities: g.entities?.length ? cleanEntities(g.entities) : item.entities,
      content_type:
        item.kind === "image" ? item.content_type : g.content_type && g.content_type !== "other" ? g.content_type : item.content_type,
      sentiment: g.sentiment || item.sentiment,
      language: g.language || item.language,
      ai_status: "tagged",
      ai_model: g.model ?? null,
    },
  };
};

/** Runs the whole capture pipeline for one input and stores the item. */
export const captureOne = async (input: CaptureInput, { onProgress, known, allowDuplicates }: SaveOptions): Promise<StashItem> => {
  const emit = (stage: CaptureStage, pct: number, label: string) => onProgress({ stage, pct, label });

  try {
    if (input.kind === "link" && known && !allowDuplicates) {
      const existing = known.find(input.url);
      if (existing) {
        onProgress({ stage: "duplicate", pct: 100, label: "Already in your library", existing, item: existing });
        return existing;
      }
    }

    let imageUrl: string | null = null;
    let imagePath: string | null = null;
    let extracted = "";
    let imageDesc = "";
    let visionTags: GeminiTags | null = null;

    if (input.kind === "image") {
      emit("reading", 5, "Looking at the image with Gemini");
      // Gemini actually understands the picture (layout, charts, handwriting, what the screenshot is of).
      // If it is unavailable, rate limited or fails, fall back to in-browser OCR so saving never blocks.
      const seen = await lookWithGemini(input.file, input.text);
      if (seen.g && (seen.g.extracted_text || seen.g.description)) {
        visionTags = seen.g;
        extracted = seen.g.extracted_text ?? "";
        imageDesc = seen.g.description ?? "";
        emit("reading", 55, "Gemini read the image");
      } else {
        if (seen.reason && !seen.notConfigured) console.warn("[StashSense] Gemini image understanding skipped:", seen.reason);
        emit("reading", 10, "Reading text in the image");
        const analysis = await analyzeImage(input.file, (pct, phase) =>
          emit("reading", Math.min(60, Math.round(pct * 0.6)), phase)
        );
        extracted = analysis.text;
        imageDesc = analysis.description;
      }
      emit("uploading", 62, "Uploading to your library");
      const up = await uploadImage(input.file);
      imageUrl = up.url;
      imagePath = up.path;
    }

    emit("enriching", 72, input.kind === "link" ? "Fetching preview and generating metadata" : "Generating metadata");

    const url = input.kind === "link" ? normaliseUrl(input.url) : undefined;
    const userText = input.text;
    const isInstagram = !!url && detectPlatformFromUrl(url) === "instagram";

    const isYouTube = !!url && detectPlatformFromUrl(url) === "youtube";

    // The structured read is the primary source. It runs alongside the older rule-based
    // enrich, which stays as the safety net (thumbnail, embed, transcript, dates) and as the
    // fallback when the structured call cannot run (no Gemini key, rate limit, timeout).
    const structuredPromise: Promise<{ rec: StructuredRecord | null; status: string }> = (async () => {
      try {
        let res;
        if (input.kind === "image") {
          const { base64, mimeType } = await prepareForVision(input.file);
          res = await structureItem({ base64, mimeType, hint: input.text });
        } else if (input.kind === "link" && url) {
          res = await structureItem({ url, hint: userText });
        } else if (input.kind === "note") {
          res = await structureItem({ text: input.text });
        } else {
          return { rec: null, status: "skipped" };
        }
        if (res.ok && res.record) return { rec: res.record, status: res.status ?? "structured" };
        return { rec: null, status: "failed" };
      } catch {
        return { rec: null, status: "failed" };
      }
    })();

    const [enrichRes, igRes, structuredRes] = await Promise.allSettled([
      enrich({ url, text: userText, kind: input.kind, extracted_text: extracted, image_description: imageDesc }),
      isInstagram && url ? metaOEmbed(url) : Promise.resolve(null),
      structuredPromise,
    ]);
    const structured = structuredRes.status === "fulfilled" ? structuredRes.value : { rec: null, status: "failed" };

    let r: EnrichResult | null = enrichRes.status === "fulfilled" ? enrichRes.value : null;
    let gem: GeminiTags | null = null;
    // a screenshot Gemini already looked at is tagged; no second text pass needed
    if (!gem && visionTags) gem = visionTags;
    // The structured read normally covers YouTube. Only if it failed, use the older tag call.
    if (!gem && !structured.rec && isYouTube && url) {
      try {
        const t = await geminiTags(url);
        if (t.ok) gem = t;
      } catch (e) {
        console.warn("[StashSense] Gemini video tagging skipped", e);
      }
    }

    // Everything that is not a watchable video: let Gemini read the text we gathered
    // (caption, page text, transcript, OCR, note). Failures fall back to the rule-based tags.
    if (!gem && !isYouTube && !structured.rec) {
      const text = analysableText({
        title: r?.title,
        author: r?.author,
        summary: r?.summary,
        user_text: userText,
        extracted_text: extracted,
        image_description: imageDesc,
        transcript: r?.transcript,
        key_points: r?.key_points,
      });
      const pageText = (r?.page_text ?? "").slice(0, 6000);
      const full = [text, pageText].filter(Boolean).join("\n").slice(0, 14000);
      if (full.length >= MIN_ANALYSE) {
        emit("enriching", 82, "Tagging with Gemini");
        try {
          const a = await geminiAnalyze({
            text: full,
            platform: input.kind === "link" ? r?.platform ?? detectPlatformFromUrl(input.url) : input.kind,
            url,
          });
          if (a.ok) gem = a;
        } catch (e) {
          console.warn("[StashSense] Gemini text analysis skipped", e);
        }
      }
    }
    if (gem && r) r = mergeGemini(r, gem);
    else if (gem) r = mergeGemini(EMPTY_ENRICH, gem);
    if (enrichRes.status === "rejected") console.warn("[StashSense] enrich failed, saving with basics only", enrichRes.reason);
    const ig = igRes.status === "fulfilled" ? igRes.value : null;
    r = mergeInstagram(r, ig);

    emit("saving", 90, "Saving");

    const platform =
      input.kind === "link" ? r?.platform ?? detectPlatformFromUrl(input.url) : input.kind === "image" ? "image" : "note";

    const combinedText = [r?.title, r?.summary, userText, extracted].filter(Boolean).join(" ");
    const fallbackTitle =
      input.kind === "image"
        ? (visionTags?.title?.slice(0, 90) || extracted.split("\n")[0]?.slice(0, 90) || input.file.name.replace(/\.[^.]+$/, ""))
        : input.kind === "note"
        ? input.text.split(/\n/)[0].slice(0, 90)
        : input.url;

    const igLimited = isInstagram && !!ig && (!ig.caption || ig.login_required);
    const loginNeeded = (r?.notes?.includes("login-required") && !r?.title) || (isInstagram && igLimited && !userText);

    // Fields from the structured record win over the rule-based ones, but only when it said something.
    const fromRecord: Partial<StashItem> = structured.rec ? patchFromRecord(structured.rec, structured.status) : {};

    const legacy: Partial<StashItem> = {
      kind: input.kind,
      url: url ?? null,
      platform,
      author: r?.author || (input.kind === "image" ? visionTags?.author || null : null),
      posted_at: r?.posted_at || null,
      title: (r?.title && !/^Untitled/.test(r.title) ? r.title : fallbackTitle) || "Untitled",
      summary:
        r?.summary ||
        (loginNeeded
          ? "This post needs a login, so only the public preview was saved. Add your own notes to make it easier to find."
          : userText || extracted.slice(0, 280) || imageDesc || ""),
      content_type: input.kind === "image" ? "screenshot" : refineContentType(r ?? ({} as EnrichResult), combinedText),
      sentiment: r?.sentiment || "neutral",
      language: r?.language || "en",
      thumbnail_url: r?.thumbnail_url || null,
      embed_html: r?.embed_html || null,
      extracted_text: extracted || null,
      image_description: imageDesc || null,
      notes: "",
      topics: cleanTopics(r?.topics),
      entities: cleanEntities(r?.entities),
      hashtags: r?.hashtags ?? [],
      tags: [],
      suggested_tags: (r?.suggested_tags ?? []).slice(0, 8),
      transcript: r?.transcript || null,
      transcript_status: r?.transcript_status || null,
      transcript_lang: r?.transcript_lang || null,
      key_points: (r?.key_points ?? []).slice(0, 6),
      sentiment_score: typeof r?.sentiment_score === "number" ? r.sentiment_score : null,
      sentiment_detail: r?.post_meta ? sentimentDetail(r) : null,
      post_meta: r?.post_meta ? JSON.stringify(r.post_meta) : null,
      mentions: (r?.mentions ?? []).slice(0, 8),
      outbound_links: (r?.outbound_links ?? []).slice(0, 8),
      ai_model: gem?.model ?? null,
    };

    const item = await createItem({
      ...legacy,
      ...fromRecord,
      // keep the preview assets and the user's own inputs whichever side supplied them
      thumbnail_url: fromRecord.thumbnail_url || r?.thumbnail_url || null,
      embed_html: fromRecord.embed_html || r?.embed_html || null,
      extracted_text: fromRecord.extracted_text || extracted || null,
      image_path: imagePath,
      image_url: imageUrl,
      user_text: userText || null,
      is_favorite: false,
      is_archived: false,
      enrich_status: structured.rec
        ? structured.rec.confidence === "low"
          ? "limited"
          : "complete"
        : r
          ? loginNeeded
            ? "limited"
            : "complete"
          : "basic",
      ai_status: structured.rec || gem ? "tagged" : null,
    });

    emit("done", 100, "Saved");
    onProgress({ stage: "done", pct: 100, label: "Saved", item });
    return item;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save this item";
    onProgress({ stage: "error", pct: 0, label: "Failed", error: message });
    throw err;
  }
};