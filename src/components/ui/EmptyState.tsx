import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Illustration } from "./Illustrations";

interface Props {
  kind: Parameters<typeof Illustration>[0]["kind"];
  title: string;
  body: string;
  action?: React.ReactNode;
  compact?: boolean;
}

export const EmptyState: React.FC<Props> = ({ kind, title, body, action, compact }) => (
  <Box
    className="ss-fade-in"
    sx={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      textAlign: "center",
      py: compact ? 4 : { xs: 6, md: 9 },
      px: 2,
      gap: 1.5,
    }}
  >
    <Illustration kind={kind} size={compact ? 150 : 210} />
    <Typography variant="h5" sx={{ mt: 1 }}>
      {title}
    </Typography>
    <Typography color="text.secondary" sx={{ maxWidth: 440 }}>
      {body}
    </Typography>
    {action && <Box sx={{ mt: 1.5 }}>{action}</Box>}
  </Box>
);
