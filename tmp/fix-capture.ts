import { readFileSync, writeFileSync } from "node:fs";

const p = "src/lib/capture.ts";
let s = readFileSync(p, "utf8");

const start = s.indexOf("    // Fields from the structured record win over the rule-based ones");
const end = s.indexOf('    emit("done", 100, "Saved");');
if (start < 0 || end < 0) {
  console.error("markers not found", start, end);
  process.exit(1);
}

const block = `    // Fields from the structured record win over the rule-based ones, but only when it said something.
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

`;

s = s.slice(0, start) + block + s.slice(end);
writeFileSync(p, s);
console.log("ok");
