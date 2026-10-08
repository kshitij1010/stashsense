import { useMemo, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { AlertCircle, CheckCircle2, Copy, FileUp, ListPlus, Sparkles, X } from "lucide-react";
import { useLibrary } from "../../contexts/library";
import { extractLinks, type CaptureInput } from "../../lib/capture";
import { partitionUrls } from "../../lib/dedupe";
import { PlatformBadge } from "../ui/PlatformBadge";
import { detectPlatformFromUrl } from "../../lib/platforms";

const MAX_LINKS = 200;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

interface Props {
  open: boolean;
  onClose: () => void;
}

let counter = 0;
const uid = () => `bulk-${Date.now()}-${counter++}`;

export const BulkImportDialog: React.FC<Props> = ({ open, onClose }) => {
  const { capture, duplicates, queue, clearQueue } = useLibrary();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const [text, setText] = useState("");
  const [fileNote, setFileNote] = useState("");
  const [includeDuplicates, setIncludeDuplicates] = useState(false);
  const [running, setRunning] = useState(false);
  const [runIds, setRunIds] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const links = useMemo(() => extractLinks(text), [text]);
  const capped = links.length > MAX_LINKS;
  const usable = useMemo(() => links.slice(0, MAX_LINKS), [links]);
  const parts = useMemo(() => partitionUrls(usable, duplicates), [usable, duplicates]);

  const toSave = includeDuplicates ? [...parts.fresh, ...parts.existing.map((e) => e.url)] : parts.fresh;

  const readFile = async (file: File) => {
    if (file.size > MAX_FILE_BYTES) {
      setFileNote(`${file.name} is larger than 5 MB. Split it and try again.`);
      return;
    }
    const raw = await file.text();
    // For HTML bookmark exports, only href values carry the links we want.
    const hrefs = /<a\s/i.test(raw) ? [...raw.matchAll(/href=["']([^"']+)["']/gi)].map((m) => m[1]).join("\n") : raw;
    setText((t) => (t ? `${t}\n${hrefs}` : hrefs));
    setFileNote(`Read ${file.name}`);
  };

  const onFiles = async (files: FileList | File[]) => {
    for (const f of [...files]) {
      if (/^image\//.test(f.type)) {
        setFileNote("Screenshots can be added from Quick add. Bulk import reads links from text, CSV, Markdown or HTML files.");
        continue;
      }
      try {
        await readFile(f);
      } catch {
        setFileNote(`Could not read ${f.name}`);
      }
    }
  };

  const start = async () => {
    if (!toSave.length || running) return;
    const inputs: CaptureInput[] = toSave.map((url) => ({ id: uid(), kind: "link", url }));
    setRunning(true);
    setRunIds(inputs.map((i) => i.id));
    await capture(inputs, { allowDuplicates: includeDuplicates });
    setRunning(false);
  };

  const reset = () => {
    clearQueue();
    setText("");
    setFileNote("");
    setRunIds([]);
    setRunning(false);
    setIncludeDuplicates(false);
  };

  const close = () => {
    if (running) return;
    reset();
    onClose();
  };

  const run = queue.filter((q) => runIds.includes(q.id));
  const doneCount = run.filter((q) => q.progress.stage === "done").length;
  const dupeCount = run.filter((q) => q.progress.stage === "duplicate").length;
  const failCount = run.filter((q) => q.progress.stage === "error").length;
  const finished = runIds.length > 0 && !running;
  const pct = run.length ? Math.round((run.filter((q) => ["done", "duplicate", "error"].includes(q.progress.stage)).length / run.length) * 100) : 0;

  return (
    <Dialog open={open} onClose={close} fullScreen={fullScreen} fullWidth maxWidth="md" slotProps={{ paper: { sx: { overflow: "hidden" } } }}>
      <Box sx={{ px: 3, py: 2.2, background: "linear-gradient(135deg,#7C3AED 0%,#C026D3 55%,#F59E0B 130%)", color: "#fff", display: "flex", alignItems: "center", gap: 1.5 }}>
        <ListPlus size={24} />
        <Box sx={{ flex: 1 }}>
          <Typography variant="h6" sx={{ lineHeight: 1.2 }}>Bulk import</Typography>
          <Typography sx={{ fontSize: 12.5, opacity: 0.92 }}>Paste a list of links or drop a CSV, Markdown or bookmarks file.</Typography>
        </Box>
        <IconButton onClick={close} sx={{ color: "#fff" }} aria-label="Close" disabled={running}>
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
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) void onFiles(e.dataTransfer.files);
        }}
      >
        {runIds.length === 0 ? (
          <>
            <TextField
              autoFocus
              multiline
              minRows={6}
              maxRows={12}
              fullWidth
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={"https://www.youtube.com/shorts/...\nhttps://www.linkedin.com/posts/...\nhttps://example.com/a-great-article\n\nAny text works. Links are found automatically."}
              sx={{
                "& .MuiOutlinedInput-root": {
                  alignItems: "flex-start",
                  outline: dragging ? "2px dashed #7C3AED" : "none",
                  bgcolor: dragging ? "rgba(124,58,237,0.06)" : undefined,
                },
              }}
            />
            <Box sx={{ display: "flex", gap: 1.2, mt: 1.5, alignItems: "center", flexWrap: "wrap" }}>
              <input
                ref={fileRef}
                type="file"
                hidden
                multiple
                accept=".txt,.csv,.md,.markdown,.html,.htm,.json,text/*"
                onChange={(e) => {
                  if (e.target.files) void onFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <Button variant="outlined" size="small" startIcon={<FileUp size={16} />} onClick={() => fileRef.current?.click()}>
                Choose file
              </Button>
              {fileNote && <Typography variant="caption" color="text.secondary">{fileNote}</Typography>}
            </Box>

            {links.length > 0 && (
              <Box sx={{ mt: 2.5 }} className="ss-fade-in">
                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 1.2 }}>
                  <Chip color="primary" label={`${parts.fresh.length} new`} />
                  {parts.existing.length > 0 && <Chip color="warning" variant="outlined" icon={<Copy size={14} />} label={`${parts.existing.length} already saved`} />}
                  {parts.repeated.length > 0 && <Chip variant="outlined" label={`${parts.repeated.length} repeated in this list`} />}
                </Box>
                {capped && (
                  <Alert severity="info" sx={{ mb: 1.2 }}>
                    Only the first {MAX_LINKS} links are imported at a time. Import the rest in a second batch.
                  </Alert>
                )}
                {parts.existing.length > 0 && (
                  <FormControlLabel
                    control={<Checkbox checked={includeDuplicates} onChange={(e) => setIncludeDuplicates(e.target.checked)} />}
                    label="Save the already-saved links again as new items"
                  />
                )}
                <Box sx={{ maxHeight: 220, overflowY: "auto", display: "flex", flexDirection: "column", gap: 0.8, pr: 0.5 }}>
                  {usable.slice(0, 60).map((u) => {
                    const dupe = parts.existing.some((e) => e.url === u);
                    return (
                      <Box key={u} sx={{ display: "flex", alignItems: "center", gap: 1.1, p: 0.8, border: 1, borderColor: dupe ? "warning.main" : "divider", borderRadius: "10px", opacity: dupe && !includeDuplicates ? 0.6 : 1 }}>
                        <PlatformBadge platform={detectPlatformFromUrl(u)} iconOnly />
                        <Typography sx={{ flex: 1, minWidth: 0, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {u.replace(/^https?:\/\/(www\.)?/, "")}
                        </Typography>
                        {dupe && <Typography variant="caption" color="warning.main">saved</Typography>}
                      </Box>
                    );
                  })}
                  {usable.length > 60 && (
                    <Typography variant="caption" color="text.secondary">and {usable.length - 60} more</Typography>
                  )}
                </Box>
              </Box>
            )}

            <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 3 }}>
              <Button color="inherit" onClick={close}>Cancel</Button>
              <Button variant="contained" disabled={!toSave.length} onClick={() => void start()} startIcon={<Sparkles size={16} />}>
                Import {toSave.length || ""} {toSave.length === 1 ? "link" : "links"}
              </Button>
            </Box>
          </>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.4 }}>
            <Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.6 }}>
                <Typography sx={{ fontWeight: 700 }}>{finished ? "Import finished" : "Importing"}</Typography>
                <Typography variant="body2" color="text.secondary">{pct}%</Typography>
              </Box>
              <LinearProgress variant="determinate" value={pct} sx={{ height: 8, borderRadius: 4 }} />
              <Box sx={{ display: "flex", gap: 1, mt: 1.2, flexWrap: "wrap" }}>
                <Chip size="small" color="success" icon={<CheckCircle2 size={14} />} label={`${doneCount} saved`} />
                {dupeCount > 0 && <Chip size="small" color="warning" icon={<Copy size={14} />} label={`${dupeCount} already saved`} />}
                {failCount > 0 && <Chip size="small" color="error" icon={<AlertCircle size={14} />} label={`${failCount} failed`} />}
              </Box>
            </Box>
            <Box sx={{ maxHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 0.8 }}>
              {run.map((q) => (
                <Box key={q.id} sx={{ display: "flex", alignItems: "center", gap: 1, p: 0.9, border: 1, borderColor: q.progress.stage === "error" ? "error.main" : "divider", borderRadius: "10px" }}>
                  <Typography sx={{ flex: 1, minWidth: 0, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{q.label}</Typography>
                  <Typography variant="caption" color={q.progress.stage === "error" ? "error" : "text.secondary"}>
                    {q.progress.stage === "error" ? q.progress.error : q.progress.label}
                  </Typography>
                </Box>
              ))}
            </Box>
            {finished && (
              <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 1 }}>
                <Button onClick={reset} color="inherit">Import more</Button>
                <Button variant="contained" onClick={close}>Done</Button>
              </Box>
            )}
          </Box>
        )}
      </Box>
    </Dialog>
  );
};
