import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useNotification } from "@refinedev/core";
import { CircleAlert, Tags } from "lucide-react";
import { geminiStatus } from "../../lib/api";
import { canAnalyse, retagPatch } from "../../lib/capture";
import { useLibrary } from "../../contexts/library";
import type { StashItem } from "../../lib/types";

/** Re-tag a non-video item: screenshots are looked at again; posts, pages and notes are read from saved text. */
export const ItemRetag: React.FC<{ item: StashItem }> = ({ item }) => {
  const { open } = useNotification();
  const { patchItem } = useLibrary();
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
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

  const isScreenshot = item.kind === "image" && !!item.image_url;
  // a screenshot is looked at directly, so it needs no saved text
  const enough = isScreenshot || canAnalyse(item);

  const run = async () => {
    setError("");
    setBusy(true);
    try {
      const { patch, reason } = await retagPatch(item);
      if (!patch) {
        setError(reason || "Gemini did not return any tags.");
        return;
      }
      await patchItem(item.id, patch);
      open?.({
        type: "success",
        message: "Tags refreshed",
        description: isScreenshot
          ? "Gemini looked at the image and updated the description, text and tags."
          : "Gemini read this item and updated the metadata.",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not refresh tags.");
    } finally {
      setBusy(false);
    }
  };

  if (configured === false) {
    return (
      <Alert severity="info" icon={<CircleAlert size={18} />} sx={{ borderRadius: "12px" }}>
        Smart tagging needs a Google Gemini API key (the <b>GEMINI_API_KEY</b> secret). Until then, tags come from the
        built-in rules.
      </Alert>
    );
  }

  return (
    <Stack spacing={1.4}>
      <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
        {item.ai_status === "tagged" && (
          <Chip size="small" color="success" label={`Tagged by Gemini${item.ai_model ? ` (${item.ai_model})` : ""}`} sx={{ fontWeight: 700 }} />
        )}
        <Button
          size="small"
          variant={item.ai_status === "tagged" ? "outlined" : "contained"}
          startIcon={<Tags size={15} />}
          disabled={busy || configured !== true || !enough}
          onClick={() => void run()}
        >
          {busy
            ? isScreenshot
              ? "Looking..."
              : "Reading..."
            : item.ai_status === "tagged"
            ? "Retag with Gemini"
            : isScreenshot
            ? "Look with Gemini"
            : "Tag with Gemini"}
        </Button>
      </Box>
      {busy && <LinearProgress sx={{ borderRadius: 4 }} />}
      {!enough && (
        <Typography variant="caption" color="text.secondary">
          Add a few lines of notes or text to this item so there is something for Gemini to read.
        </Typography>
      )}
      {error && (
        <Alert severity="error" onClose={() => setError("")} sx={{ borderRadius: "12px" }}>
          {error}
        </Alert>
      )}
    </Stack>
  );
};
