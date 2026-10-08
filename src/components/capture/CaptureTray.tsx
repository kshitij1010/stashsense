import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { CheckCircle2, AlertCircle, Loader2, X } from "lucide-react";
import { useLibrary } from "../../contexts/library";

/**
 * Floating status for captures that are still running after the dialog is
 * closed (e.g. a batch of links being enriched in the background).
 */
export const CaptureTray: React.FC = () => {
  const { queue, clearQueue, quickAddOpen } = useLibrary();
  if (quickAddOpen || queue.length === 0) return null;
  const active = queue.filter(
    (q) => q.progress.stage !== "done" && q.progress.stage !== "error" && q.progress.stage !== "duplicate"
  );
  const done = queue.filter((q) => q.progress.stage === "done").length;
  const dupes = queue.filter((q) => q.progress.stage === "duplicate").length;
  const failed = queue.filter((q) => q.progress.stage === "error");
  const dupeNote = dupes > 0 ? `, ${dupes} already saved` : "";

  return (
    <Paper
      elevation={10}
      className="ss-pop"
      sx={{
        position: "fixed",
        left: { xs: 12, md: 24 },
        bottom: { xs: 76, md: 24 },
        width: { xs: "calc(100% - 24px)", sm: 340 },
        zIndex: 1300,
        p: 1.6,
        borderRadius: "16px",
        border: 1,
        borderColor: "divider",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        {active.length > 0 ? (
          <Loader2 size={18} className="ss-spin" style={{ animation: "ssSpin 1s linear infinite" }} />
        ) : failed.length ? (
          <AlertCircle size={18} color="#DC2626" />
        ) : (
          <CheckCircle2 size={18} color="#16A34A" />
        )}
        <Typography sx={{ flex: 1, fontWeight: 700, fontSize: 14 }}>
          {active.length > 0
            ? `Stashing ${active.length} ${active.length === 1 ? "item" : "items"}...`
            : failed.length
            ? `${done} saved${dupeNote}, ${failed.length} failed`
            : done === 0 && dupes > 0
            ? `Already in your library${dupes > 1 ? ` (${dupes})` : ""}`
            : `${done} ${done === 1 ? "item" : "items"} saved${dupeNote}`}
        </Typography>
        {active.length === 0 && (
          <IconButton size="small" onClick={clearQueue} aria-label="Dismiss">
            <X size={16} />
          </IconButton>
        )}
      </Box>
      {active.slice(0, 3).map((q) => (
        <Box key={q.id} sx={{ mt: 1 }}>
          <Typography sx={{ fontSize: 12, color: "text.secondary", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {q.label} - {q.progress.label}
          </Typography>
          <LinearProgress variant="determinate" value={q.progress.pct} sx={{ mt: 0.4, height: 4, borderRadius: 2 }} />
        </Box>
      ))}
      {failed.map((q) => (
        <Typography key={q.id} sx={{ mt: 0.8, fontSize: 12, color: "error.main" }}>
          {q.label}: {q.progress.error}
        </Typography>
      ))}
    </Paper>
  );
};
