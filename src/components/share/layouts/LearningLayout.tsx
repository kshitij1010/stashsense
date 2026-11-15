import { useMemo } from "react";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Typography from "@mui/material/Typography";
import { useNotification } from "@refinedev/core";
import { BookOpen, CheckCircle2, Circle, Loader } from "lucide-react";
import { EntryCover, EntryMeta } from "../EntryBits";
import { PlatformBadge } from "../../ui/PlatformBadge";
import { TagChip } from "../../ui/TagChip";
import { ShareError, canEdit, updateEntry } from "../../../lib/share";
import { LEARNING_STATUSES } from "../../../lib/collectionKinds";
import { byScore, type LayoutProps } from "./types";
import type { CollectionEntry } from "../../../lib/types";

const COLUMNS: Array<{ value: string; label: string; icon: React.ReactElement; color: string }> = [
  { value: "to-read", label: "To read", icon: <Circle size={15} />, color: "#0EA5E9" },
  { value: "reading", label: "In progress", icon: <Loader size={15} />, color: "#F59E0B" },
  { value: "done", label: "Done", icon: <CheckCircle2 size={15} />, color: "#10B981" },
];

/**
 * Learning layout: a three-column reading board (To read, In progress, Done) with a
 * progress bar and a topic summary. Editors move a resource between columns with the
 * status picker on its card. Columns stack on a phone.
 */
export const LearningLayout: React.FC<LayoutProps> = ({ entries, role, onOpen, onChanged }) => {
  const { open: notify } = useNotification();
  const editor = canEdit(role);

  const grouped = useMemo(() => {
    const map: Record<string, CollectionEntry[]> = { "to-read": [], reading: [], done: [] };
    for (const e of entries) {
      const key = e.status && map[e.status] ? e.status : "to-read";
      map[key].push(e);
    }
    for (const k of Object.keys(map)) map[k].sort(byScore);
    return map;
  }, [entries]);

  const topics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entries) for (const t of e.topics ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [entries]);

  const total = entries.length;
  const done = grouped.done.length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  const move = async (e: CollectionEntry, status: string) => {
    try {
      await updateEntry(e.id, { status });
      onChanged();
    } catch (err) {
      notify?.({ type: "error", message: "Could not move it", description: err instanceof ShareError ? err.message : undefined });
    }
  };

  return (
    <Box>
      <Card sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
          <BookOpen size={22} color="#10B981" />
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.6 }}>
              <Typography sx={{ fontWeight: 700 }}>{done} of {total} finished</Typography>
              <Typography variant="body2" color="text.secondary">{pct}%</Typography>
            </Box>
            <LinearProgress variant="determinate" value={pct} sx={{ height: 8, borderRadius: 8, "& .MuiLinearProgress-bar": { background: "linear-gradient(90deg,#10B981,#0EA5E9)" } }} />
          </Box>
        </Box>
        {topics.length > 0 && (
          <Box sx={{ display: "flex", gap: 0.7, flexWrap: "wrap", mt: 1.6 }}>
            {topics.map(([t, n]) => <Chip key={t} size="small" label={`${t} (${n})`} sx={{ fontWeight: 600 }} />)}
          </Box>
        )}
      </Card>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" }, gap: 2, alignItems: "start" }}>
        {COLUMNS.map((col) => (
          <Box key={col.value} sx={{ p: 1.4, borderRadius: "18px", bgcolor: "action.hover", minHeight: 120 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.8, mb: 1.2, px: 0.5, color: col.color }}>
              {col.icon}
              <Typography sx={{ fontWeight: 800, fontSize: 14.5, color: "text.primary" }}>{col.label}</Typography>
              <Chip size="small" label={grouped[col.value].length} sx={{ height: 20, fontWeight: 800 }} />
            </Box>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.2 }}>
              {grouped[col.value].map((e, i) => (
                <Card key={e.id} className="ss-fade-in" sx={{ overflow: "hidden", animationDelay: `${Math.min(i, 8) * 40}ms`, transition: "transform .2s ease, box-shadow .2s ease", "&:hover": { transform: "translateY(-2px)", boxShadow: "0 10px 24px rgba(90,50,200,0.14)" } }}>
                  <Box onClick={() => onOpen(e)} sx={{ cursor: "pointer" }}>
                    {e.thumbnail_url && <EntryCover entry={e} height={96} color={col.color} />}
                  </Box>
                  <Box sx={{ p: 1.5 }}>
                    <Box sx={{ display: "flex", gap: 0.8, alignItems: "center", mb: 0.6, flexWrap: "wrap" }}>
                      {e.platform && e.platform !== "web" && <PlatformBadge platform={e.platform} />}
                    </Box>
                    <Typography onClick={() => onOpen(e)} sx={{ fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 15, lineHeight: 1.3, cursor: "pointer" }}>
                      {e.title || "Untitled"}
                    </Typography>
                    {e.topics && e.topics.length > 0 && (
                      <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mt: 0.8 }}>
                        {e.topics.slice(0, 3).map((t) => <TagChip key={t} label={t} prefix="" />)}
                      </Box>
                    )}
                    {editor && (
                      <Select
                        size="small"
                        fullWidth
                        value={e.status && grouped[e.status] ? e.status : "to-read"}
                        onChange={(ev) => void move(e, ev.target.value as string)}
                        sx={{ mt: 1.2, fontSize: 13 }}
                        inputProps={{ "aria-label": `Status for ${e.title ?? "resource"}` }}
                      >
                        {LEARNING_STATUSES.map((s) => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
                      </Select>
                    )}
                    <EntryMeta entry={e} dense />
                  </Box>
                </Card>
              ))}
              {grouped[col.value].length === 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center", py: 2 }}>Nothing here yet</Typography>
              )}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
};
