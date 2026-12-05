// On-phone person check for Shield. Owner: E5.
// MoveNet Lightning (a pose model, 8-bit weights served from /models, about 4.6 MB, loaded only
// when someone picks a photo, then cached) finds 17 body points. A photo of a person shows a head,
// shoulders or hips; a hand holding a cup, a letter or a screenshot does not.
// (A plain "person" detector was tried first: it called a lone hand a person, so it is not used.)
// The photo stays in this page: the model runs here, nothing is sent.
type Pose = (img: HTMLCanvasElement) => Promise<number[]>; // 17 point scores
let model: Promise<Pose> | null = null;
let ready = false;

// Point order: 0 nose, 1-2 eyes, 3-4 ears, 5-6 shoulders, 7-8 elbows, 9-10 wrists,
// 11-12 hips, 13-14 knees, 15-16 ankles. Thresholds tuned on test photos (see README).
const HEAD = [0, 1, 2, 3, 4];
const HEAD_MIN = 0.4, PAIR_MIN = 0.45;

async function load(): Promise<Pose> {
  const tf = await import("@tensorflow/tfjs-core");
  await import("@tensorflow/tfjs-backend-webgl");
  await import("@tensorflow/tfjs-backend-cpu");
  try { if (!(await tf.setBackend("webgl"))) throw new Error(); } catch { await tf.setBackend("cpu"); }
  await tf.ready();
  const conv = await import("@tensorflow/tfjs-converter");
  const mn = await conv.loadGraphModel("/models/movenet_lightning/model.json");
  return async (img) => {
    const out = tf.tidy(() => {
      // pad to a square (keeps the body's shape), then 192x192 int32, as MoveNet expects
      const px = tf.browser.fromPixels(img);
      const s = Math.max(img.width, img.height);
      const sq = tf.pad(px, [[0, s - img.height], [0, s - img.width], [0, 0]]);
      const x = tf.expandDims(tf.cast(tf.image.resizeBilinear(sq as any, [192, 192]), "int32"), 0);
      return mn.execute(x) as any;
    });
    const v = (await out.data()) as Float32Array; out.dispose();
    return Array.from({ length: 17 }, (_, i) => v[i * 3 + 2]);
  };
}

/** Start loading early (for example on the first tap), so the check is quick later. */
export function warmUp(): void {
  if (!model) {
    model = load().then((m) => { ready = true; return m; }).catch((e) => { model = null; throw e; });
    model.catch(() => {}); // a failed warm-up is reported later, by hasPerson
  }
}

/** Has the checker finished loading? (false means the first check will take a moment) */
export function isReady(): boolean { return ready; }

/** Is there a person in this picture? Throws if the checker cannot load (offline on first use). */
export async function hasPerson(img: HTMLCanvasElement): Promise<{ person: boolean; score: number }> {
  warmUp();
  const pts = await (await model!)(img);
  const head = HEAD.filter((i) => pts[i] >= HEAD_MIN).length;
  const pair = (a: number, b: number) => Math.min(pts[a], pts[b]);
  const score = Math.max(head >= 2 ? 1 : 0, pair(5, 6), pair(11, 12));
  return { person: head >= 2 || pair(5, 6) >= PAIR_MIN || pair(11, 12) >= PAIR_MIN, score };
}
