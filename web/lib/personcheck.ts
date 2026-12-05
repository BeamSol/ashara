// On-phone person check for Shield. Owner: E5.
// A small object detector (COCO-SSD lite, weights served from /models, 8-bit, about 4.5 MB,
// loaded only when someone picks a photo and then cached by the browser) looks for a person.
// The photo stays in this page: the detector runs here, nothing is sent.
let model: Promise<{ detect: (img: HTMLCanvasElement, max?: number, minScore?: number) => Promise<{ class: string; score: number }[]> }> | null = null;

async function load() {
  const tf = await import("@tensorflow/tfjs-core");
  await import("@tensorflow/tfjs-backend-webgl");
  await import("@tensorflow/tfjs-backend-cpu");
  try { if (!(await tf.setBackend("webgl"))) throw new Error(); } catch { await tf.setBackend("cpu"); }
  await tf.ready();
  const coco = await import("@tensorflow-models/coco-ssd");
  return coco.load({ base: "lite_mobilenet_v2", modelUrl: "/models/ssdlite_mobilenet_v2/model.json" });
}

/** Start loading early (for example when the page opens), so the check is quick later. */
let ready = false;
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
  const m = await model!;
  const found = await m.detect(img, 10, 0.2);
  const score = Math.max(0, ...found.filter((p) => p.class === "person").map((p) => p.score));
  return { person: score >= 0.35, score };
}
