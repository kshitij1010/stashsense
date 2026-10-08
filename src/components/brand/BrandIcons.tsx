import type { CSSProperties } from "react";

/**
 * lucide-react v1 no longer ships third-party brand marks, so these are
 * simplified glyphs drawn to match lucide's 24px grid. They accept the same
 * `size`, `strokeWidth` and `style` props so they can stand in for a LucideIcon.
 */
export interface BrandIconProps {
  size?: number | string;
  strokeWidth?: number;
  style?: CSSProperties;
  className?: string;
  color?: string;
}

const base = (p: BrandIconProps) => ({
  width: p.size ?? 24,
  height: p.size ?? 24,
  viewBox: "0 0 24 24",
  style: p.style,
  className: p.className,
  "aria-hidden": true as const,
});

/** Play button in a rounded rectangle. */
export const YoutubeIcon = (p: BrandIconProps) => (
  <svg {...base(p)} fill="none" stroke={p.color ?? "currentColor"} strokeWidth={p.strokeWidth ?? 2} strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.5" y="5" width="19" height="14" rx="4.2" />
    <path d="M10 9.2l5 2.8-5 2.8z" fill={p.color ?? "currentColor"} />
  </svg>
);

/** Rounded square with lens and flash dot. */
export const InstagramIcon = (p: BrandIconProps) => (
  <svg {...base(p)} fill="none" stroke={p.color ?? "currentColor"} strokeWidth={p.strokeWidth ?? 2} strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="5.2" />
    <circle cx="12" cy="12" r="4.1" />
    <circle cx="17.2" cy="6.8" r="0.6" fill={p.color ?? "currentColor"} />
  </svg>
);

/** "in" mark. */
export const LinkedinIcon = (p: BrandIconProps) => (
  <svg {...base(p)} fill="none" stroke={p.color ?? "currentColor"} strokeWidth={p.strokeWidth ?? 2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 10v7M7 6.6v.1M11.2 17v-7M11.2 13.2c0-1.9 1.2-3.2 3-3.2s2.8 1.2 2.8 3.2V17" />
    <rect x="3" y="3" width="18" height="18" rx="3.5" />
  </svg>
);

/** The X mark. */
export const XIcon = (p: BrandIconProps) => (
  <svg {...base(p)} fill="none" stroke={p.color ?? "currentColor"} strokeWidth={p.strokeWidth ?? 2.2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 4.5l15 15M19.5 4.5l-15 15" />
  </svg>
);

/** Octocat-style loop: a simple branching node glyph. */
export const GithubIcon = (p: BrandIconProps) => (
  <svg {...base(p)} fill="none" stroke={p.color ?? "currentColor"} strokeWidth={p.strokeWidth ?? 2} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="6.5" cy="5.5" r="2.2" />
    <circle cx="6.5" cy="18.5" r="2.2" />
    <circle cx="17.5" cy="9" r="2.2" />
    <path d="M6.5 7.7v8.6M17.5 11.2c0 3.6-3 3.8-8.2 4.6" />
  </svg>
);
