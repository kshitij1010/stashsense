import { useId } from "react";

type Kind = "empty-library" | "no-results" | "empty-collections" | "empty-favorites" | "empty-archive" | "error";

/**
 * Hand-built SVG illustrations for empty states, drawn in the brand palette.
 * Each has a gentle float animation defined in globalStyles.
 */
export const Illustration: React.FC<{ kind: Kind; size?: number }> = ({ kind, size = 200 }) => {
  const uid = useId().replace(/:/g, "");
  const g = `g${uid}`;
  const g2 = `h${uid}`;
  const defs = (
    <defs>
      <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#7C3AED" />
        <stop offset="0.6" stopColor="#C026D3" />
        <stop offset="1" stopColor="#F59E0B" />
      </linearGradient>
      <linearGradient id={g2} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#EDE9FE" />
        <stop offset="1" stopColor="#FEF3C7" />
      </linearGradient>
    </defs>
  );

  const body = (() => {
    switch (kind) {
      case "empty-library":
        return (
          <>
            <circle cx="100" cy="100" r="84" fill={`url(#${g2})`} />
            <g className="ss-float">
              <rect x="52" y="58" width="58" height="76" rx="12" fill="#fff" stroke="#E4DCF7" strokeWidth="2" transform="rotate(-8 81 96)" />
              <rect x="62" y="66" width="38" height="24" rx="6" fill="#EDE9FE" transform="rotate(-8 81 96)" />
              <rect x="62" y="98" width="34" height="5" rx="2.5" fill="#D8CFF2" transform="rotate(-8 81 96)" />
              <rect x="62" y="108" width="24" height="5" rx="2.5" fill="#E9E3F8" transform="rotate(-8 81 96)" />
              <rect x="88" y="50" width="62" height="82" rx="12" fill="#fff" stroke="#F5DDA6" strokeWidth="2" transform="rotate(7 119 91)" />
              <rect x="98" y="60" width="42" height="28" rx="6" fill="#FEF3C7" transform="rotate(7 119 91)" />
              <rect x="98" y="96" width="38" height="5" rx="2.5" fill="#F7E3B0" transform="rotate(7 119 91)" />
              <rect x="98" y="106" width="26" height="5" rx="2.5" fill="#FBEFCB" transform="rotate(7 119 91)" />
            </g>
            <path d="M100 118c1.2 9 4.6 12.4 13.6 13.6-9 1.2-12.4 4.6-13.6 13.6-1.2-9-4.6-12.4-13.6-13.6 9-1.2 12.4-4.6 13.6-13.6z" fill={`url(#${g})`} className="ss-twinkle" />
            <circle cx="152" cy="62" r="4" fill="#F59E0B" className="ss-twinkle" />
            <circle cx="44" cy="120" r="3" fill="#7C3AED" className="ss-twinkle" />
          </>
        );
      case "no-results":
        return (
          <>
            <circle cx="100" cy="100" r="84" fill={`url(#${g2})`} />
            <g className="ss-float">
              <circle cx="92" cy="92" r="34" fill="#fff" stroke={`url(#${g})`} strokeWidth="8" />
              <path d="M117 118l32 32" stroke={`url(#${g})`} strokeWidth="10" strokeLinecap="round" />
              <path d="M78 92h28M92 78v28" stroke="#D8CFF2" strokeWidth="5" strokeLinecap="round" transform="rotate(45 92 92)" />
            </g>
            <circle cx="150" cy="56" r="4" fill="#F59E0B" className="ss-twinkle" />
            <circle cx="46" cy="144" r="3.5" fill="#7C3AED" className="ss-twinkle" />
          </>
        );
      case "empty-collections":
        return (
          <>
            <circle cx="100" cy="100" r="84" fill={`url(#${g2})`} />
            <g className="ss-float">
              <path d="M44 74a10 10 0 0 1 10-10h32l12 14h48a10 10 0 0 1 10 10v50a10 10 0 0 1-10 10H54a10 10 0 0 1-10-10z" fill="#fff" stroke="#E4DCF7" strokeWidth="2" />
              <path d="M44 92h112v42a10 10 0 0 1-10 10H54a10 10 0 0 1-10-10z" fill={`url(#${g})`} opacity="0.92" />
              <path d="M100 104c.8 6 3.3 8.5 9.3 9.3-6 .8-8.5 3.3-9.3 9.3-.8-6-3.3-8.5-9.3-9.3 6-.8 8.5-3.3 9.3-9.3z" fill="#fff" />
            </g>
            <circle cx="156" cy="64" r="4" fill="#F59E0B" className="ss-twinkle" />
          </>
        );
      case "empty-favorites":
        return (
          <>
            <circle cx="100" cy="100" r="84" fill={`url(#${g2})`} />
            <g className="ss-float">
              <path d="M100 52l14.5 29.4 32.5 4.7-23.5 22.9 5.5 32.3L100 126l-29 15.3 5.5-32.3L53 86.1l32.5-4.7z" fill={`url(#${g})`} />
              <path d="M100 76c.9 6.6 3.4 9.1 10 10-6.6.9-9.1 3.4-10 10-.9-6.6-3.4-9.1-10-10 6.6-.9 9.1-3.4 10-10z" fill="#fff" opacity="0.9" />
            </g>
            <circle cx="152" cy="58" r="4" fill="#F59E0B" className="ss-twinkle" />
            <circle cx="48" cy="130" r="3" fill="#7C3AED" className="ss-twinkle" />
          </>
        );
      case "empty-archive":
        return (
          <>
            <circle cx="100" cy="100" r="84" fill={`url(#${g2})`} />
            <g className="ss-float">
              <rect x="48" y="62" width="104" height="30" rx="8" fill="#fff" stroke="#E4DCF7" strokeWidth="2" />
              <path d="M56 92h88v44a10 10 0 0 1-10 10H66a10 10 0 0 1-10-10z" fill="#fff" stroke="#E4DCF7" strokeWidth="2" />
              <rect x="82" y="104" width="36" height="9" rx="4.5" fill={`url(#${g})`} />
            </g>
            <circle cx="150" cy="60" r="4" fill="#F59E0B" className="ss-twinkle" />
          </>
        );
      default:
        return (
          <>
            <circle cx="100" cy="100" r="84" fill="#FEE2E2" />
            <g className="ss-float">
              <path d="M100 56l46 80H54z" fill="#fff" stroke="#FCA5A5" strokeWidth="4" strokeLinejoin="round" />
              <rect x="96" y="82" width="8" height="26" rx="4" fill="#EF4444" />
              <circle cx="100" cy="120" r="5" fill="#EF4444" />
            </g>
          </>
        );
    }
  })();

  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-hidden="true">
      {defs}
      {body}
    </svg>
  );
};
