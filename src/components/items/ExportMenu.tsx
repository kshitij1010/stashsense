import { useState } from "react";
import Button from "@mui/material/Button";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { useNotification } from "@refinedev/core";
import { downloadText, exportStamp, toCsv, toMarkdown } from "../../lib/exporters";
import type { StashItem } from "../../lib/types";

interface Props {
  /** exactly the items currently shown (after search, filters and scope) */
  items: StashItem[];
  label?: string;
  filtered?: boolean;
}

export const ExportMenu: React.FC<Props> = ({ items, label = "library", filtered }) => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { open } = useNotification();
  const disabled = items.length === 0;
  const base = `stashsense-${label}-${exportStamp()}`;

  const run = (kind: "csv" | "md") => {
    setAnchor(null);
    try {
      if (kind === "csv") downloadText(`${base}.csv`, toCsv(items), "text/csv");
      else downloadText(`${base}.md`, toMarkdown(items, { title: `StashSense ${label}` }), "text/markdown");
      open?.({
        type: "success",
        message: `Exported ${items.length} item${items.length === 1 ? "" : "s"}`,
        description: kind === "csv" ? "A spreadsheet file was downloaded." : "A Markdown file was downloaded.",
      });
    } catch (e) {
      open?.({ type: "error", message: "Export failed", description: e instanceof Error ? e.message : "Try again." });
    }
  };

  return (
    <>
      <Button
        size="small"
        variant="outlined"
        startIcon={<Download size={15} />}
        disabled={disabled}
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-haspopup="menu"
      >
        Export{filtered ? " results" : ""} ({items.length})
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => run("csv")}>
          <ListItemIcon><FileSpreadsheet size={17} /></ListItemIcon>
          <ListItemText primary="CSV" secondary="Opens in Excel or Sheets" />
        </MenuItem>
        <MenuItem onClick={() => run("md")}>
          <ListItemIcon><FileText size={17} /></ListItemIcon>
          <ListItemText primary="Markdown" secondary="Notion, Obsidian, docs" />
        </MenuItem>
      </Menu>
    </>
  );
};
