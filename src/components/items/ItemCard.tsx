import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useNavigate } from "react-router";
import { Archive, ArchiveRestore, Sparkles, Star, Wand2 } from "lucide-react";
import { PlatformBadge } from "../ui/PlatformBadge";
import { TagChip, hashIndex } from "../ui/TagChip";
import { highlightSegments } from "../../lib/semantic";
import { itemImage } from "../../lib/itemImage";
import { parseStructured } from "../../lib/api";
import { platformMeta } from "../../lib/platforms";
import { useLibrary } from "../../contexts/library";
import type { MatchReason, StashItem } from "../../lib/types";

const COVERS = [
  "linear-gradient(135deg,#7C3AED,#C026D3)",
  "linear-gradient(135deg,#F59E0B,#EF4444)",
  "linear-gradient(135deg,#0EA5E9,#7C3AED)",
  "linear-gradient(135deg,#10B981,#0EA5E9)",
  "linear-gradient(135deg,#EC4899,#F59E0B)",
];

const Highlighted: React.FC<{ text: string; terms: string[] }> = ({ text, terms }) => (
  <>
    {highlightSegments(text, terms).map((s, i) =>
      s.hit ? (
        <Box
          key={i}
          component="mark"
          sx={{
            bgcolor: "rgba(245,158,11,0.32)",
            color: "inherit",
            borderRadius: "4px",
            px: "2px",
          }}
        >
          {s.text}
        </Box>
      ) : (
        <span key={i}>{s.text}</span>
      )
    )}
  </>
);

interface Props {
  item: StashItem;
  index?: number;
  reasons?: MatchReason[];
  highlight?: string[];
  onTagClick?: (tag: string) => void;
}

const reasonText = (r: MatchReason): string => {
  if (r.semantic) {
    const via = r.concept ? `about ${r.concept}` : "related";
    return r.terms.length ? `${r.label}: ${r.terms.join(", ")} (${via})` : `Related topic: ${r.concept}`;
  }
  return `${r.label}: ${r.terms.join(", ")}`;
};

