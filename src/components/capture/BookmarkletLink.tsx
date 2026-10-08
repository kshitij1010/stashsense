import { useEffect, useRef } from "react";
import Box from "@mui/material/Box";

interface Props {
  /** the full `javascript:` URL */
  href: string;
  label: string;
  onClickHint: () => void;
}

/**
 * Renders a draggable anchor whose href is a `javascript:` URL.
 *
 * React blocks `javascript:` hrefs on any element it renders: it replaces the
 * value with code that throws, which makes a dragged bookmark do nothing. So the
 * anchor is created with the DOM API and mounted into a React-owned container,
 * and React never reconciles (or rewrites) its href.
 */
export const BookmarkletLink: React.FC<Props> = ({ href, label, onClickHint }) => {
  const host = useRef<HTMLSpanElement | null>(null);
  const hint = useRef(onClickHint);
  hint.current = onClickHint;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const a = document.createElement("a");
    a.setAttribute("href", href);
    a.setAttribute("draggable", "true");
    a.setAttribute("data-stash-bookmarklet", "true");
    a.setAttribute("title", "Drag me to your bookmarks bar");
    a.textContent = label;
    Object.assign(a.style, {
      display: "inline-flex",
      alignItems: "center",
      padding: "7px 16px",
      borderRadius: "999px",
      color: "#fff",
      fontWeight: "700",
      fontSize: "14px",
      textDecoration: "none",
      cursor: "grab",
      background: "linear-gradient(135deg,#7C3AED,#C026D3 60%,#F59E0B)",
    });
    // A plain click on the page itself must not run the bookmarklet (it would try to
    // open /save for this very page); it explains how to use it instead.
    a.addEventListener("click", (e) => {
      e.preventDefault();
      hint.current();
    });
    el.replaceChildren(a);
    return () => {
      el.replaceChildren();
    };
  }, [href, label]);

  return <Box component="span" ref={host} sx={{ display: "inline-flex" }} />;
};
