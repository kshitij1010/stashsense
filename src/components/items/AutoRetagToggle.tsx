import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import FormControlLabel from "@mui/material/FormControlLabel";
import Switch from "@mui/material/Switch";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { CheckCircle2, CircleAlert, Wand2 } from "lucide-react";
import { useAutoRetag } from "../../hooks/useAutoRetag";

/**
 * "Retag untagged" switch. When on, opening the library quietly tags a few
 * untagged items with Gemini in the background. The choice is remembered.
 */
export const AutoRetagToggle: React.FC = () => {
  const { enabled, setEnabled, state, waiting } = useAutoRetag();

  const status = (() => {
    switch (state.phase) {
      case "running":
        return (
          <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.7, color: "text.secondary" }}>
            <CircularProgress size={13} thickness={5} />
            <Typography variant="caption">
              Tagging {Math.min(state.done + 1, state.total)} of {state.total}
            </Typography>
          </Box>
        );
      case "done":
        return state.done > 0 ? (
          <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.6, color: "success.main" }}>
            <CheckCircle2 size={14} />
            <Typography variant="caption">
              Tagged {state.done}
              {state.remaining > 0 ? `, ${state.remaining} more next visit` : ""}
            </Typography>
          </Box>
        ) : null;
      case "stopped":
        return (
          <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.6, color: "warning.main" }}>
            <CircleAlert size={14} />
            <Typography variant="caption">{state.reason}</Typography>
          </Box>
        );
      case "idle":
        return waiting === 0 ? (
          <Typography variant="caption" color="text.secondary">
            Everything is tagged
          </Typography>
        ) : null;
      default:
        return null;
    }
  })();

  return (
    <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
      <Tooltip
        title="When you open your library, Gemini quietly tags up to 10 untagged items. Your own tags and notes are never changed."
        arrow
      >
        <FormControlLabel
          sx={{ m: 0, gap: 0.4 }}
          control={
            <Switch
              size="small"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              slotProps={{ input: { "aria-label": "Retag untagged items automatically" } }}
            />
          }
          label={
            <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.6 }}>
              <Wand2 size={15} />
              <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>
                Retag untagged
                {enabled && waiting > 0 && state.phase !== "running" ? ` (${waiting})` : ""}
              </Typography>
            </Box>
          }
        />
      </Tooltip>
      {status}
    </Box>
  );
};
