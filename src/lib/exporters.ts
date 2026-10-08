import type { StashItem } from "./types";
import { platformMeta } from "./platforms";

const list = (v: string[] | null | undefined): string[] => (Array.isArray(v) ? v : []);

const day = (iso?: string | null): string => (iso ? iso.slice(0, 10) : "");

/** Entities are stored as "kind:Name". Readable form for exports. */
const entityName = (e: string): string => (e.includes(":") ? e.split(":").slice(1).join(":") : e);

/* ------------------------------- CSV ------------------------------- */

const CSV_COLUMNS: Array<{ header: string; get: (i: StashItem) => string }> = [
  { header: "title", get: (i) => i.title ?? "" },
  { header: "url", get: (i) => i.url ?? "" },
  { header: "kind", get: (i) => i.kind },
  { header: "platform", get: (i) => platformMeta(i.platform).label },
  { header: "author", get: (i) => i.author ?? "" },
  { header: "posted_at", get: (i) => i.posted_at ?? "" },
  { header: "added_at", get: (i) => i.created_at ?? "" },
  { header: "content_type", get: (i) => i.content_type ?? "" },
  { header: "sentiment", get: (i) => i.sentiment ?? "" },
  { header: "language", get: (i) => i.language ?? "" },
  { header: "summary", get: (i) => i.summary ?? "" },
  { header: "topics", get: (i) => list(i.topics).join("; ") },
  { header: "entities", get: (i) => list(i.entities).map(entityName).join("; ") },
  { header: "hashtags", get: (i) => list(i.hashtags).map((h) => `#${h}`).join(" ") },
  { header: "tags", get: (i) => list(i.tags).join("; ") },
  { header: "suggested_tags", get: (i) => list(i.suggested_tags).join("; ") },
  { header: "notes", get: (i) => i.notes ?? "" },
  { header: "extracted_text", get: (i) => i.extracted_text ?? "" },
  { header: "favorite", get: (i) => (i.is_favorite ? "yes" : "no") },
  { header: "archived", get: (i) => (i.is_archived ? "yes" : "no") },
];

/**
 * Spreadsheet formulas in untrusted text ("=HYPERLINK(...)", "+cmd") would run
 * when the CSV is opened in Excel or Sheets, so cells that start with a formula
 * character get a leading apostrophe.
 */
const csvCell = (raw: string): string => {
  let v = raw.replace(/\r?\n/g, " ").trim();
  if (/^[=+\-@\t]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = `'${v}`;
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
};

export const toCsv = (items: StashItem[]): string => {
  const head = CSV_COLUMNS.map((c) => c.header).join(",");
  const rows = items.map((i) => CSV_COLUMNS.map((c) => csvCell(c.get(i))).join(","));
  // BOM so Excel opens UTF-8 correctly
  return `\uFEFF${[head, ...rows].join("\r\n")}\r\n`;
};

/* ----------------------------- Markdown ---------------------------- */

const mdEscape = (s: string): string => s.replace(/([\\`*_{}\[\]<>#|])/g, "\\$1");

export const toMarkdown = (items: StashItem[], opts: { title?: string } = {}): string => {
  const out: string[] = [];
  out.push(`# ${opts.title ?? "StashSense library"}`);
  out.push("");
  out.push(`Exported ${new Date().toISOString().slice(0, 10)} - ${items.length} item${items.length === 1 ? "" : "s"}`);
  out.push("");

  for (const i of items) {
    const title = mdEscape((i.title || "Untitled").replace(/\s+/g, " "));
    out.push(`## ${i.url ? `[${title}](${i.url})` : title}`);
    out.push("");
    const meta: string[] = [platformMeta(i.platform).label];
    if (i.author) meta.push(i.author);
    if (i.content_type) meta.push(i.content_type);
    if (i.posted_at) meta.push(`posted ${day(i.posted_at)}`);
    if (i.created_at) meta.push(`saved ${day(i.created_at)}`);
    if (i.is_favorite) meta.push("favorite");
    if (i.is_archived) meta.push("archived");
    out.push(`*${meta.join(" - ")}*`);
    out.push("");
    if (i.summary) {
      out.push(i.summary.trim());
      out.push("");
    }
    const tags = list(i.tags).length ? list(i.tags) : list(i.suggested_tags);
    if (tags.length) out.push(`**Tags:** ${tags.map((t) => `\`${t}\``).join(" ")}`);
    if (list(i.topics).length) out.push(`**Topics:** ${list(i.topics).join(", ")}`);
    if (list(i.entities).length) out.push(`**Mentions:** ${list(i.entities).map(entityName).join(", ")}`);
    if (list(i.hashtags).length) out.push(`**Hashtags:** ${list(i.hashtags).map((h) => `#${h}`).join(" ")}`);
    if (i.notes?.trim()) {
      out.push("");
      out.push("**Notes**");
      out.push("");
      out.push(...i.notes.trim().split(/\r?\n/).map((l) => `> ${l}`));
    }
    if (i.extracted_text?.trim()) {
      out.push("");
      out.push("**Extracted text**");
      out.push("");
      out.push(...i.extracted_text.trim().split(/\r?\n/).map((l) => `> ${l}`));
    }
    out.push("");
    out.push("---");
    out.push("");
  }
  return out.join("\n");
};

/* ----------------------------- download ---------------------------- */

export const downloadText = (filename: string, text: string, mime: string): void => {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};

export const exportStamp = (): string => new Date().toISOString().slice(0, 10);

/* --------------------------- bookmarklet --------------------------- */

/**
 * A bookmarklet that opens the /save page in a small popup with the current
 * page's address, title and any text the reader has selected. It runs on the
 * visited page, so it only reads what is already on screen.
 */
export const buildBookmarklet = (origin: string): string => {
  const code =
    `(function(){var s=String(window.getSelection?window.getSelection():'').slice(0,2000);` +
    `var u='${origin}/save?url='+encodeURIComponent(location.href)+` +
    `'&title='+encodeURIComponent(document.title.slice(0,300))+` +
    `'&text='+encodeURIComponent(s);` +
    `window.open(u,'stashsense','width=480,height=640,noopener');})();`;
  return `javascript:${encodeURIComponent(code)}`;
};
