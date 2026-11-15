import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import {
  AlertCircle,
  Bed,
  BedDouble,
  Calendar,
  Car,
  Clock,
  Link2,
  MapPin,
  Plane,
  PlaneLanding,
  PlaneTakeoff,
  Sparkles,
  Star,
  Users,
  Utensils,
  Wifi,
} from "lucide-react";
import { EntryCover, EntryMeta } from "./EntryBits";
import { PersonAvatar } from "./ShareDialog";
import { TRIP_CATEGORY_COLOR, dateRange, money, prettyDate } from "../../lib/collectionKinds";
import type { CollectionEntry } from "../../lib/types";

export const CATEGORY_ICON: Record<string, React.ReactElement> = {
  Flight: <Plane size={14} />,
  Stay: <Bed size={14} />,
  Transport: <Car size={14} />,
  Activity: <Sparkles size={14} />,
  Food: <Utensils size={14} />,
  Place: <MapPin size={14} />,
  Other: <Link2 size={14} />,
};

const host = (url?: string | null): string => {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

/** One labelled fact with an icon, shown only when there is a value. */
const Fact: React.FC<{ icon: React.ReactNode; children: React.ReactNode }> = ({ icon, children }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: 0.7, color: "text.secondary", minWidth: 0 }}>
    <Box sx={{ display: "flex", flexShrink: 0, opacity: 0.8 }}>{icon}</Box>
    <Typography variant="body2" noWrap sx={{ color: "text.secondary" }}>{children}</Typography>
  </Box>
);

/** Shown when a link could not be read in full, so nobody mistakes a guess for a fact. */
const ExtractNotice: React.FC<{ entry: CollectionEntry }> = ({ entry }) => {
  if (!entry.url || entry.extract_status === "done") return null;
  const failed = entry.extract_status === "failed";
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.6, mt: 0.8, color: failed ? "error.main" : "warning.main" }}>
      <AlertCircle size={13} />
      <Typography variant="caption" sx={{ fontWeight: 700 }}>
        {failed ? "Could not read this link" : "Partly inferred from the link"}
      </Typography>
    </Box>
  );
};

/** The route line of a flight: JFK arrow MIA with times when known. */
const FlightFacts: React.FC<{ e: CollectionEntry }> = ({ e }) => {
  const d = e.details ?? {};
  const route = d.origin && d.destination ? `${d.origin} to ${d.destination}` : "";
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.4, mt: 0.6 }}>
      {route && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.8 }}>
          <PlaneTakeoff size={15} color="#0EA5E9" />
          <Typography sx={{ fontWeight: 800, fontSize: 17, letterSpacing: 0.3 }}>{route}</Typography>
          <PlaneLanding size={15} color="#0EA5E9" />
        </Box>
      )}
      {(d.airline || d.flight_number) && <Fact icon={<Plane size={13} />}>{[d.airline, d.flight_number].filter(Boolean).join(" ")}</Fact>}
      {(d.depart_time || d.arrive_time) && (
        <Fact icon={<Clock size={13} />}>{[d.depart_time && `Departs ${d.depart_time}`, d.arrive_time && `Arrives ${d.arrive_time}`].filter(Boolean).join("  ")}</Fact>
      )}
      {dateRange(e.start_date, e.end_date) && <Fact icon={<Calendar size={13} />}>{dateRange(e.start_date, e.end_date)}</Fact>}
      {d.guests ? <Fact icon={<Users size={13} />}>{d.guests} {d.guests === 1 ? "traveller" : "travellers"}</Fact> : null}
    </Box>
  );
};

const StayFacts: React.FC<{ e: CollectionEntry }> = ({ e }) => {
  const d = e.details ?? {};
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.4, mt: 0.6 }}>
      {(e.place || d.city) && <Fact icon={<MapPin size={13} />}>{[e.place, d.city && !String(e.place ?? "").includes(d.city) ? d.city : ""].filter(Boolean).join(", ")}</Fact>}
      {dateRange(e.start_date, e.end_date, true) && <Fact icon={<Calendar size={13} />}>{dateRange(e.start_date, e.end_date, true)}</Fact>}
      {(d.guests || d.bedrooms) && (
        <Fact icon={<BedDouble size={13} />}>
          {[d.guests ? `${d.guests} ${d.guests === 1 ? "guest" : "guests"}` : "", d.bedrooms ? `${d.bedrooms} ${d.bedrooms === 1 ? "bedroom" : "bedrooms"}` : ""].filter(Boolean).join(" - ")}
        </Fact>
      )}
      {d.rating && <Fact icon={<Star size={13} />}>{d.rating}</Fact>}
      {d.amenities && d.amenities.length > 0 && <Fact icon={<Wifi size={13} />}>{d.amenities.slice(0, 4).join(", ")}</Fact>}
    </Box>
  );
};

