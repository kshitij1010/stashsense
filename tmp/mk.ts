import { deflateSync } from "node:zlib";

// 360x200 PNG: violet header, amber block, off-white body, with a crude "PRICING" bar chart
const w = 360, h = 200;
const stride = w * 3 + 1;
const raw = Buffer.alloc(stride * h);
const put = (x: number, y: number, c: number[]) => {
  const o = y * stride + 1 + x * 3;
  raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2];
};
for (let y = 0; y < h; y++) {
  raw[y * stride] = 0;
  for (let x = 0; x < w; x++) put(x, y, y < 44 ? [124, 58, 237] : [250, 248, 244]);
}
const bars = [[30, 60], [110, 100], [190, 140], [270, 80]];
for (const [bx, bh] of bars) {
  for (let y = h - 20 - bh; y < h - 20; y++) for (let x = bx; x < bx + 50; x++) put(x, y, [245, 158, 11]);
}

const table: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  table.push(c >>> 0);
}
const crc = (b: Buffer) => {
  let c = 0xffffffff;
  for (const x of b) c = table[(c ^ x) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (t: string, d: Buffer) => {
  const l = Buffer.alloc(4);
  l.writeUInt32BE(d.length);
  const td = Buffer.concat([Buffer.from(t), d]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(td));
  return Buffer.concat([l, td, c]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(w, 0);
ihdr.writeUInt32BE(h, 4);
ihdr[8] = 8;
ihdr[9] = 2;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw)),
  chunk("IEND", Buffer.alloc(0)),
]);
process.stdout.write(png.toString("base64"));
