import { useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Collapse from "@mui/material/Collapse";
import Typography from "@mui/material/Typography";
import { useNotification } from "@refinedev/core";
import {
  AtSign,
  Building2,
  Check,
  ChevronDown,
  Eye,
  Heart,
  ListChecks,
  MapPin,
  MessageCircle,
  Mic,
  Package,
  RefreshCw,
  ScanText,
  Sparkles,
  Tag,
  User,
  Utensils,
} from "lucide-react";
import { parseStructured, structureItem } from "../../lib/api";
import { patchFromRecord } from "../../lib/capture";
import { prepareForVision } from "../../lib/imageAnalysis";
import { useLibrary } from "../../contexts/library";
import type { StashItem, StructuredRecord } from "../../lib/types";

const CONFIDENCE: Record<string, { label: string; color: string; blurb: string }> = {
  high: { label: "Read in full", color: "#16A34A", blurb: "Everything here came from the actual content." },
  medium: { label: "Read from caption and cover", color: "#D97706", blurb: "Based on the caption and what is shown, not the full video." },
  low: { label: "Limited read", color: "#DC2626", blurb: "Very little was public. Add your own note to improve this." },
};

const SOURCE_LABEL: Record<string, string> = {
  "instagram+cover": "Instagram caption and cover frame",
  instagram: "Instagram caption",
  "youtube+video": "Watched the video",
  "youtube+title": "YouTube title only",
  web: "Page content",
  "url-only": "Link only",
  image: "Looked at the image",
  text: "Your text",
};

const KindIcon: React.FC<{ icon: React.ReactNode; label: string }> = ({ icon, label }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: 0.7, mb: 0.8, color: "text.secondary" }}>
    {icon}
    <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: 0.9, lineHeight: 1 }}>{label}</Typography>
  </Box>
);

const ChipRow: React.FC<{ icon: React.ReactNode; label: string; values: string[] }> = ({ icon, label, values }) =>
  values.length === 0 ? null : (
    <Box>
      <KindIcon icon={icon} label={label} />
      <Box sx={{ display: "flex", gap: 0.7, flexWrap: "wrap" }}>
        {values.map((v) => (
          <Chip key={v} size="small" label={v} sx={{ fontWeight: 600 }} />
        ))}
      </Box>
    </Box>
  );

/**
 * The one structured reading of this item. Everything the read found is laid out in the
 * same order for every item, whether it came from a link, a screenshot, a YouTube Short or
 * an Instagram Reel. Anything that could not be seen is said plainly rather than guessed.
 */
