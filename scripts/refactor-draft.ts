import { readFileSync, writeFileSync } from "node:fs";

const p = "src/pages/item/index.tsx";
let s = readFileSync(p, "utf8");

const blockRe = /setDraft\(\{\n(?:\s+\w+: item\.\w+ \?\? [^\n]+,\n)+\s+\}\);/g;
const found = s.match(blockRe)?.length ?? 0;
s = s.replace(blockRe, "setDraft(draftFrom(item));");

const helper = `/** Editable fields of an item, copied so edits stay local until saved. */
const draftFrom = (item: StashItem): Partial<StashItem> => ({
  title: item.title ?? "",
  summary: item.summary ?? "",
  author: item.author ?? "",
  content_type: item.content_type ?? "",
  sentiment: item.sentiment ?? "neutral",
  language: item.language ?? "en",
  posted_at: item.posted_at ?? null,
  notes: item.notes ?? "",
  extracted_text: item.extracted_text ?? "",
  topics: item.topics ?? [],
  entities: item.entities ?? [],
  hashtags: item.hashtags ?? [],
  tags: item.tags ?? [],
});

`;
s = s.replace("const youtubeId = ", helper + "const youtubeId = ");
s = s.replace(
  "const [draft, setDraft] = useState<Partial<StashItem>>({});",
  "const [draft, setDraft] = useState<Partial<StashItem>>(() => (item ? draftFrom(item) : {}));"
);
writeFileSync(p, s);
console.log("replaced blocks:", found);