const GenericFacts: React.FC<{ e: CollectionEntry }> = ({ e }) => {
  const d = e.details ?? {};
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.4, mt: 0.6 }}>
      {(e.place || d.city) && <Fact icon={<MapPin size={13} />}>{[e.place, d.city].filter(Boolean).join(", ")}</Fact>}
      {dateRange(e.start_date, e.end_date) && <Fact icon={<Calendar size={13} />}>{dateRange(e.start_date, e.end_date)}</Fact>}
      {d.duration && <Fact icon={<Clock size={13} />}>{d.duration}</Fact>}
      {d.cuisine && <Fact icon={<Utensils size={13} />}>{d.cuisine}</Fact>}
      {d.rating && <Fact icon={<Star size={13} />}>{d.rating}</Fact>}
      {e.summary && !e.place && (
        <Typography variant="body2" color="text.secondary" sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          {e.summary}
        </Typography>
      )}
    </Box>
  );
};

interface Props {
  e: CollectionEntry;
  index: number;
  onOpen: () => void;
}

/**
 * A trip entry rendered for what it is. Flights show the route, times and airline;
 * stays show the place, dates and nights, guests and rating; everything else shows
 * place, date, duration or cuisine. Price, provider and who added it are shared by all.
 */
export const TripEntryCard: React.FC<Props> = ({ e, index, onOpen }) => {
  const cat = e.category && TRIP_CATEGORY_COLOR[e.category] ? e.category : "Other";
  const color = TRIP_CATEGORY_COLOR[cat];
  const d = e.details ?? {};
  const provider = d.provider || host(e.url);
  const hasPrice = e.price !== null && e.price !== undefined && !Number.isNaN(Number(e.price));
  const showCover = cat !== "Flight" || !!e.thumbnail_url;

  return (
    <Card
      className="ss-fade-in"
      onClick={onOpen}
      sx={{
        display: "flex",
        cursor: "pointer",
        overflow: "hidden",
        animationDelay: `${Math.min(index, 10) * 40}ms`,
        transition: "transform .2s ease, box-shadow .2s ease",
        "&:hover": { transform: "translateY(-3px)", boxShadow: "0 12px 28px rgba(90,50,200,0.16)" },
      }}
    >
      <Box sx={{ width: 6, bgcolor: color, flexShrink: 0 }} />
      {showCover && (
        <Box sx={{ width: { xs: 84, sm: 112 }, flexShrink: 0 }}>
          <EntryCover entry={e} height={140} color={color} icon={CATEGORY_ICON[cat]} />
        </Box>
      )}
      <Box sx={{ p: 1.6, flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.8, mb: 0.5, flexWrap: "wrap" }}>
          <Chip size="small" icon={CATEGORY_ICON[cat]} label={cat} sx={{ height: 22, fontWeight: 700, bgcolor: `${color}1f`, color, "& .MuiChip-icon": { color } }} />
          {provider && <Chip size="small" variant="outlined" label={provider} sx={{ height: 22, fontWeight: 600 }} />}
          {e.assignee_name && (
            <Chip size="small" avatar={<Box component="span" sx={{ display: "contents" }}><PersonAvatar name={e.assignee_name} size={18} /></Box>} label={e.assignee_name} sx={{ height: 22 }} />
          )}
        </Box>

        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
          <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 700, fontSize: 16, lineHeight: 1.25, flex: 1, minWidth: 0 }}>
            {e.title || "Untitled"}
          </Typography>
          {hasPrice && (
            <Box sx={{ textAlign: "right", flexShrink: 0 }}>
              <Typography sx={{ fontFamily: "'Quicksand'", fontWeight: 800, fontSize: 18, lineHeight: 1.1 }}>{money(e.price, e.currency)}</Typography>
              {d.price_note && <Typography variant="caption" color="text.secondary">{d.price_note}</Typography>}
            </Box>
          )}
        </Box>

        {cat === "Flight" ? <FlightFacts e={e} /> : cat === "Stay" ? <StayFacts e={e} /> : <GenericFacts e={e} />}
        <ExtractNotice entry={e} />

        <Box sx={{ flex: 1 }} />
        <EntryMeta entry={e} dense />
      </Box>
    </Card>
  );
};

/** A line of numbers for the top of a trip: flights, stays, nights and the total cost known so far. */
export const tripTotals = (entries: CollectionEntry[]) => {
  const byCat = new Map<string, number>();
  let total = 0;
  let currency = "";
  let nights = 0;
  let earliest = "";
  let latest = "";
  for (const e of entries) {
    const cat = e.category || "Other";
    byCat.set(cat, (byCat.get(cat) ?? 0) + 1);
    if (e.price !== null && e.price !== undefined && !Number.isNaN(Number(e.price))) {
      total += Number(e.price);
      currency = currency || e.currency || "";
    }
    if (cat === "Stay" && e.start_date && e.end_date) {
      const diff = Math.round((new Date(`${e.end_date}T12:00:00`).getTime() - new Date(`${e.start_date}T12:00:00`).getTime()) / 86400000);
      if (diff > 0) nights += diff;
    }
    if (e.start_date && (!earliest || e.start_date < earliest)) earliest = e.start_date;
    const end = e.end_date || e.start_date;
    if (end && (!latest || end > latest)) latest = end;
  }
  return { byCat, total, currency, nights, earliest, latest, hasDates: !!earliest, label: earliest ? (latest && latest !== earliest ? `${prettyDate(earliest)} to ${prettyDate(latest)}` : prettyDate(earliest)) : "" };
};