export const StructuredCard: React.FC<{ item: StashItem }> = ({ item }) => {
  const { open: notify } = useNotification();
  const { patchItem } = useLibrary();
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);

  const rec: StructuredRecord | null = useMemo(() => parseStructured(item.structured), [item.structured]);

  const canRead = !!item.url || (item.kind === "image" && !!item.image_url) || !!(item.user_text || item.notes);

  const reread = async () => {
    setBusy(true);
    try {
      let res;
      if (item.kind === "image" && item.image_url) {
        const blob = await (await fetch(item.image_url)).blob();
        const file = new File([blob], "stored-image", { type: blob.type || "image/jpeg" });
        const { base64, mimeType } = await prepareForVision(file);
        res = await structureItem({ base64, mimeType, hint: item.user_text ?? undefined });
      } else if (item.url) {
        res = await structureItem({ url: item.url, hint: item.user_text || item.notes || undefined });
      } else {
        res = await structureItem({ text: [item.user_text, item.notes].filter(Boolean).join("\n") });
      }
      if (!res.ok || !res.record) {
        notify?.({ type: "error", message: "Could not read this item", description: res.message || "Please try again in a moment." });
        return;
      }
      // keep the title the user may have edited; refresh everything else
      await patchItem(item.id, patchFromRecord(res.record, res.status ?? "structured", { keepTitle: true }));
      notify?.({
        type: "success",
        message: res.status === "fallback" ? "Read with limited detail" : "Read again",
        description: res.status === "fallback" ? res.message || "Only the basics were available." : "The summary, key points and tags were refreshed.",
      });
    } catch (e) {
      notify?.({ type: "error", message: "Could not read this item", description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  if (!rec) {
    return (
      <Card className="ss-fade-in" sx={{ p: 2.4, borderStyle: "dashed" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.2, flexWrap: "wrap" }}>
          <Sparkles size={18} color="#7C3AED" />
          <Box sx={{ flex: 1, minWidth: 220 }}>
            <Typography sx={{ fontWeight: 700 }}>Not read in detail yet</Typography>
            <Typography variant="body2" color="text.secondary">
              Read this {item.kind === "image" ? "image" : item.kind === "note" ? "note" : "link"} to pull out a summary, key points, people, places and tags.
            </Typography>
          </Box>
          <Button variant="contained" size="small" disabled={busy || !canRead} startIcon={busy ? <CircularProgress size={14} color="inherit" /> : <Sparkles size={15} />} onClick={() => void reread()}>
            {busy ? "Reading" : "Read it now"}
          </Button>
        </Box>
      </Card>
    );
  }

  const conf = CONFIDENCE[rec.confidence] ?? CONFIDENCE.low;
  const people = rec.people;
  const hasLikes = rec.metrics?.likes || rec.metrics?.comments || rec.metrics?.views;

  return (
    <Card className="ss-fade-in" sx={{ p: 0, overflow: "hidden" }}>
      <Box sx={{ height: 4, background: `linear-gradient(90deg, ${conf.color}, #F59E0B)` }} />
      <Box sx={{ p: 2.4, display: "flex", flexDirection: "column", gap: 2 }}>
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.2, flexWrap: "wrap" }}>
          <Box sx={{ flex: 1, minWidth: 220 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.8, flexWrap: "wrap", mb: 0.6 }}>
              <Chip size="small" label={rec.kind} sx={{ fontWeight: 800, textTransform: "capitalize" }} />
              {rec.category && <Chip size="small" variant="outlined" label={rec.category} sx={{ fontWeight: 700 }} />}
              {rec.content_type && rec.content_type !== "other" && <Chip size="small" variant="outlined" label={rec.content_type} sx={{ fontWeight: 600 }} />}
            </Box>
            <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 19, lineHeight: 1.3 }}>{rec.headline}</Typography>
            {(rec.creator || rec.creator_handle) && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4, display: "flex", alignItems: "center", gap: 0.6 }}>
                <User size={13} />
                {[rec.creator, rec.creator_handle && !rec.creator.includes(rec.creator_handle) ? rec.creator_handle : ""].filter(Boolean).join("  ")}
                {rec.posted_date ? `  -  ${rec.posted_date}` : ""}
              </Typography>
            )}
          </Box>
          <Button size="small" variant="outlined" disabled={busy || !canRead} startIcon={busy ? <CircularProgress size={13} /> : <RefreshCw size={14} />} onClick={() => void reread()}>
            {busy ? "Reading" : "Read again"}
          </Button>
        </Box>

        {rec.summary && <Typography sx={{ lineHeight: 1.65, fontSize: 15 }}>{rec.summary}</Typography>}

        {hasLikes && (
          <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", color: "text.secondary" }}>
            {rec.metrics.likes && <Box sx={{ display: "flex", alignItems: "center", gap: 0.6 }}><Heart size={14} /><Typography variant="body2" sx={{ fontWeight: 700 }}>{rec.metrics.likes} likes</Typography></Box>}
            {rec.metrics.comments && <Box sx={{ display: "flex", alignItems: "center", gap: 0.6 }}><MessageCircle size={14} /><Typography variant="body2" sx={{ fontWeight: 700 }}>{rec.metrics.comments} comments</Typography></Box>}
            {rec.metrics.views && <Box sx={{ display: "flex", alignItems: "center", gap: 0.6 }}><Eye size={14} /><Typography variant="body2" sx={{ fontWeight: 700 }}>{rec.metrics.views} views</Typography></Box>}
          </Box>
        )}

        {rec.key_points.length > 0 && (
          <Box>
            <KindIcon icon={<ListChecks size={14} />} label="Key points" />
            <Box component="ul" sx={{ m: 0, pl: 2.4, display: "grid", gap: 0.7 }}>
              {rec.key_points.map((p, i) => (
                <Typography component="li" key={i} sx={{ fontSize: 14.5, lineHeight: 1.55 }}>{p}</Typography>
              ))}
            </Box>
          </Box>
        )}

        {rec.action_items.length > 0 && (
          <Box>
            <KindIcon icon={<Check size={14} />} label="Things to do" />
            <Box sx={{ display: "grid", gap: 0.6 }}>
              {rec.action_items.map((a, i) => (
                <Box key={i} sx={{ display: "flex", gap: 0.9, alignItems: "flex-start" }}>
                  <Box sx={{ mt: 0.6, width: 14, height: 14, borderRadius: "4px", border: "2px solid", borderColor: "primary.main", flexShrink: 0 }} />
                  <Typography sx={{ fontSize: 14.5, lineHeight: 1.5 }}>{a}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        )}

        {rec.recipe_ingredients.length > 0 && (
          <Box>
            <KindIcon icon={<Utensils size={14} />} label="Ingredients" />
            <Box component="ul" sx={{ m: 0, pl: 2.4, columnCount: { xs: 1, sm: 2 } }}>
              {rec.recipe_ingredients.map((x, i) => <Typography component="li" key={i} sx={{ fontSize: 14 }}>{x}</Typography>)}
            </Box>
            {rec.recipe_steps.length > 0 && (
              <Box component="ol" sx={{ mt: 1.2, mb: 0, pl: 2.6, display: "grid", gap: 0.6 }}>
                {rec.recipe_steps.map((x, i) => <Typography component="li" key={i} sx={{ fontSize: 14, lineHeight: 1.5 }}>{x}</Typography>)}
              </Box>
            )}
          </Box>
        )}

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
          <ChipRow icon={<User size={14} />} label="People" values={people} />
          <ChipRow icon={<Building2 size={14} />} label="Companies" values={rec.companies} />
          <ChipRow icon={<Package size={14} />} label="Products" values={rec.products} />
          <ChipRow icon={<MapPin size={14} />} label="Places" values={rec.places} />
          <ChipRow icon={<AtSign size={14} />} label="Mentions" values={rec.mentions.map((m) => (m.startsWith("@") ? m : `@${m}`))} />
          <ChipRow icon={<Tag size={14} />} label="Topics" values={rec.topics} />
        </Box>

        {rec.price && (
          <Typography variant="body2"><b>Price shown:</b> {rec.price}</Typography>
        )}

        {(rec.audio || rec.on_screen_text) && (
          <Box>
            <Button size="small" color="inherit" onClick={() => setMore((m) => !m)} endIcon={<ChevronDown size={14} style={{ transition: "transform .2s", transform: more ? "rotate(180deg)" : "none" }} />} sx={{ px: 0.5 }}>
              {more ? "Hide" : "Show"} what was said and shown
            </Button>
            <Collapse in={more} unmountOnExit>
              <Box sx={{ display: "grid", gap: 1.4, mt: 1 }}>
                {rec.audio && (
                  <Box>
                    <KindIcon icon={<Mic size={14} />} label="Heard" />
                    <Typography variant="body2" sx={{ lineHeight: 1.6 }}>{rec.audio}</Typography>
                  </Box>
                )}
                {rec.on_screen_text && (
                  <Box>
                    <KindIcon icon={<ScanText size={14} />} label="On screen" />
                    <Typography variant="body2" sx={{ lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{rec.on_screen_text}</Typography>
                  </Box>
                )}
              </Box>
            </Collapse>
          </Box>
        )}

        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", pt: 1.2, borderTop: 1, borderColor: "divider" }}>
          <Box sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: conf.color }} />
          <Typography variant="caption" sx={{ fontWeight: 800 }}>{conf.label}</Typography>
          <Typography variant="caption" color="text.secondary">{SOURCE_LABEL[rec.source] ?? rec.source}</Typography>
        </Box>

        {(rec.missing || rec.confidence === "low") && (
          <Alert severity={rec.confidence === "low" ? "warning" : "info"} sx={{ borderRadius: "12px", py: 0.2 }}>
            {rec.missing || conf.blurb}
            {rec.confidence !== "high" && " Adding a note below makes this item easier to find."}
          </Alert>
        )}
      </Box>
    </Card>
  );
};
