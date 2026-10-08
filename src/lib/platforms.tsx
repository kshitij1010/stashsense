import {
  Globe,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Music2,
} from "lucide-react";
import {
  GithubIcon,
  InstagramIcon,
  LinkedinIcon,
  XIcon,
  YoutubeIcon,
  type BrandIconProps,
} from "../components/brand/BrandIcons";

/** Any icon component taking size/strokeWidth/style (lucide icons and brand glyphs). */
export type PlatformIcon = React.ComponentType<BrandIconProps>;

const Youtube = YoutubeIcon;
const Instagram = InstagramIcon;
const Linkedin = LinkedinIcon;
const Twitter = XIcon;
const Github = GithubIcon;

export interface PlatformMeta {
  key: string;
  label: string;
  icon: PlatformIcon;
  /** CSS background (solid or gradient) for the brand badge */
  bg: string;
  fg: string;
}

export const PLATFORMS: Record<string, PlatformMeta> = {
  youtube: { key: "youtube", label: "YouTube", icon: Youtube, bg: "#FF0000", fg: "#fff" },
  instagram: {
    key: "instagram",
    label: "Instagram",
    icon: Instagram,
    bg: "linear-gradient(45deg,#F9CE34 0%,#EE2A7B 50%,#6228D7 100%)",
    fg: "#fff",
  },
  linkedin: { key: "linkedin", label: "LinkedIn", icon: Linkedin, bg: "#0A66C2", fg: "#fff" },
  x: { key: "x", label: "X", icon: Twitter, bg: "#000000", fg: "#fff" },
  tiktok: { key: "tiktok", label: "TikTok", icon: Music2, bg: "#111111", fg: "#fff" },
  reddit: { key: "reddit", label: "Reddit", icon: MessageCircle, bg: "#FF4500", fg: "#fff" },
  github: { key: "github", label: "GitHub", icon: Github, bg: "#24292F", fg: "#fff" },
  web: { key: "web", label: "Web", icon: Globe, bg: "#475569", fg: "#fff" },
  note: { key: "note", label: "Note", icon: FileText, bg: "#D97706", fg: "#fff" },
  image: { key: "image", label: "Image", icon: ImageIcon, bg: "#0D9488", fg: "#fff" },
};

export const platformMeta = (key?: string | null): PlatformMeta =>
  PLATFORMS[(key ?? "web").toLowerCase()] ?? PLATFORMS.web;

export const CONTENT_TYPES = [
  "tutorial",
  "news",
  "opinion",
  "meme",
  "product",
  "recipe",
  "research",
  "video",
  "article",
  "social post",
  "screenshot",
  "note",
  "other",
];

export const SENTIMENTS = ["positive", "neutral", "negative", "mixed"];

export const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  pt: "Portuguese",
  it: "Italian",
  ja: "Japanese",
  ko: "Korean",
  zh: "Chinese",
  hi: "Hindi",
  ar: "Arabic",
  ru: "Russian",
};

export const detectPlatformFromUrl = (raw: string): string => {
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "youtube";
    if (host.includes("instagram.com")) return "instagram";
    if (host.includes("linkedin.com") || host.includes("lnkd.in")) return "linkedin";
    if (["x.com", "twitter.com", "mobile.twitter.com", "t.co"].includes(host)) return "x";
    if (host.includes("tiktok.com")) return "tiktok";
    if (host.includes("reddit.com") || host.includes("redd.it")) return "reddit";
    if (host.includes("github.com")) return "github";
    return "web";
  } catch {
    return "web";
  }
};
