import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useNavigate } from "react-router";
import { AlertCircle, CheckCircle2, Copy, FileText, ImagePlus, Link2, ListPlus, Sparkles, X } from "lucide-react";
import { useLibrary } from "../../contexts/library";
import { parsePasted, type CaptureInput } from "../../lib/capture";
import { PlatformBadge } from "../ui/PlatformBadge";
import { detectPlatformFromUrl } from "../../lib/platforms";
import { LogoMark } from "../brand/Logo";

interface Draft {
  id: string;
  kind: "link" | "note" | "image";
  value: string;
  extra?: string;
  file?: File;
  preview?: string;
}

let counter = 0;
const uid = () => `cap-${Date.now()}-${counter++}`;

const draftsFromText = (raw: string): Draft[] =>
  parsePasted(raw).map((p) => ({ id: uid(), kind: p.kind, value: p.value, extra: p.extra }));

export const QuickAddDialog: React.FC = () => {
  const { quickAddOpen, quickAddSeed, closeQuickAdd, capture, queue, clearQueue, duplicates } = useLibrary();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [dragging, setDragging] = useState(false);
  const [running, setRunning] = useState(false);
  const [runIds, setRunIds] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (quickAddOpen) {
      setText(quickAddSeed);
      setDrafts([]);
      setRunning(false);
      setRunIds([]);
    }
  }, [quickAddOpen, quickAddSeed]);

  const addFiles = useCallback((files: FileList | File[]) => {
    const imgs = [...files].filter((f) => f.type.startsWith("image/"));
    if (!imgs.length) return;
    setDrafts((d) => [
      ...d,
      ...imgs.map<Draft>((file) => ({
        id: uid(),
        kind: "image",
        value: file.name,
        file,
        preview: URL.createObjectURL(file),
      })),
    ]);
  }, []);

  const pending = useMemo(() => (text.trim() ? draftsFromText(text) : []), [text]);
  const all = useMemo(() => [...drafts, ...pending], [drafts, pending]);

  const onPaste = (e: React.ClipboardEvent) => {
    const files = [...(e.clipboardData?.files ?? [])];
    if (files.some((f) => f.type.startsWith("image/"))) {
      e.preventDefault();
      addFiles(files);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
    const dropped = e.dataTransfer.getData("text/plain");
    if (dropped && !e.dataTransfer.files?.length) setText((t) => (t ? `${t}\n${dropped}` : dropped));
  };

  const removeDraft = (id: string) => setDrafts((d) => d.filter((x) => x.id !== id));

  const submit = async () => {
    if (!all.length || running) return;
    const inputs: CaptureInput[] = all.map((d) =>
      d.kind === "image"
        ? { id: d.id, kind: "image", file: d.file!, text: text.trim() && all.length === 1 ? text.trim() : undefined }
        : d.kind === "link"
        ? { id: d.id, kind: "link", url: d.value, text: d.extra }
        : { id: d.id, kind: "note", text: d.value }
    );
    // ids of items that already existed before this run, so a re-pasted link
    // shows the "already saved" card instead of jumping to the item
    const dupeIds = new Set<string>();
    for (const i of inputs) {
      if (i.kind !== "link") continue;
      const hit = duplicates.find(i.url);
      if (hit) dupeIds.add(hit.id);
    }
    setRunning(true);
    setRunIds(inputs.map((i) => i.id));
    const saved = await capture(inputs);
    setRunning(false);
    setText("");
    setDrafts([]);
    const dupeOnly = inputs.length === 1 && saved.length === 1 && !!saved[0].id && dupeIds.has(saved[0].id);
    if (saved.length === 1 && inputs.length === 1 && !dupeOnly) {
      closeQuickAdd();
      navigate(`/item/${saved[0].id}`);
    }
  };

  const runQueue = queue.filter((q) => runIds.includes(q.id));
  const finished = runIds.length > 0 && !running;
  const failed = runQueue.filter((q) => q.progress.stage === "error").length;

  const close = () => {
    if (running) return;
    clearQueue();
    closeQuickAdd();
  };

  return (
    <Dialog
      open={quickAddOpen}
      onClose={close}
      fullScreen={fullScreen}
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { sx: { overflow: "hidden" } } }}
    >
      <Box
        sx={{
          px: 3,
          py: 2.2,
          background: "linear-gradient(135deg,#7C3AED 0%,#C026D3 55%,#F59E0B 130%)",
          color: "#fff",
          display: "flex",
          alignItems: "center",
          gap: 1.5,
        }}
      >
        <Box sx={{ bgcolor: "#fff", borderRadius: "12px", p: 0.7, display: "flex" }}>
          <LogoMark size={26} />
        </Box>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h6" sx={{ lineHeight: 1.2 }}>
            Stash something
          </Typography>
          <Typography sx={{ fontSize: 12.5, opacity: 0.9 }}>
            Links, screenshots or notes. Add as many as you like.
          </Typography>
        </Box>
        <IconButton onClick={close} sx={{ color: "#fff" }} aria-label="Close">
          <X size={20} />
        </IconButton>
      </Box>

      <Box
        sx={{ p: 3 }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        {runIds.length === 0 && (
          <>
            <TextField
              autoFocus
              multiline
              minRows={4}
              maxRows={10}
              fullWidth
              value={text}
              onChange={(e) => setText(e.target.value)}
              onPaste={onPaste}
              placeholder={"Paste links (one per line), type a note, or drop screenshots here...\n\nhttps://www.youtube.com/shorts/...\nhttps://www.linkedin.com/posts/..."}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") void submit();
              }}
              sx={{
                "& .MuiOutlinedInput-root": {
                  alignItems: "flex-start",
                  outline: dragging ? "2px dashed #7C3AED" : "none",
                  bgcolor: dragging ? "rgba(124,58,237,0.06)" : undefined,
                },
              }}
            />

            <Box sx={{ display: "flex", gap: 1, mt: 1.5, flexWrap: "wrap", alignItems: "center" }}>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  if (e.target.files) addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <Button
                variant="outlined"
                size="small"
                startIcon={<ImagePlus size={16} />}
                onClick={() => fileRef.current?.click()}
              >
                Add screenshots
              </Button>
              <Button
                variant="text"
                size="small"
                startIcon={<ListPlus size={16} />}
                onClick={() => {
                  closeQuickAdd();
                  navigate("/settings#import");
                }}
              >
                Bulk import
              </Button>
              <Typography variant="caption" color="text.secondary">
                Tip: paste an image straight from your clipboard, or press Ctrl/Cmd + Enter to save.
              </Typography>
            </Box>

            {all.length > 0 && (
              <Box sx={{ mt: 2.5, display: "flex", flexDirection: "column", gap: 1 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 13 }}>
                  {all.length} {all.length === 1 ? "item" : "items"} ready
                </Typography>
                {all.map((d) => (
                  <Box
                    key={d.id}
                    className="ss-fade-in"
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1.3,
                      p: 1,
                      pr: 0.5,
                      border: 1,
                      borderColor: "divider",
                      borderRadius: "12px",
                    }}
                  >
                    {d.kind === "image" && d.preview ? (
                      <Box component="img" src={d.preview} alt="" sx={{ width: 40, height: 40, objectFit: "cover", borderRadius: "8px" }} />
                    ) : d.kind === "link" ? (
                      <PlatformBadge platform={detectPlatformFromUrl(d.value)} iconOnly size="md" />
                    ) : (
                      <Box sx={{ width: 40, height: 40, borderRadius: "8px", bgcolor: "action.hover", display: "grid", placeItems: "center" }}>
                        <FileText size={18} />
                      </Box>
                    )}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontSize: 13.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {d.value.replace(/^https?:\/\/(www\.)?/, "")}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {d.kind === "link" ? "Link" : d.kind === "image" ? "Image: text will be read automatically" : "Note"}
                        {d.extra ? " + your text" : ""}
                      </Typography>
                    </Box>
                    {d.kind === "image" && (
                      <IconButton size="small" onClick={() => removeDraft(d.id)} aria-label="Remove">
                        <X size={16} />
                      </IconButton>
                    )}
                  </Box>
                ))}
              </Box>
            )}

            <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 3 }}>
              <Button onClick={close} color="inherit">
                Cancel
              </Button>
              <Button variant="contained" disabled={!all.length} onClick={() => void submit()} startIcon={<Sparkles size={16} />}>
                Stash {all.length > 1 ? `${all.length} items` : "it"}
              </Button>
            </Box>
          </>
        )}

        {runIds.length > 0 && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.3 }}>
            {runQueue.map((q) => {
              const dupe = q.progress.stage === "duplicate";
              const done = q.progress.stage === "done" || dupe;
              const err = q.progress.stage === "error";
              const existing = q.progress.existing;
              return (
                <Box key={q.id} sx={{ p: 1.4, border: 1, borderColor: err ? "error.main" : dupe ? "warning.main" : "divider", borderRadius: "12px" }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    {dupe ? (
                      <Copy size={18} color="#D97706" />
                    ) : done ? (
                      <CheckCircle2 size={18} color="#16A34A" />
                    ) : err ? (
                      <AlertCircle size={18} color="#DC2626" />
                    ) : (
                      <Link2 size={18} />
                    )}
                    <Typography sx={{ flex: 1, fontSize: 13.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {q.label}
                    </Typography>
                    <Typography variant="caption" color={err ? "error" : dupe ? "warning.main" : "text.secondary"}>
                      {err ? q.progress.error : q.progress.label}
                    </Typography>
                  </Box>
                  {dupe && existing && (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 0.8, flexWrap: "wrap" }}>
                      <Typography sx={{ fontSize: 12.5, color: "text.secondary", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        Saved as "{existing.title || "Untitled"}"
                      </Typography>
                      <Button
                        size="small"
                        onClick={() => {
                          closeQuickAdd();
                          navigate(`/item/${existing.id}`);
                        }}
                      >
                        Open it
                      </Button>
                    </Box>
                  )}
                  {!done && !err && (
                    <LinearProgress variant="determinate" value={q.progress.pct} sx={{ mt: 1, height: 6, borderRadius: 3 }} />
                  )}
                </Box>
              );
            })}
            {finished && (
              <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 1.5 }}>
                {failed === 0 && (
                  <Typography sx={{ alignSelf: "center", mr: "auto", fontWeight: 700, color: "success.main" }}>
                    All saved
                  </Typography>
                )}
                <Button variant="contained" onClick={close}>
                  Done
                </Button>
              </Box>
            )}
          </Box>
        )}
      </Box>
    </Dialog>
  );
};
