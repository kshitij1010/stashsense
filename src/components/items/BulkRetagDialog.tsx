import { useEffect, useMemo, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useNotification } from "@refinedev/core";
import { CheckCircle2, CircleAlert, MinusCircle, Sparkles } from "lucide-react";
import { geminiStatus } from "../../lib/api";
import { canAnalyse, retagPatch } from "../../lib/capture";
import { useLibrary } from "../../contexts/library";
import type { StashItem } from "../../lib/types";

type Result = { state: "pending" | "running" | "ok" | "skipped" | "failed"; note?: string };

const CONCURRENCY = 2;

interface Props {
  open: boolean;
  onClose: () => void;
  /** items to consider; the dialog filters out what Gemini cannot read */
  items: StashItem[];
  /** shown in the title, e.g. "YouTube videos" or "visible results" */
  scopeLabel: string;
}

/**
 * Re-tag many items with Gemini. YouTube links are watched; everything else is
 * read from its saved text. Runs a couple at a time, can be cancelled, and
 * reports each item so a rate limit or a private video never hides behind a
 * single generic error.
 */
export const BulkRetagDialog: React.FC<Props> = ({ open, onClose, items, scopeLabel }) => {
  const { open: notify } = useNotification();
  const { patchItem } = useLibrary();
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [onlyUntagged, setOnlyUntagged] = useState(true);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [results, setResults] = useState<Record<string, Result>>({});
  const cancelRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setResults({});
    setFinished(false);
    setRunning(false);
    cancelRef.current = false;
    let alive = true;
    void geminiStatus().then((s) => {
      if (alive) setConfigured(!!s.configured);
    });
    return () => {
      alive = false;
    };
  }, [open]);

  const readable = useMemo(
    () => items.filter((i) => (i.platform === "youtube" && !!i.url) || (i.kind === "image" && !!i.image_url) || canAnalyse(i)),
    [items]
  );
  const queue = useMemo(
    () => (onlyUntagged ? readable.filter((i) => i.ai_status !== "tagged") : readable),
    [readable, onlyUntagged]
  );
  const unreadable = items.length - readable.length;

  const counts = useMemo(() => {
    const v = Object.values(results);
    return {
      ok: v.filter((r) => r.state === "ok").length,
      failed: v.filter((r) => r.state === "failed").length,
      skipped: v.filter((r) => r.state === "skipped").length,
      done: v.filter((r) => ["ok", "failed", "skipped"].includes(r.state)).length,
    };
  }, [results]);

  const setOne = (id: string, r: Result) => setResults((prev) => ({ ...prev, [id]: r }));

  const start = async () => {
    cancelRef.current = false;
    setFinished(false);
    setRunning(true);
    const init: Record<string, Result> = {};
    queue.forEach((i) => (init[i.id] = { state: "pending" }));
    setResults(init);

    let stopForConfig = false;
    let rateLimited = false;
    const todo = [...queue];

    const worker = async () => {
      while (!cancelRef.current && !stopForConfig && !rateLimited) {
        const item = todo.shift();
        if (!item) return;
        setOne(item.id, { state: "running" });
        try {
          const { patch, reason, notConfigured } = await retagPatch(item);
          if (notConfigured) {
            stopForConfig = true;
            setOne(item.id, { state: "failed", note: "Gemini is not set up" });
            return;
          }
          if (!patch) {
            const skip = /not enough text/i.test(reason ?? "");
            if (/rate limit|quota/i.test(reason ?? "")) rateLimited = true;
            setOne(item.id, { state: skip ? "skipped" : "failed", note: reason });
            continue;
          }
          await patchItem(item.id, patch);
          setOne(item.id, { state: "ok" });
        } catch (e) {
          setOne(item.id, { state: "failed", note: e instanceof Error ? e.message : "Failed" });
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

    // anything never started because we stopped early is left pending -> mark as skipped
    setResults((prev) => {
      const next = { ...prev };
      for (const [id, r] of Object.entries(next)) if (r.state === "pending") next[id] = { state: "skipped", note: "Not started" };
      return next;
    });
    setRunning(false);
    setFinished(true);
    notify?.({
      type: stopForConfig || rateLimited ? "error" : "success",
      message: stopForConfig
        ? "Gemini is not set up"
        : rateLimited
        ? "Stopped: Gemini rate limit reached"
        : cancelRef.current
        ? "Retagging cancelled"
        : "Retagging finished",
      description: stopForConfig
        ? "Add the GEMINI_API_KEY secret to retag items."
        : rateLimited
        ? "Wait a minute and run it again; items already done are kept."
        : undefined,
    });
  };

  const total = queue.length;
  const pct = total ? Math.round((counts.done / total) * 100) : 0;
  const titleOf = (id: string) => items.find((i) => i.id === id)?.title || "Untitled";

  return (
    <Dialog open={open} onClose={running ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Sparkles size={20} />
        Retag {scopeLabel} with Gemini
      </DialogTitle>
      <DialogContent dividers>
        {configured === false ? (
          <Alert severity="info" icon={<CircleAlert size={18} />} sx={{ borderRadius: "12px" }}>
            Add a Google Gemini API key as the <b>GEMINI_API_KEY</b> secret to use this.
          </Alert>
        ) : (
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              YouTube videos are watched end to end, screenshots are looked at, and posts, pages and notes are read from their saved text.
              Your own tags and notes are never changed, only the generated metadata.
            </Typography>

            {!running && !finished && (
              <>
                <Typography sx={{ fontWeight: 700 }}>
                  {total} {total === 1 ? "item" : "items"} will be retagged
                </Typography>
                {unreadable > 0 && (
                  <Typography variant="caption" color="text.secondary">
                    {unreadable} {unreadable === 1 ? "item has" : "items have"} too little text to analyse and will be skipped.
                  </Typography>
                )}
                <FormControlLabel
                  control={<Checkbox checked={onlyUntagged} onChange={(e) => setOnlyUntagged(e.target.checked)} />}
                  label="Only items Gemini has not tagged yet"
                />
              </>
            )}

            {(running || finished) && (
              <Box>
                <LinearProgress variant="determinate" value={pct} sx={{ borderRadius: 4, height: 8 }} />
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.6, display: "block" }}>
                  {counts.done} of {total} done
                  {counts.failed > 0 ? ` · ${counts.failed} failed` : ""}
                  {counts.skipped > 0 ? ` · ${counts.skipped} skipped` : ""}
                </Typography>
              </Box>
            )}

            {(running || finished) && (
              <Stack spacing={0.6} sx={{ maxHeight: 280, overflowY: "auto" }}>
                {Object.entries(results).map(([id, r]) => (
                  <Box key={id} sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                    <Box sx={{ pt: "2px", color: r.state === "ok" ? "success.main" : r.state === "failed" ? "error.main" : "text.disabled" }}>
                      {r.state === "ok" ? <CheckCircle2 size={16} /> : r.state === "failed" ? <CircleAlert size={16} /> : <MinusCircle size={16} />}
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography noWrap sx={{ fontSize: 13.5, fontWeight: r.state === "running" ? 800 : 500 }}>
                        {titleOf(id)}
                      </Typography>
                      {r.note && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                          {r.note}
                        </Typography>
                      )}
                    </Box>
                  </Box>
                ))}
              </Stack>
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 1.6 }}>
        {running ? (
          <Button color="inherit" onClick={() => (cancelRef.current = true)}>
            Cancel
          </Button>
        ) : (
          <Button color="inherit" onClick={onClose}>
            {finished ? "Close" : "Not now"}
          </Button>
        )}
        {!finished && configured !== false && (
          <Button variant="contained" disabled={running || total === 0 || configured === null} onClick={() => void start()}>
            {running ? "Retagging..." : `Retag ${total}`}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};
