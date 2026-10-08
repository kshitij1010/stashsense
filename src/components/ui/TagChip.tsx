import Chip from "@mui/material/Chip";
import { useTheme } from "@mui/material/styles";

const PALETTE_LIGHT = [
  { bg: "#EDE9FE", fg: "#5B21B6" },
  { bg: "#FEF3C7", fg: "#92400E" },
  { bg: "#DCFCE7", fg: "#166534" },
  { bg: "#FCE7F3", fg: "#9D174D" },
  { bg: "#E0F2FE", fg: "#075985" },
];
const PALETTE_DARK = [
  { bg: "#3B2A66", fg: "#DDD0FF" },
  { bg: "#4A3A12", fg: "#FCE6A8" },
  { bg: "#173A25", fg: "#BDF0CE" },
  { bg: "#4A1F37", fg: "#FBCFE8" },
  { bg: "#133A52", fg: "#BAE6FD" },
];

export const hashIndex = (s: string, mod: number) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h) % mod;
};

interface Props {
  label: string;
  onClick?: () => void;
  onDelete?: () => void;
  prefix?: string;
  size?: "small" | "medium";
  active?: boolean;
}

/** Deterministic pastel tag chip so a tag always has the same colour. */
export const TagChip: React.FC<Props> = ({ label, onClick, onDelete, prefix = "#", size = "small", active }) => {
  const theme = useTheme();
  const pal = theme.palette.mode === "dark" ? PALETTE_DARK : PALETTE_LIGHT;
  const c = pal[hashIndex(label, pal.length)];
  return (
    <Chip
      size={size}
      label={`${prefix}${label}`}
      onClick={onClick}
      onDelete={onDelete}
      sx={{
        bgcolor: c.bg,
        color: c.fg,
        fontWeight: 700,
        fontSize: size === "small" ? 11.5 : 13,
        height: size === "small" ? 22 : 28,
        outline: active ? `2px solid ${c.fg}` : "none",
        transition: "transform .15s ease, box-shadow .15s ease",
        "&:hover": onClick ? { transform: "translateY(-1px)", bgcolor: c.bg, boxShadow: "0 3px 8px rgba(0,0,0,0.12)" } : {},
        "& .MuiChip-deleteIcon": { color: c.fg, opacity: 0.6 },
      }}
    />
  );
};
