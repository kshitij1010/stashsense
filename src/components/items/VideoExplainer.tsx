import { useEffect, useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useNotification } from "@refinedev/core";
import { BookOpenText, CircleAlert, Lightbulb, RefreshCw, Tags } from "lucide-react";
import { geminiExplain, geminiStatus, geminiTags } from "../../lib/api";
import { cleanEntities } from "../../lib/capture";
import { useLibrary } from "../../contexts/library";
import type { StashItem, VideoExplanation } from "../../lib/types";

const parseExplanation = (raw: string | null | undefined): VideoExplanation | null => {
  if (!raw) return null;
  try {
    const j = JSON.parse(raw) as VideoExplanation;
    if (j && typeof j.overview === "string" && Array.isArray(j.sections)) return j;
  } catch {
    /* fall through */
  }
  return null;
};

export const VideoExplainer: React.FC<{ item: StashItem }> = ({ item }) => {
  const { open } = useNotification();
  const { patchItem } = useLibrary();
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<"" | "explain" | "tags">("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    void geminiStatus().then((s) => {
      if (alive) setConfigured(!!s.configured);
    });
    return () => {
      alive = false;
    };
  }, []);

  const explanation = useMemo(() => parseExplanation(item.ai_explanation), [item.ai_explanation]);
  const url = item.url ?? "";

  const explain = async () => {
    setError("");
    setBusy("explain");
    try {
      const res = await geminiExplain(url);
      if (!res.ok || !res.explanation) {
        setError(res.message || "Gemini did not return an explanation.");
        return;
      }
      await patchItem(item.id, { ai_explanation: res.explanation, ai_model: res.model ?? null });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not explain this video.");
    } finally {
      setBusy("");
    }
  };

  const retag = async () => {
    setError("");
    setBusy("tags");
    try {
      const g = await geminiTags(url);
      if (!g.ok) {
        setError(g.message || "Gemini did not return any tags.");
        return;
      }
      await patchItem(item.id, {
        summary: g.summary || item.summary,
        topics: g.topics?.length ? g.topics : item.topics,
        suggested_tags: g.tags?.length ? g.tags : item.suggested_tags,
        hashtags: g.hashtags?.length ? g.hashtags : item.hashtags,
        entities: g.entities?.length ? cleanEntities(g.entities) : item.entities,
        content_type: g.content_type && g.content_type !== "other" ? g.content_type : item.content_type,
        sentiment: g.sentiment || item.sentiment,
        language: g.language || item.language,
        ai_status: "tagged",
        ai_model: g.model ?? null,
      });
      open?.({ type: "success", message: "Tags refreshed", description: "Gemini watched the whole video and updated the metadata." });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not refresh tags.");
    } finally {
      setBusy("");
    }
  };

  if (configured === false) {
    return (
      <Alert severity="info" icon={<CircleAlert size={18} />} sx={{ borderRadius: "12px" }}>
        Whole-video understanding is not set up yet. An admin needs to add a Google Gemini API key as the
        <b> GEMINI_API_KEY </b>secret. Until then, tags come from the page description and any transcript you add.
      </Alert>
    );
  }

  return (
    <Stack spacing={2}>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
        {item.ai_status === "tagged" && (
          <Chip size="small" color="success" label={`Tagged by Gemini${item.ai_model ? ` (${item.ai_model})` : ""}`} sx={{ fontWeight: 700 }} />
        )}
        <Button
          size="small"
          variant={explanation ? "outlined" : "contained"}
          disabled={busy !== "" || configured !== true}
          startIcon={explanation ? <RefreshCw size={15} /> : <BookOpenText size={15} />}
          onClick={() => void explain()}
        >
          {busy === "explain" ? "Watching the video..." : explanation ? "Explain again" : "Explain this video"}
        </Button>
        <Button
          size="small"
          color="inherit"
          disabled={busy !== "" || configured !== true}
          startIcon={<Tags size={15} />}
          onClick={() => void retag()}
        >
          {busy === "tags" ? "Retagging..." : "Retag with Gemini"}
        </Button>
      </Box>

      {busy !== "" && (
        <Box>
          <LinearProgress sx={{ borderRadius: 4 }} />
          <Typography variant="caption" color="text.secondary" sx={{ mt: 0.6, display: "block" }}>
            Gemini is watching and listening to the whole video. Longer videos can take a minute or two.
          </Typography>
        </Box>
      )}

      {error && (
        <Alert severity="error" onClose={() => setError("")} sx={{ borderRadius: "12px" }}>
          {error}
        </Alert>
      )}

      {!explanation && busy === "" && !error && (
        <Typography variant="body2" color="text.secondary">
          Open a plain-language walkthrough of the whole video only when you want one. Your tags stay short either way.
        </Typography>
      )}

      {explanation && (
        <Stack spacing={2.2}>
          <Typography sx={{ fontSize: 15, lineHeight: 1.7 }}>{explanation.overview}</Typography>

          {explanation.sections.map((s, i) => (
            <Box key={i} sx={{ pl: 1.8, borderLeft: "3px solid", borderColor: "primary.light" }}>
              <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, flexWrap: "wrap" }}>
                <Typography sx={{ fontWeight: 800, fontSize: 14.5 }}>{s.heading}</Typography>
                {s.timestamp && <Chip size="small" variant="outlined" label={s.timestamp} sx={{ height: 20, fontSize: 11 }} />}
              </Box>
              <Typography sx={{ fontSize: 14, lineHeight: 1.65, mt: 0.4 }} color="text.secondary">
                {s.explanation}
              </Typography>
            </Box>
          ))}

          {explanation.key_takeaways.length > 0 && (
            <Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.8, mb: 0.8 }}>
                <Lightbulb size={16} />
                <Typography sx={{ fontWeight: 800, fontSize: 14 }}>Key takeaways</Typography>
              </Box>
              <Box component="ul" sx={{ m: 0, pl: 2.4, display: "grid", gap: 0.7 }}>
                {explanation.key_takeaways.map((t, i) => (
                  <Typography component="li" key={i} sx={{ fontSize: 14, lineHeight: 1.55 }}>
                    {t}
                  </Typography>
                ))}
              </Box>
            </Box>
          )}

          {explanation.worth_knowing && (
            <Alert severity="warning" sx={{ borderRadius: "12px" }}>
              {explanation.worth_knowing}
            </Alert>
          )}
        </Stack>
      )}
    </Stack>
  );
};
