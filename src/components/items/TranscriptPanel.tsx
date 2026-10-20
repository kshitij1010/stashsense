import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Collapse from "@mui/material/Collapse";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useNotification } from "@refinedev/core";
import { AudioLines, ChevronDown, ChevronUp, ClipboardPaste, Sparkles, Wand2 } from "lucide-react";
import { reanalyzeItem, transcribeMedia, transcriptionStatus } from "../../lib/api";
import { cleanEntities, sentimentDetail } from "../../lib/capture";
import { useLibrary } from "../../contexts/library";
import type { StashItem } from "../../lib/types";

const STATUS_COPY: Record<string, { label: string; tone: "success" | "info" | "warning"; body: string }> = {
  auto: { label: "From YouTube captions", tone: "success", body: "Fetched automatically from the video's captions." },
  elevenlabs: { label: "Transcribed with ElevenLabs", tone: "success", body: "Generated from the audio with ElevenLabs Scribe." },
  pasted: { label: "Pasted by you", tone: "success", body: "You pasted this transcript. It is used as the main content for the summary, topics and sentiment." },
  blocked: {
    label: "Captions unavailable",
    tone: "warning",
    body: "YouTube does not hand out captions to server requests, so this transcript could not be fetched automatically. Paste it below (YouTube: ... menu, Show transcript), or transcribe the audio with ElevenLabs.",
  },
  "no-captions": {
    label: "No captions on this video",
    tone: "warning",
    body: "This video has no captions. Transcribe the audio with ElevenLabs or paste a transcript below. The description and keywords are already indexed.",
  },
  unavailable: { label: "No transcript yet", tone: "info", body: "Add a transcript to make the spoken content searchable." },
  "fetch-failed": { label: "Could not reach YouTube", tone: "warning", body: "The video page could not be read. Paste a transcript below." },
};

const wordCount = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

