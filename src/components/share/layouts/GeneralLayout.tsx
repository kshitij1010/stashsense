import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";
import { Sparkles } from "lucide-react";
import { MasonryGrid } from "../../items/MasonryGrid";
import { EntryCover, EntryMeta } from "../EntryBits";
import { PlatformBadge } from "../../ui/PlatformBadge";
import { TagChip } from "../../ui/TagChip";
import { byScore, type LayoutProps } from "./types";

/** General layout: the same masonry board as the library, with who-added-it on every card. */
export const GeneralLayout: React.FC<LayoutProps> = ({ entries, color, onOpen }) => {
  const sorted = [...entries].sort(byScore);
  return (
    <MasonryGrid>
      {sorted.map((e, i) => (
        <Card
          key={e.id}
          className="ss-fade-in"
          onClick={() => onOpen(e)}
          sx={{
            breakInside: "avoid",
            mb: 2,
            overflow: "hidden",
            cursor: "pointer",
            animationDelay: `${Math.min(i, 12) * 40}ms`,
            transition: "transform .22s ease, box-shadow .22s ease",
            "&:hover": { transform: "translateY(-4px)", boxShadow: "0 14px 32px rgba(90,50,200,0.18)" },
          }}
        >
          <Box sx={{ position: "relative" }}>
            <EntryCover entry={e} height={e.thumbnail_url ? 170 : 90} color={color} icon={<Sparkles size={26} />} />
            {e.platform && e.platform !== "web" && (
              <Box sx={{ position: "absolute", top: 10, left: 10 }}><PlatformBadge platform={e.platform} /></Box>
            )}
          </Box>
          <Box sx={{ p: 1.8 }}>
            <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 16, lineHeight: 1.3 }}>{e.title || "Untitled"}</Typography>
            {e.summary && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                {e.summary}
              </Typography>
            )}
            {e.tags && e.tags.length > 0 && (
              <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mt: 1 }}>
                {e.tags.slice(0, 3).map((t) => <TagChip key={t} label={t} />)}
              </Box>
            )}
            <EntryMeta entry={e} />
          </Box>
        </Card>
      ))}
    </MasonryGrid>
  );
};
