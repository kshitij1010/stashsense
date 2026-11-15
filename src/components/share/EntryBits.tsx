import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Flame, MessageCircle, ThumbsUp } from "lucide-react";
import { PersonAvatar } from "./ShareDialog";
import { REACTIONS } from "../../lib/share";
import type { CollectionEntry } from "../../lib/types";

/** Compact "who added it + votes + comments + reactions" strip used on every typed card. */
export const EntryMeta: React.FC<{ entry: CollectionEntry; dense?: boolean }> = ({ entry, dense }) => {
  const topReaction = REACTIONS.filter((r) => (entry.reactions[r.value] ?? 0) > 0)
    .sort((a, b) => (entry.reactions[b.value] ?? 0) - (entry.reactions[a.value] ?? 0))
    .slice(0, 3);
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mt: dense ? 0.6 : 1 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.7, minWidth: 0 }} title={`Added by ${entry.added_by_name}`}>
        <PersonAvatar name={entry.added_by_name} size={20} />
        <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 110 }}>
          {entry.added_by_name}
        </Typography>
      </Box>
      <Box sx={{ flex: 1 }} />
      {entry.score !== 0 && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.4, color: entry.score > 0 ? "primary.main" : "text.secondary" }} title="Vote score">
          <ThumbsUp size={13} />
          <Typography variant="caption" sx={{ fontWeight: 800 }}>{entry.score > 0 ? `+${entry.score}` : entry.score}</Typography>
        </Box>
      )}
      {topReaction.length > 0 && (
        <Typography variant="caption" sx={{ display: "flex", alignItems: "center", gap: 0.3 }} title="Reactions">
          {topReaction.map((r) => r.emoji).join("")}
          <b>{topReaction.reduce((n, r) => n + (entry.reactions[r.value] ?? 0), 0)}</b>
        </Typography>
      )}
      {entry.comment_count > 0 && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.4, color: "text.secondary" }} title="Comments">
          <MessageCircle size={13} />
          <Typography variant="caption" sx={{ fontWeight: 700 }}>{entry.comment_count}</Typography>
        </Box>
      )}
    </Box>
  );
};

/** Gradient tile used when an entry has no thumbnail. */
export const EntryCover: React.FC<{ entry: CollectionEntry; height?: number; color?: string; icon?: React.ReactNode }> = ({ entry, height = 120, color = "#7C3AED", icon }) =>
  entry.thumbnail_url ? (
    <Box
      component="img"
      src={entry.thumbnail_url}
      alt=""
      loading="lazy"
      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
      sx={{ width: "100%", height, objectFit: "cover", display: "block", bgcolor: "action.hover" }}
    />
  ) : (
    <Box sx={{ height, display: "grid", placeItems: "center", color: "#fff", background: `linear-gradient(135deg,${color},#F59E0B)` }}>
      {icon ?? <Flame size={28} />}
    </Box>
  );