export const TranscriptPanel: React.FC<{ item: StashItem }> = ({ item }) => {
  const { open } = useNotification();
  const { patchItem } = useLibrary();
  const [expanded, setExpanded] = useState(false);
  const [pasted, setPasted] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [busy, setBusy] = useState<"" | "paste" | "media" | "reanalyze">("");
  const [error, setError] = useState("");
  const [configured, setConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    void transcriptionStatus().then((s) => {
      if (alive) setConfigured(!!s.configured);
    });
    return () => {
      alive = false;
    };
  }, []);

  const transcript = item.transcript ?? "";
  const status = item.transcript_status || (transcript ? "pasted" : "unavailable");
  const copy = STATUS_COPY[status] ?? STATUS_COPY.unavailable;
  const words = wordCount(transcript);
  const isVideo = item.platform === "youtube" || item.platform === "tiktok" || item.platform === "instagram";

  /** Save a transcript, then rebuild summary, topics, key points and sentiment from it. */
  const applyTranscript = async (text: string, source: "pasted" | "elevenlabs", lang?: string) => {
    const base: Partial<StashItem> = {
      transcript: text,
      transcript_status: source,
      transcript_lang: lang || item.transcript_lang || null,
    };
    await patchItem(item.id, base);
    setBusy("reanalyze");
    try {
      const r = await reanalyzeItem(item, text);
      await patchItem(item.id, {
        ...base,
        summary: r.summary || item.summary,
        topics: r.topics?.length ? r.topics : item.topics,
        key_points: r.key_points ?? [],
        sentiment: r.sentiment || item.sentiment,
        sentiment_score: typeof r.sentiment_score === "number" ? r.sentiment_score : null,
        sentiment_detail: sentimentDetail(r),
        language: r.language || item.language,
        suggested_tags: r.suggested_tags?.length ? r.suggested_tags : item.suggested_tags,
        entities: r.entities?.length ? cleanEntities(r.entities) : item.entities,
        mentions: r.mentions ?? item.mentions,
        outbound_links: r.outbound_links ?? item.outbound_links,
        post_meta: r.post_meta ? JSON.stringify(r.post_meta) : item.post_meta,
      });
      open?.({ type: "success", message: "Transcript added", description: "Summary, topics and sentiment were refreshed from it." });
    } catch {
      open?.({ type: "success", message: "Transcript saved", description: "Metadata could not be refreshed, but the transcript is searchable." });
    }
  };

  const savePasted = async () => {
    const text = pasted.trim();
    if (text.length < 20) {
      setError("Paste at least a sentence or two of transcript.");
      return;
    }
    setError("");
    setBusy("paste");
    try {
      await applyTranscript(text, "pasted");
      setPasted("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the transcript.");
    } finally {
      setBusy("");
    }
  };

  const runScribe = async () => {
    const url = mediaUrl.trim();
    if (!/^https?:\/\//i.test(url)) {
      setError("Enter a direct link to an audio or video file, starting with https://");
      return;
    }
    setError("");
    setBusy("media");
    try {
      const res = await transcribeMedia(url, undefined);
      if (!res.ok || !res.transcript) {
        setError(res.message || "Transcription did not return any text.");
        return;
      }
      await applyTranscript(res.transcript, "elevenlabs", res.language);
      setMediaUrl("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transcription failed.");
    } finally {
      setBusy("");
    }
  };

  const refresh = async () => {
    if (!transcript) return;
    setBusy("reanalyze");
    setError("");
    try {
      await applyTranscript(transcript, status === "elevenlabs" ? "elevenlabs" : "pasted", item.transcript_lang ?? undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not refresh metadata.");
    } finally {
      setBusy("");
    }
  };

  const preview = transcript.length > 700 && !expanded ? `${transcript.slice(0, 700)}...` : transcript;

  return (
    <Stack spacing={1.8}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
        <Chip size="small" color={copy.tone} label={copy.label} sx={{ fontWeight: 700 }} />
        {words > 0 && <Chip size="small" variant="outlined" label={`${words.toLocaleString()} words`} />}
        {item.transcript_lang && <Chip size="small" variant="outlined" label={item.transcript_lang.toUpperCase()} />}
      </Box>

      {transcript ? (
        <>
          <Typography sx={{ fontSize: 14, lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{preview}</Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {transcript.length > 700 && (
              <Button size="small" color="inherit" onClick={() => setExpanded((v) => !v)} endIcon={expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}>
                {expanded ? "Show less" : "Show full transcript"}
              </Button>
            )}
            <Button size="small" color="inherit" disabled={busy !== ""} startIcon={<Wand2 size={15} />} onClick={() => void refresh()}>
              {busy === "reanalyze" ? "Refreshing..." : "Refresh metadata from transcript"}
            </Button>
          </Box>
        </>
      ) : (
        <Alert severity={copy.tone === "success" ? "info" : copy.tone} icon={<Sparkles size={18} />} sx={{ borderRadius: "12px" }}>
          {copy.body}
        </Alert>
      )}

      <Box>
        <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: 0.4 }} color="text.secondary">
          {transcript ? "REPLACE TRANSCRIPT" : "ADD A TRANSCRIPT"}
        </Typography>
        <TextField
          multiline
          minRows={3}
          maxRows={10}
          fullWidth
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          placeholder="Paste the transcript here"
          sx={{ mt: 0.8 }}
        />
        <Button
          sx={{ mt: 1 }}
          variant="contained"
          size="small"
          disabled={busy !== "" || pasted.trim().length === 0}
          startIcon={<ClipboardPaste size={15} />}
          onClick={() => void savePasted()}
        >
          {busy === "paste" || (busy === "reanalyze" && pasted) ? "Saving..." : "Save transcript"}
        </Button>
      </Box>

      {isVideo && (
        <Box>
          <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: 0.4 }} color="text.secondary">
            OR TRANSCRIBE AUDIO WITH ELEVENLABS
          </Typography>
          <TextField
            fullWidth
            size="small"
            value={mediaUrl}
            onChange={(e) => setMediaUrl(e.target.value)}
            placeholder="https://.../clip.mp4 or .mp3"
            disabled={configured === false}
            sx={{ mt: 0.8 }}
            helperText={
              configured === false
                ? "Not set up yet: an admin needs to add the ELEVENLABS_API_KEY secret."
                : "YouTube does not expose its audio to servers, so link a file you can access (mp3, mp4, m4a, wav, webm)."
            }
          />
          <Button
            sx={{ mt: 1 }}
            variant="outlined"
            size="small"
            disabled={busy !== "" || configured !== true || mediaUrl.trim().length === 0}
            startIcon={<AudioLines size={15} />}
            onClick={() => void runScribe()}
          >
            {busy === "media" ? "Transcribing..." : "Transcribe"}
          </Button>
        </Box>
      )}

      {error && (
        <Alert severity="error" onClose={() => setError("")} sx={{ borderRadius: "12px" }}>
          {error}
        </Alert>
      )}
      <Collapse in={busy === "reanalyze"}>
        <Typography variant="caption" color="text.secondary">
          Rebuilding summary, key topics and sentiment from the transcript...
        </Typography>
      </Collapse>
    </Stack>
  );
};
