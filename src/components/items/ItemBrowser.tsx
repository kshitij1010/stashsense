import { useDeferredValue, useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import { useSearchParams } from "react-router";
import { Plus, Sparkles } from "lucide-react";
import { BulkRetagDialog } from "./BulkRetagDialog";
import { AutoRetagToggle } from "./AutoRetagToggle";
import { useLibrary } from "../../contexts/library";
import { SearchPanel, type SearchState } from "../search/SearchPanel";
import { ItemCard } from "./ItemCard";
import { MasonryGrid } from "./MasonryGrid";
import { EmptyState } from "../ui/EmptyState";
import { ExportMenu } from "./ExportMenu";
import { buildIndex, parseQuery, searchItems } from "../../lib/semantic";
import { EMPTY_FILTERS, type StashItem } from "../../lib/types";

interface Props {
  /** limits the working set (e.g. favorites only) before search/filters apply */
  scope: (i: StashItem) => boolean;
  emptyKind: "empty-library" | "empty-favorites" | "empty-archive";
  emptyTitle: string;
  emptyBody: string;
  header?: React.ReactNode;
  showAddCta?: boolean;
}

const LoadingGrid = () => (
  <MasonryGrid>
    {[210, 300, 180, 260, 230, 320, 200, 280].map((h, i) => (
      <Box key={i} sx={{ breakInside: "avoid", mb: 2 }}>
        <Skeleton variant="rounded" height={h} sx={{ borderRadius: "16px" }} animation="wave" />
      </Box>
    ))}
  </MasonryGrid>
);

export const ItemBrowser: React.FC<Props> = ({ scope, emptyKind, emptyTitle, emptyBody, header, showAddCta }) => {
  const { items, loading, error, openQuickAdd, refresh } = useLibrary();
  const [params, setParams] = useSearchParams();
  const [retagOpen, setRetagOpen] = useState(false);
  const [state, setState] = useState<SearchState>(() => ({
    query: params.get("q") ?? "",
    filters: {
      ...EMPTY_FILTERS,
      tag: params.get("tag") ? [params.get("tag")!] : [],
      platform: params.get("platform") ? [params.get("platform")!] : [],
    },
    sort: params.get("q") ? "relevance" : "added",
  }));

  // keep the URL in sync so results are shareable and back/forward works
  useEffect(() => {
    const next = new URLSearchParams();
    if (state.query) next.set("q", state.query);
    if (state.filters.tag[0]) next.set("tag", state.filters.tag[0]);
    if (state.filters.platform[0]) next.set("platform", state.filters.platform[0]);
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.query, state.filters.tag, state.filters.platform]);

  const scoped = useMemo(() => items.filter(scope), [items, scope]);
  const index = useMemo(() => buildIndex(scoped), [scoped]);

  const deferredQuery = useDeferredValue(state.query);
  const searching = deferredQuery !== state.query;

  const hits = useMemo(
    () => searchItems(index, deferredQuery, state.filters, state.sort),
    [index, deferredQuery, state.filters, state.sort]
  );
  const concepts = useMemo(() => parseQuery(deferredQuery).concepts, [deferredQuery]);

  const isFiltered = !!state.query || Object.values(state.filters).some((v) => (Array.isArray(v) ? v.length : !!v));

  return (
    <Box>
      {header}
      <SearchPanel
        state={state}
        onChange={setState}
        items={scoped}
        resultCount={hits.length}
        searching={searching}
        concepts={concepts}
      />

      {/* kept mounted for the whole library page so a search never interrupts a background run */}
      {emptyKind === "empty-library" && !loading && !error && items.length > 0 && (
        <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 1 }}>
          <AutoRetagToggle />
        </Box>
      )}

      {loading ? (
        <LoadingGrid />
      ) : error ? (
        <EmptyState
          kind="error"
          title="We couldn't load your library"
          body={error}
          action={<Button variant="contained" onClick={() => void refresh()}>Try again</Button>}
        />
      ) : scoped.length === 0 ? (
        <EmptyState
          kind={emptyKind}
          title={emptyTitle}
          body={emptyBody}
          action={
            showAddCta ? (
              <Button variant="contained" size="large" startIcon={<Plus size={18} />} onClick={() => openQuickAdd()}>
                Stash your first item
              </Button>
            ) : undefined
          }
        />
      ) : hits.length === 0 ? (
        <EmptyState
          kind="no-results"
          title={isFiltered ? "Nothing matches that yet" : "Nothing here"}
          body={
            state.query
              ? `No items look related to "${state.query}". Try a broader idea, or clear a filter.`
              : "Try removing a filter to see more of your library."
          }
          action={
            <Button variant="outlined" onClick={() => setState({ query: "", filters: EMPTY_FILTERS, sort: "added" })}>
              Reset search and filters
            </Button>
          }
        />
      ) : (
        <>
        <Box sx={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 1.5, mb: 1.2, flexWrap: "wrap" }}>
          <Button size="small" color="inherit" startIcon={<Sparkles size={15} />} onClick={() => setRetagOpen(true)}>
            Retag {isFiltered ? "results" : "all"} with Gemini
          </Button>
          <ExportMenu
            items={hits.map((h) => h.item)}
            filtered={isFiltered}
            label={emptyKind === "empty-favorites" ? "favorites" : emptyKind === "empty-archive" ? "archive" : "library"}
          />
        </Box>
        <MasonryGrid>
          {hits.map((h, i) => (
            <ItemCard
              key={h.item.id}
              item={h.item}
              index={i}
              reasons={state.query ? h.reasons : undefined}
              highlight={h.highlight}
              onTagClick={(t) =>
                setState((s) => ({
                  ...s,
                  filters: { ...s.filters, tag: s.filters.tag.includes(t) ? s.filters.tag : [...s.filters.tag, t] },
                }))
              }
            />
          ))}
        </MasonryGrid>
        </>
      )}
      <BulkRetagDialog
        open={retagOpen}
        onClose={() => setRetagOpen(false)}
        items={hits.map((h) => h.item)}
        scopeLabel={isFiltered ? "these results" : "your library"}
      />
    </Box>
  );
};
