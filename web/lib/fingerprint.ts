// Image fingerprint in the browser. Owner: E5. Twin of app/fingerprint.py.
// EXIF-rotate, exact area average of RGB down to 17x16 (rounded like Pillow),
// greyscale with ITU-R 601 weights, compare each pixel with its right neighbour,
// 256 bits -> 64 hex. The image never leaves this function.
const W = 17, H = 16;
const MAX_PIXELS = 16_000_000; // canvas limit on some phones

function boxWeights(src: number, dst: number): [number, number][][] {
  const scale = src / dst, out: [number, number][][] = [];
  for (let i = 0; i < dst; i++) {
    const a = i * scale, b = (i + 1) * scale, w: [number, number][] = [];
    for (let s = Math.floor(a); s < Math.ceil(b); s++) {
      const cover = Math.min(b, s + 1) - Math.max(a, s);
      if (cover > 0) w.push([s, cover / scale]);
    }
    out.push(w);
  }
  return out;
}

/** The 17x16 grey grid the code is made from (this small grid is all the code ever "sees"). */
export function greyGrid(img: ImageData): Float64Array {
  const { width: w, height: h, data: d } = img;
  const wx = boxWeights(w, W), wy = boxWeights(h, H);
  const tmp = new Float64Array(h * W * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0;
      for (const [s, k] of wx[x]) { const o = (y * w + s) * 4; r += d[o] * k; g += d[o + 1] * k; b += d[o + 2] * k; }
      const t = (y * W + x) * 3; tmp[t] = r; tmp[t + 1] = g; tmp[t + 2] = b;
    }
  }
  const grey = new Float64Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let R = 0, G = 0, B = 0;
      for (const [s, k] of wy[y]) { const t = (s * W + x) * 3; R += tmp[t] * k; G += tmp[t + 1] * k; B += tmp[t + 2] * k; }
      R = Math.min(255, Math.round(R)); G = Math.min(255, Math.round(G)); B = Math.min(255, Math.round(B));
      grey[y * W + x] = 0.299 * R + 0.587 * G + 0.114 * B;
    }
  }
  return grey;
}

export function codeFromGrid(grey: Float64Array): string {
  let hex = "", nib = 0, n = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < 16; x++) {
      nib = (nib << 1) | (grey[y * W + x] > grey[y * W + x + 1] ? 1 : 0);
      if (++n % 4 === 0) { hex += nib.toString(16); nib = 0; }
    }
  }
  return hex;
}

export function fromImageData(img: ImageData): string {
  return codeFromGrid(greyGrid(img));
}

export const GRID = { W, H };

/** Read a photo once: its code, its 17x16 grey grid (for showing), and a small copy (max 480px)
 *  for the on-phone person check. The caller must empty `small` (width = 0) when done. */
export async function readPhoto(blob: Blob): Promise<{ code: string; grey: number[]; small: HTMLCanvasElement }> {
  const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const k = Math.min(1, Math.sqrt(MAX_PIXELS / (bmp.width * bmp.height)));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, w, h);
  const grey = greyGrid(ctx.getImageData(0, 0, w, h));
  c.width = c.height = 0; // drop the full-size pixels
  const s = Math.min(1, 480 / Math.max(bmp.width, bmp.height));
  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.round(bmp.width * s)); small.height = Math.max(1, Math.round(bmp.height * s));
  small.getContext("2d")!.drawImage(bmp, 0, 0, small.width, small.height);
  bmp.close();
  return { code: codeFromGrid(grey), grey: Array.from(grey), small };
}

export async function fingerprintBlob(blob: Blob): Promise<string> {
  const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const k = Math.min(1, Math.sqrt(MAX_PIXELS / (bmp.width * bmp.height)));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const code = fromImageData(ctx.getImageData(0, 0, w, h));
  c.width = c.height = 0; // drop the pixels
  return code;
}
