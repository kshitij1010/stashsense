import Box from "@mui/material/Box";
import { platformMeta } from "../../lib/platforms";

interface Props {
  platform?: string | null;
  size?: "sm" | "md";
  iconOnly?: boolean;
}

/** Brand-coloured pill: YouTube red, Instagram gradient, LinkedIn blue, X black. */
export const PlatformBadge: React.FC<Props> = ({ platform, size = "sm", iconOnly }) => {
  const meta = platformMeta(platform);
  const Icon = meta.icon;
  const px = size === "sm" ? 0.9 : 1.3;
  return (
    <Box
      component="span"
      title={meta.label}
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.6,
        background: meta.bg,
        color: meta.fg,
        borderRadius: 999,
        px: iconOnly ? 0.8 : px,
        py: size === "sm" ? 0.45 : 0.7,
        fontSize: size === "sm" ? 11.5 : 13,
        fontWeight: 700,
        lineHeight: 1,
        boxShadow: "0 2px 8px rgba(0,0,0,0.18)",
        whiteSpace: "nowrap",
      }}
    >
      <Icon size={size === "sm" ? 13 : 16} strokeWidth={2.4} />
      {!iconOnly && meta.label}
    </Box>
  );
};