export const ItemCard: React.FC<Props> = ({ item, index = 0, reasons, highlight = [], onTagClick }) => {
  const navigate = useNavigate();
  const { patchItem } = useLibrary();
  const [imgFailed, setImgFailed] = useState(false);
  const img = itemImage(item);
  const showImg = !!img && !imgFailed;
  const meta = platformMeta(item.platform);
  const tags = (item.tags?.length ? item.tags : item.suggested_tags ?? []).slice(0, 4);
  const rec = useMemo(() => parseStructured(item.structured), [item.structured]);
  const cover = COVERS[hashIndex(item.id, COVERS.length)];
  const Icon = meta.icon;
  const date = item.created_at ? new Date(item.created_at) : null;

  return (
    <Card
      className="ss-card ss-fade-in"
      onClick={() => navigate(`/item/${item.id}`)}
      sx={{
        cursor: "pointer",
        overflow: "hidden",
        position: "relative",
        animationDelay: `${Math.min(index, 12) * 40}ms`,
        breakInside: "avoid",
        mb: 2,
        transition: "transform .22s cubic-bezier(.2,.8,.2,1), box-shadow .22s ease",
        "&:hover": {
          transform: "translateY(-5px)",
          boxShadow: (t) =>
            t.palette.mode === "dark"
              ? "0 2px 4px rgba(0,0,0,0.4), 0 16px 36px rgba(124,58,237,0.28)"
              : "0 2px 4px rgba(60,40,10,0.06), 0 16px 36px rgba(90,50,200,0.16)",
        },
        "&:hover .ss-actions": { opacity: 1, transform: "translateY(0)" },
        "&:hover .ss-thumb": { transform: "scale(1.04)" },
      }}
    >
      <Box sx={{ position: "relative", overflow: "hidden" }}>
        {showImg ? (
          <Box
            component="img"
            className="ss-thumb"
            src={img!}
            alt={item.title ?? ""}
            loading="lazy"
            onError={() => setImgFailed(true)}
            sx={{
              width: "100%",
              display: "block",
              maxHeight: 340,
              minHeight: 130,
              objectFit: "cover",
              transition: "transform .5s cubic-bezier(.2,.8,.2,1)",
              bgcolor: "action.hover",
            }}
          />
        ) : (
          <Box
            className="ss-thumb"
            sx={{
              background: item.kind === "note" ? cover : meta.bg,
              minHeight: item.kind === "note" ? 150 : 130,
              p: 2.2,
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
              color: "#fff",
              position: "relative",
              transition: "transform .5s cubic-bezier(.2,.8,.2,1)",
            }}
          >
            <Icon size={56} strokeWidth={1.4} style={{ position: "absolute", top: 14, right: 14, opacity: 0.25 }} />
            {item.kind === "note" && (
              <Typography
                sx={{
                  fontFamily: "'Quicksand', sans-serif",
                  fontWeight: 700,
                  fontSize: 15,
                  lineHeight: 1.35,
                  display: "-webkit-box",
                  WebkitLineClamp: 5,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                  textShadow: "0 1px 6px rgba(0,0,0,0.2)",
                }}
              >
                {(item.user_text || item.summary || item.title || "").slice(0, 220)}
              </Typography>
            )}
          </Box>
        )}
        <Box sx={{ position: "absolute", top: 10, left: 10 }}>
          <PlatformBadge platform={item.platform} />
        </Box>
        <Box
          className="ss-actions"
          sx={{
            position: "absolute",
            top: 8,
            right: 8,
            display: "flex",
            gap: 0.5,
            opacity: { xs: 1, md: 0 },
            transform: { md: "translateY(-4px)" },
            transition: "opacity .2s ease, transform .2s ease",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <Tooltip title={item.is_favorite ? "Remove from favorites" : "Add to favorites"}>
            <IconButton
              size="small"
              onClick={() => void patchItem(item.id, { is_favorite: !item.is_favorite })}
              sx={{ bgcolor: "rgba(255,255,255,0.92)", color: item.is_favorite ? "#F59E0B" : "#1F1B2E", "&:hover": { bgcolor: "#fff" } }}
            >
              <Star size={16} fill={item.is_favorite ? "#F59E0B" : "none"} />
            </IconButton>
          </Tooltip>
          <Tooltip title={item.is_archived ? "Restore from archive" : "Archive"}>
            <IconButton
              size="small"
              onClick={() => void patchItem(item.id, { is_archived: !item.is_archived })}
              sx={{ bgcolor: "rgba(255,255,255,0.92)", color: "#1F1B2E", "&:hover": { bgcolor: "#fff" } }}
            >
              {item.is_archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
            </IconButton>
          </Tooltip>
        </Box>
        {item.is_favorite && (
          <Box sx={{ position: "absolute", bottom: 8, right: 10, color: "#F59E0B", filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.4))" }}>
            <Star size={18} fill="#F59E0B" />
          </Box>
        )}
      </Box>

      <Box sx={{ p: 1.8 }}>
        <Typography
          sx={{
            fontFamily: "'Quicksand', sans-serif",
            fontWeight: 700,
            fontSize: 15.5,
            lineHeight: 1.3,
            display: "-webkit-box",
            WebkitLineClamp: 3,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          <Highlighted text={item.title || "Untitled"} terms={highlight} />
        </Typography>

        {item.summary && item.kind !== "note" && (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{
              mt: 0.6,
              fontSize: 12.8,
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            <Highlighted text={item.summary} terms={highlight} />
          </Typography>
        )}

        {rec && (rec.category || rec.confidence === "low" || rec.key_points[0]) && (
          <Box sx={{ mt: 0.9 }}>
            {rec.key_points[0] && item.kind !== "note" && (
              <Typography
                variant="caption"
                sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", color: "text.secondary", lineHeight: 1.4 }}
              >
                <b>Key point:</b> {rec.key_points[0]}
              </Typography>
            )}
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.7, mt: 0.6, flexWrap: "wrap" }}>
              {rec.category && (
                <Typography variant="caption" sx={{ fontWeight: 800, color: "primary.main" }}>{rec.category}</Typography>
              )}
              {rec.metrics?.likes && (
                <Typography variant="caption" color="text.secondary">{rec.metrics.likes} likes</Typography>
              )}
              {rec.confidence === "low" && (
                <Typography variant="caption" sx={{ fontWeight: 700, color: "warning.main" }}>Limited read</Typography>
              )}
            </Box>
          </Box>
        )}

        {tags.length > 0 && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 1.1 }}>
            {tags.map((t) => (
              <TagChip
                key={t}
                label={t}
                onClick={onTagClick ? () => onTagClick(t) : undefined}
              />
            ))}
          </Box>
        )}

        {reasons && reasons.length > 0 && (
          <Box
            sx={{
              mt: 1.2,
              p: 1,
              borderRadius: "10px",
              background: (t) =>
                t.palette.mode === "dark" ? "rgba(124,58,237,0.16)" : "linear-gradient(135deg,rgba(124,58,237,0.07),rgba(245,158,11,0.09))",
              display: "flex",
              flexDirection: "column",
              gap: 0.4,
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, color: "primary.main", fontWeight: 700, fontSize: 11 }}>
              <Sparkles size={12} /> WHY IT MATCHED
            </Box>
            {reasons.slice(0, 3).map((r, i) => (
              <Typography key={i} sx={{ fontSize: 11.8, display: "flex", gap: 0.6, alignItems: "flex-start", color: "text.secondary" }}>
                {r.semantic ? (
                  <Wand2 size={12} style={{ marginTop: 2, flexShrink: 0 }} />
                ) : (
                  <Box component="span" sx={{ display: "inline-block", width: 12, flexShrink: 0 }} />
                )}
                <span>{reasonText(r)}</span>
              </Typography>
            ))}
          </Box>
        )}

        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mt: 1.2, color: "text.secondary", fontSize: 11.5 }}>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "62%" }}>
            {item.author || meta.label}
          </span>
          <span>{date ? date.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""}</span>
        </Box>
      </Box>
    </Card>
  );
};
