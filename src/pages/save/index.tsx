import { useEffect, useMemo, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useNavigate, useSearchParams } from "react-router";
import { CheckCircle2, Copy, ExternalLink, Sparkles } from "lucide-react";
import { Logo } from "../../components/brand/Logo";
import { PlatformBadge } from "../../components/ui/PlatformBadge";
import { detectPlatformFromUrl } from "../../lib/platforms";
import { useLibrary } from "../../contexts/library";
import { extractLinks, type CaptureInput } from "../../lib/capture";
import type { StashItem } from "../../lib/types";

type Phase = "ready" | "saving" | "saved" | "duplicate" | "error";

/**
 * Landing page for the bookmarklet and for "share to" targets. It reads
 * ?url=, ?title= and ?text= (also ?u= and ?link=), shows what will be saved,
 * lets the reader add a note, and saves in one click. Nothing is saved until
 * the reader confirms, so a crafted link cannot add items on its own.
 */
export const SavePage = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { capture, duplicates } = useLibrary();

  const incoming = useMemo(() => {
    const rawUrl = params.get("url") || params.get("u") || params.get("link") || "";
    const text = params.get("text") || "";
    const title = params.get("title") || "";
    // Share sheets often put the link inside the text field.
    const url = rawUrl || extractLinks(text)[0] || "";
    const cleanText = rawUrl ? text : text.replace(url, "").trim();
    return { url: /^https?:\/\//i.test(url) ? url : "", title, text: cleanText };
  }, [params]);

  const [note, setNote] = useState(incoming.text);
  const [phase, setPhase] = useState<Phase>("ready");
  const [saved, setSaved] = useState<StashItem | null>(null);
  const [error, setError] = useState("");
  const closeTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setNote(incoming.text);
  }, [incoming.text]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const existing = incoming.url ? duplicates.find(incoming.url) : undefined;
  const isPopup = typeof window !== "undefined" && !!window.opener;

  const save = async () => {
    const text = note.trim();
    if (!incoming.url && !text) return;
    // Already saved: go straight to it instead of re-reading the page.
    if (existing && !text) {
      setSaved(existing);
      setPhase("duplicate");
      return;
    }
    setPhase("saving");
    setError("");
    const input: CaptureInput = incoming.url
      ? { id: `save-${Date.now()}`, kind: "link", url: incoming.url, text: text || undefined }
      : { id: `save-${Date.now()}`, kind: "note", text };
    try {
      const out = await capture([input]);
      const item = out[0];
      if (!item) throw new Error("Could not save this. Try again.");
      setSaved(item);
      setPhase(existing && item.id === existing.id ? "duplicate" : "saved");
      if (isPopup) closeTimer.current = window.setTimeout(() => window.close(), 2200);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this. Try again.");
      setPhase("error");
    }
  };

  const platform = detectPlatformFromUrl(incoming.url);
  const empty = !incoming.url && !incoming.text;

  return (
    <Box sx={{ minHeight: "70vh", display: "grid", placeItems: "center", py: 3 }}>
      <Card className="ss-fade-in" sx={{ width: "100%", maxWidth: 520, p: { xs: 2.4, md: 3.2 } }}>
        <Box sx={{ display: "flex", justifyContent: "center", mb: 2 }}>
          <Logo size={34} />
        </Box>

        {empty && phase === "ready" && (
          <Alert severity="info">
            Nothing to save yet. Use the bookmarklet from Settings on any page, or share a link to StashSense.
          </Alert>
        )}

        {(phase === "ready" || phase === "saving" || phase === "error") && !empty && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Typography variant="h6">Save to your library</Typography>
            {incoming.url ? (
              <Box sx={{ display: "flex", gap: 1.2, alignItems: "center", p: 1.2, border: 1, borderColor: "divider", borderRadius: "12px" }}>
                <PlatformBadge platform={platform} iconOnly size="md" />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  {incoming.title && (
                    <Typography sx={{ fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {incoming.title}
                    </Typography>
                  )}
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {incoming.url.replace(/^https?:\/\/(www\.)?/, "")}
                  </Typography>
                </Box>
              </Box>
            ) : (
              <Typography color="text.secondary">This will be saved as a note.</Typography>
            )}

            {existing && (
              <Alert severity="warning" icon={<Copy size={18} />}>
                You already saved this as "{existing.title || "Untitled"}". Saving again opens the existing item.
              </Alert>
            )}

            <TextField
              label={incoming.url ? "Add your own text or note (optional)" : "Note"}
              multiline
              minRows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              helperText={incoming.url ? "Helpful for posts that need a login, where only a small preview is public." : undefined}
            />
            {phase === "error" && <Alert severity="error">{error}</Alert>}
            <Button
              variant="contained"
              size="large"
              onClick={() => void save()}
              disabled={phase === "saving"}
              startIcon={phase === "saving" ? <CircularProgress size={18} color="inherit" /> : <Sparkles size={18} />}
            >
              {phase === "saving" ? "Reading and saving" : existing ? "Open saved item" : "Stash it"}
            </Button>
          </Box>
        )}

        {(phase === "saved" || phase === "duplicate") && saved && (
          <Box sx={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 1.4, alignItems: "center" }} className="ss-fade-in">
            <CheckCircle2 size={44} color="#16A34A" />
            <Typography variant="h6">{phase === "duplicate" ? "Already in your library" : "Saved"}</Typography>
            <Typography color="text.secondary" sx={{ maxWidth: 380 }}>
              {saved.title || "Untitled"}
            </Typography>
            <Box sx={{ display: "flex", gap: 1, mt: 1 }}>
              <Button
                variant="contained"
                startIcon={<ExternalLink size={16} />}
                onClick={() => {
                  if (isPopup && window.opener) {
                    window.close();
                  } else {
                    navigate(`/item/${saved.id}`);
                  }
                }}
              >
                {isPopup ? "Close" : "Open item"}
              </Button>
              {!isPopup && (
                <Button color="inherit" onClick={() => navigate("/")}>
                  Go to library
                </Button>
              )}
            </Box>
            {isPopup && <Typography variant="caption" color="text.secondary">This window closes by itself.</Typography>}
          </Box>
        )}
      </Card>
    </Box>
  );
};
