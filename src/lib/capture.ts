import { analyzeImage } from "./imageAnalysis";
import { createItem, enrich, uploadImage } from "./api";
import { detectPlatformFromUrl } from "./platforms";
import type { EnrichResult, StashItem } from "./types";

export type CaptureInput =
  | { id: string; kind: "link"; url: string; text?: string }
  | { id: string; kind: "image"; file: File; text?: string }
  | { id: string; kind: "note"; text: string };

export type CaptureStage = "queued" | "uploading" | "reading" | "enriching" | "saving" | "done" | "error";

export interface CaptureProgress {
  stage: CaptureStage;
  pct: number;
  label: string;
  error?: string;
  item?: StashItem;
}

const URL_RX = /(https?:\/\/[^\s<>"')]+|(?:www\.)[^\s<>"')]+|(?:[a-z0-9-]+\.)+(?:com|org|net|io|co|ai|dev|app|me|tv|ly|so|to|xyz)\/[^\s<>"')]*)/gi;

/** Split pasted text into any number of link / note inputs. */
export const parsePasted = (raw: string): Array<{ kind: "link" | "note"; value: string; extra?: string }> => {
  const text = raw.trim();
  if (!text) return [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const allLinks = lines.every((l) => /^(https?:\/\/|www\.)\S+$/i.test(l));
  if (allLinks) return lines.map((l) => ({ kind: "link" as const, value: l }));

  const urls = text.match(URL_RX);
  if (urls && urls.length === 1) {
    const url = urls[0];
    const rest = text.replace(url, "").trim();
    return [{ kind: "link", value: url, extra: rest || undefined }];
  }
  if (urls && urls.length > 1) {
    // Several URLs mixed with text: one item per URL, text attached to the first
    const rest = text.replace(URL_RX, " ").replace(/\s+/g, " ").trim();
    return urls.map((u, i) => ({ kind: "link" as const, value: u, extra: i === 0 && rest ? rest : undefined }));
  }
  return [{ kind: "note", value: text }];
};

const normaliseUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);

const cleanEntities = (list: string[] | undefined): string[] =>
  [...new Set((list ?? []).filter((e) => {
    const name = e.includes(":") ? e.split(":").slice(1).join(":") : e;
    // drop generic capitalised words that are not real entities
    return name.length > 2 && !/^(Video|Official|Image|Photo|Post|Link|Page|Home|Read|More|Click|Today|Subscribe)$/i.test(name);
  }))].slice(0, 12);

const cleanTopics = (list: string[] | undefined): string[] =>
  [...new Set((list ?? []).map((t) => t.replace(/[.,;:!?]+$/g, "").trim()).filter((t) => t.length > 2))].slice(0, 8);

/** Opinion-style language outranks product keywords picked up from a subject. */
const refineContentType = (r: EnrichResult, text: string): string => {
  const low = text.toLowerCase();
  if (/\b(unpopular opinion|hot take|i think|i believe|my take|in my opinion)\b/.test(low)) return "opinion";
  return r.content_type || "article";
};

export interface SaveOptions {
  onProgress: (p: CaptureProgress) => void;
}

/** Runs the whole capture pipeline for one input and stores the item. */
export const captureOne = async (input: CaptureInput, { onProgress }: SaveOptions): Promise<StashItem> => {
  const emit = (stage: CaptureStage, pct: number, label: string) => onProgress({ stage, pct, label });

  try {
    let imageUrl: string | null = null;
    let imagePath: string | null = null;
    let extracted = "";
    let imageDesc = "";

    if (input.kind === "image") {
      emit("reading", 5, "Reading the image");
      const analysis = await analyzeImage(input.file, (pct, phase) =>
        emit("reading", Math.min(60, Math.round(pct * 0.6)), phase)
      );
      extracted = analysis.text;
      imageDesc = analysis.description;
      emit("uploading", 62, "Uploading to your library");
      const up = await uploadImage(input.file);
      imageUrl = up.url;
      imagePath = up.path;
    }

    emit("enriching", 72, input.kind === "link" ? "Fetching preview and generating metadata" : "Generating metadata");

    const url = input.kind === "link" ? normaliseUrl(input.url) : undefined;
    const userText = input.kind === "note" ? input.text : input.text;

    let r: EnrichResult | null = null;
    try {
      r = await enrich({
        url,
        text: userText,
        kind: input.kind,
        extracted_text: extracted,
        image_description: imageDesc,
      });
    } catch (err) {
      console.warn("[StashSense] enrich failed, saving with basics only", err);
    }

    emit("saving", 90, "Saving");

    const platform =
      input.kind === "link" ? r?.platform ?? detectPlatformFromUrl(input.url) : input.kind === "image" ? "image" : "note";

    const combinedText = [r?.title, r?.summary, userText, extracted].filter(Boolean).join(" ");
    const fallbackTitle =
      input.kind === "image"
        ? (extracted.split("\n")[0]?.slice(0, 90) || input.file.name.replace(/\.[^.]+$/, ""))
        : input.kind === "note"
        ? input.text.split(/\n/)[0].slice(0, 90)
        : input.url;

    const loginNeeded = r?.notes?.includes("login-required") && !r?.title;

    const item = await createItem({
      kind: input.kind,
      url: url ?? null,
      platform,
      author: r?.author || null,
      posted_at: r?.posted_at || null,
      title: (r?.title && !/^Untitled/.test(r.title) ? r.title : fallbackTitle) || "Untitled",
      summary:
        r?.summary ||
        (loginNeeded
          ? "This post needs a login, so only the public preview was saved. Add your own notes to make it easier to find."
          : userText || extracted.slice(0, 280) || imageDesc || ""),
      content_type:
        input.kind === "image"
          ? extracted.split(/\s+/).length > 12 ? "screenshot" : "screenshot"
          : refineContentType(r ?? ({} as EnrichResult), combinedText),
      sentiment: r?.sentiment || "neutral",
      language: r?.language || "en",
      thumbnail_url: r?.thumbnail_url || null,
      image_path: imagePath,
      image_url: imageUrl,
      embed_html: r?.embed_html || null,
      extracted_text: extracted || null,
      image_description: imageDesc || null,
      user_text: userText || null,
      notes: "",
      topics: cleanTopics(r?.topics),
      entities: cleanEntities(r?.entities),
      hashtags: r?.hashtags ?? [],
      tags: [],
      suggested_tags: (r?.suggested_tags ?? []).slice(0, 8),
      is_favorite: false,
      is_archived: false,
      enrich_status: r ? (loginNeeded ? "limited" : "complete") : "basic",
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
