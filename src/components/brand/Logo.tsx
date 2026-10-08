import { useId } from "react";

/**
 * StashSense logo: a bookmark whose lower notch is carved into a
 * four-point spark, filled with the violet-to-amber brand gradient.
 * Pure inline SVG so it works in the header, sign-in screen and favicon.
 */
export const BRAND_VIOLET = "#7C3AED";
export const BRAND_AMBER = "#F59E0B";
export const BRAND_GRADIENT = `linear-gradient(135deg, ${BRAND_VIOLET} 0%, #C026D3 52%, ${BRAND_AMBER} 100%)`;

interface LogoMarkProps {
  size?: number;
  className?: string;
}

export const LogoMark: React.FC<LogoMarkProps> = ({ size = 32, className }) => {
  const uid = useId().replace(/:/g, "");
  const gid = `ss-grad-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="StashSense"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={gid} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={BRAND_VIOLET} />
          <stop offset="0.55" stopColor="#C026D3" />
          <stop offset="1" stopColor={BRAND_AMBER} />
        </linearGradient>
      </defs>
      {/* Bookmark body with a V notch */}
      <path
        d="M16 6h32a6 6 0 0 1 6 6v46a2 2 0 0 1-3.2 1.6L32 45.4 13.2 59.6A2 2 0 0 1 10 58V12a6 6 0 0 1 6-6z"
        fill={`url(#${gid})`}
      />
      {/* Spark carved into the bookmark */}
      <path
        d="M32 15c.9 6.6 3.4 9.1 10 10-6.6.9-9.1 3.4-10 10-.9-6.6-3.4-9.1-10-10 6.6-.9 9.1-3.4 10-10z"
        fill="#FFFFFF"
      />
      <circle cx="43.5" cy="16.5" r="2.2" fill="#FFFFFF" opacity="0.85" />
    </svg>
  );
};

interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  color?: string;
}

export const Logo: React.FC<LogoProps> = ({ size = 32, showWordmark = true, color }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: size * 0.3 }}>
    <LogoMark size={size} />
    {showWordmark && (
      <span
        style={{
          fontFamily: "'Quicksand', sans-serif",
          fontWeight: 700,
          fontSize: size * 0.62,
          letterSpacing: "-0.02em",
          color: color ?? "inherit",
          lineHeight: 1,
        }}
      >
        Stash<span style={{ color: BRAND_VIOLET }}>Sense</span>
      </span>
    )}
  </span>
);

/** SVG source used for the favicon (kept in sync with LogoMark). */
export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#7C3AED"/><stop offset="0.55" stop-color="#C026D3"/><stop offset="1" stop-color="#F59E0B"/></linearGradient></defs><path d="M16 6h32a6 6 0 0 1 6 6v46a2 2 0 0 1-3.2 1.6L32 45.4 13.2 59.6A2 2 0 0 1 10 58V12a6 6 0 0 1 6-6z" fill="url(#g)"/><path d="M32 15c.9 6.6 3.4 9.1 10 10-6.6.9-9.1 3.4-10 10-.9-6.6-3.4-9.1-10-10 6.6-.9 9.1-3.4 10-10z" fill="#fff"/><circle cx="43.5" cy="16.5" r="2.2" fill="#fff" opacity=".85"/></svg>`;
