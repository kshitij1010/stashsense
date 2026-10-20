/**
 * In-browser image understanding: OCR via tesseract.js (loaded on demand so it
 * never weighs on first paint) plus a lightweight visual description derived
 * from pixels (orientation, brightness, dominant colours, text density).
 */

export interface ImageAnalysis {
  text: string;
  description: string;
  width: number;
  height: number;
  ocrConfidence: number | null;
}

const NAMED_COLORS: Array<[string, [number, number, number]]> = [
  ["black", [20, 20, 24]],
  ["white", [245, 245, 245]],
  ["grey", [128, 128, 132]],
  ["red", [210, 40, 45]],
  ["orange", [240, 130, 30]],
  ["yellow", [240, 210, 50]],
  ["green", [50, 160, 80]],
  ["teal", [30, 150, 150]],
  ["blue", [45, 100, 220]],
  ["navy", [20, 35, 90]],
  ["purple", [125, 60, 200]],
  ["pink", [235, 105, 170]],
  ["brown", [120, 75, 40]],
  ["beige", [225, 205, 170]],
];

const nearestColor = (r: number, g: number, b: number): string => {
  let best = "grey";
  let bestD = Infinity;
  for (const [name, [cr, cg, cb]] of NAMED_COLORS) {
    const d = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
    if (d < bestD) {
      bestD = d;
      best = name;
    }
  }
  return best;
};

const loadBitmap = (file: File): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });

const describeVisual = async (
  file: File
): Promise<{ description: string; width: number; height: number; darkness: number }> => {
  const img = await loadBitmap(file);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const scale = Math.min(1, 96 / Math.max(w, h));
  const cw = Math.max(8, Math.round(w * scale));
  const ch = Math.max(8, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { description: "An image.", width: w, height: h, darkness: 0.5 };
  ctx.drawImage(img, 0, 0, cw, ch);
  const { data } = ctx.getImageData(0, 0, cw, ch);

  const buckets = new Map<string, number>();
  let lum = 0;
  let edges = 0;
  let prev = 0;
  const px = cw * ch;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    lum += l;
    if (Math.abs(l - prev) > 60) edges++;
    prev = l;
    const name = nearestColor(r, g, b);
    buckets.set(name, (buckets.get(name) ?? 0) + 1);
  }
  const avg = lum / px;
  const darkness = 1 - avg / 255;
  const top = [...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const colors = top.filter(([, n]) => n / px > 0.08).map(([c]) => c);
  const ratio = w / h;
  const shape =
    ratio > 1.4 ? "wide landscape" : ratio < 0.7 ? "tall portrait (likely a phone screenshot)" : "roughly square";
  const tone = avg < 85 ? "dark" : avg > 190 ? "light" : "mid-tone";
  const busy = edges / px > 0.18 ? "visually busy" : edges / px > 0.07 ? "moderately detailed" : "clean and minimal";

  const parts = [
    `A ${tone}, ${busy} ${shape} image`,
    colors.length ? `dominated by ${colors.join(", ")}` : "",
  ].filter(Boolean);
  return { description: `${parts.join(" ")}.`, width: w, height: h, darkness };
};

type TesseractModule = typeof import("tesseract.js");
let tesseractPromise: Promise<TesseractModule> | null = null;

const loadTesseract = () => {
  if (!tesseractPromise) tesseractPromise = import("tesseract.js");
  return tesseractPromise;
};

const cleanOcr = (raw: string): string =>
  raw
    .replace(/[|]{2,}/g, " ")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 1 && /[a-zA-Z0-9]/.test(l))
    .join("\n")
    .trim();

const MAX_SEND_EDGE = 1600;

/**
 * Downsize an image to a JPEG data payload small enough to send to Gemini.
 * Keeps enough resolution (1600px on the long edge) for small screenshot text.
 */
export const prepareForVision = async (file: File): Promise<{ base64: string; mimeType: string }> => {
  const img = await loadBitmap(file);
  const scale = Math.min(1, MAX_SEND_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable");
  // flatten transparency onto white so PNG screenshots do not turn black in JPEG
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  const base64 = dataUrl.split(",")[1] ?? "";
  if (!base64) throw new Error("Could not encode the image");
  return { base64, mimeType: "image/jpeg" };
};

export const analyzeImage = async (
  file: File,
  onProgress?: (pct: number, phase: string) => void
): Promise<ImageAnalysis> => {
  const visual = await describeVisual(file).catch(() => ({
    description: "An uploaded image.",
    width: 0,
    height: 0,
    darkness: 0.5,
  }));
  onProgress?.(10, "Looking at the image");

  let text = "";
  let confidence: number | null = null;
  try {
    const T = await loadTesseract();
    const createWorker = (T as unknown as { createWorker: typeof import("tesseract.js").createWorker }).createWorker;
    const worker = await createWorker("eng", 1, {
      logger: (m: { status: string; progress: number }) => {
        if (m.status === "recognizing text") {
          onProgress?.(10 + Math.round(m.progress * 85), "Reading text");
        }
      },
    });
    const { data } = await worker.recognize(file);
    text = cleanOcr(data.text ?? "");
    confidence = typeof data.confidence === "number" ? data.confidence : null;
    await worker.terminate();
  } catch (err) {
    console.warn("[StashSense] OCR unavailable:", err);
  }
  onProgress?.(100, "Done");

  const wordCount = text ? text.split(/\s+/).length : 0;
  const content =
    wordCount > 40
      ? " It contains a lot of text, so it is probably a screenshot of an article, post or document."
      : wordCount > 6
      ? " It contains some readable text, such as a caption or short post."
      : " No significant text was detected, so it is mostly visual.";

  return {
    text,
    description: `${visual.description}${content}`,
    width: visual.width,
    height: visual.height,
    ocrConfidence: confidence,
  };
};
