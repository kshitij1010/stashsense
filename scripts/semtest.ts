import { buildIndex, searchItems } from "../src/lib/semantic";
import { EMPTY_FILTERS } from "../src/lib/types";

const mk = (o: Record<string, unknown>) => ({
  id: String(o.title),
  kind: "link",
  platform: "web",
  tags: [],
  topics: [],
  entities: [],
  hashtags: [],
  is_favorite: false,
  is_archived: false,
  ...o,
});

const items = [
  mk({
    title: "Why we moved to three subscription tiers",
    platform: "linkedin",
    author: "Jane Doe",
    summary:
      "Jane explains how splitting a flat plan into Starter, Growth and Enterprise tiers lifted expansion revenue. She shares what she learned about packaging features and annual discounts.",
    topics: ["subscription tiers", "packaging", "expansion revenue"],
    hashtags: ["#b2b", "#growth"],
    tags: ["startups"],
    content_type: "opinion",
    created_at: "2026-10-08T07:20:00Z",
  }),
  mk({
    title: "Sourdough starter feeding schedule",
    platform: "note",
    kind: "note",
    summary: "A note on feeding a sourdough starter twice a day at a 1:5:5 ratio.",
    topics: ["sourdough", "baking"],
    tags: ["food"],
    content_type: "recipe",
    created_at: "2026-10-08T07:21:00Z",
  }),
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const idx = buildIndex(items as any);
for (const q of ["pricing strategy for SaaS", "how much to charge customers", "bread", "kubernetes"]) {
  const hits = searchItems(idx, q, EMPTY_FILTERS, "relevance");
  console.log(
    JSON.stringify({
      q,
      results: hits.map((h) => ({
        title: h.item.title,
        score: Number(h.score.toFixed(2)),
        reasons: h.reasons,
        highlight: h.highlight,
      })),
    })
  );
}
