import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";
import { Bookmark, ListPlus } from "lucide-react";
import { useLibrary } from "../../contexts/library";
import { buildBookmarklet } from "../../lib/exporters";
import { BulkImportDialog } from "./BulkImportDialog";
import { ExportMenu } from "../items/ExportMenu";

/** Bookmarklet, bulk import and full-library export, in one place. */
export const CaptureToolsCard: React.FC = () => {
  const { items } = useLibrary();
  const location = useLocation();
  const [bulkOpen, setBulkOpen] = useState(location.hash === "#import");
  const href = useMemo(() => buildBookmarklet(window.location.origin), []);

  // React refuses to render a javascript: URL in an href (it swaps in code that throws),
  // which would make the dragged bookmark useless. Setting the attribute on the DOM node
  // after render keeps a real, draggable anchor with the working bookmarklet.
  const bookmarkRef = useRef<HTMLAnchorElement | null>(null);
  useEffect(() => {
    bookmarkRef.current?.setAttribute("href", href);
  }, [href]);

  // Arriving from Quick add ("Bulk import") opens the importer straight away.
  useEffect(() => {
    if (location.hash === "#import") setBulkOpen(true);
  }, [location.hash]);

  return (
    <Card sx={{ p: { xs: 2.2, md: 3 } }}>
      <Typography variant="h6" sx={{ mb: 0.5 }}>Capture and export tools</Typography>
      <Typography color="text.secondary" sx={{ mb: 2.4 }}>
        Save from any page, import many links at once, or take your library with you.
      </Typography>

      <Box sx={{ display: "grid", gap: 2.4, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr" } }}>
        <Box sx={{ p: 2, border: 1, borderColor: "divider", borderRadius: "14px" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
            <Bookmark size={18} />
            <Typography sx={{ fontWeight: 700 }}>Save from anywhere</Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.6 }}>
            Drag this button to your bookmarks bar. On any page, click it to save the page and any text you selected.
          </Typography>
          {/* A real anchor so it can be dragged to the bookmarks bar. Clicking it here only explains. */}
          <Box
            component="a"
            href={href}
            draggable
            onClick={(e: React.MouseEvent) => {
              e.preventDefault();
              window.alert("Drag this button to your bookmarks bar, then click it while viewing any page.");
            }}
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.8,
              px: 1.8,
              py: 0.9,
              borderRadius: 999,
              color: "#fff",
              fontWeight: 700,
              fontSize: 14,
              textDecoration: "none",
              cursor: "grab",
              background: "linear-gradient(135deg,#7C3AED,#C026D3 60%,#F59E0B)",
              "&:active": { cursor: "grabbing" },
            }}
          >
            <Bookmark size={16} /> Stash it
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.4 }}>
            Or open <b>{window.location.origin}/save?url=...</b> from a share sheet.
          </Typography>
        </Box>

        <Box sx={{ p: 2, border: 1, borderColor: "divider", borderRadius: "14px" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
            <ListPlus size={18} />
            <Typography sx={{ fontWeight: 700 }}>Bulk import</Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.6 }}>
            Paste a list of links or upload a CSV, Markdown or browser bookmarks file. Duplicates are flagged first.
          </Typography>
          <Button variant="contained" size="small" startIcon={<ListPlus size={16} />} onClick={() => setBulkOpen(true)}>
            Import links
          </Button>
        </Box>

        <Box sx={{ p: 2, border: 1, borderColor: "divider", borderRadius: "14px" }}>
          <Typography sx={{ fontWeight: 700, mb: 1 }}>Export everything</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.6 }}>
            Download your whole library with all metadata, tags and notes. You can also export search results from the library.
          </Typography>
          <ExportMenu items={items} label="all-items" />
        </Box>
      </Box>

      <BulkImportDialog open={bulkOpen} onClose={() => setBulkOpen(false)} />
    </Card>
  );
};
