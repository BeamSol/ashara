"use client";
// Landing page: what Ashara does, the two ways in, and what it never does.
import Link from "next/link";
import { useEffect, useState } from "react";
import TEXTS from "@/lib/texts.json";
import { Footer, Header, TabBar } from "./Chrome";
import { Icon, type IconName } from "./Icon";
import { useT } from "@/lib/i18n";

/** The product preview: four small scenes that change every few seconds (Shield, receipt, USSD, bank).
 *  Drawn with the real page styles, each over an optional photo; decorative, so hidden from screen readers. */
const SLIDES = 4;
function Preview() {
  const { t } = useT();
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (hold || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((n) => (n + 1) % SLIDES), 3200);
    return () => clearInterval(id);
  }, [hold]);
  const ussd = (TEXTS as any).ussd_menu.am as string;

  // Photos behind the scenes: /img/scene-1.jpg … scene-4.jpg (README, "Landing photos": Wikimedia
  // 1–2 from the team, 3–4 Wikimedia Commons, credited). A missing file falls back to the drawn scene alone.
  const [pics, setPics] = useState<boolean[]>([false, false, false, false]);
  const any = pics.some(Boolean);
  useEffect(() => {
    pics.forEach((_, n) => {
      const im = new Image();
      im.onload = () => setPics((p) => p.map((v, k) => (k === n ? true : v)));
      im.src = `/img/scene-${n + 1}.jpg`;
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const slide = (n: number, body: React.ReactNode) => (
    <div className={`absolute inset-0 flex flex-col items-center transition-all duration-700 ease-out ${pics[n] ? "justify-end" : "justify-center"} ${i === n ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {pics[n] && <img src={`/img/scene-${n + 1}.jpg`} alt="" draggable={false}
        className="absolute inset-x-0 top-0 h-[250px] w-full rounded-[28px] object-cover shadow-card ring-1 ring-line" />}
      <div className={pics[n] ? "relative flex w-full origin-bottom scale-[0.82] justify-center" : "contents"}>{body}</div>
    </div>
  );
  const Card = ({ children, tilt }: { children: React.ReactNode; tilt: string }) => (
    <div className={`card relative w-full max-w-[340px] overflow-hidden ${tilt}`}><div className="tibeb" />{children}</div>
  );

  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[380px] select-none" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
      <div className="absolute -inset-6 rounded-[40px] bg-[radial-gradient(closest-side,var(--brand-soft),transparent)]" />
      <div className={`relative ${any ? "h-[380px]" : "h-[300px]"}`}>
        {slide(0, (
          <Card tilt="rotate-[-2deg]">
            <div className="p-4">
              <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-ink-2"><span className="badge size-7"><Icon name="fingerprint" className="size-4" /></span>{t("nav_shield")}<span className="ml-auto text-[12px] font-normal text-ink-3">ፎቶው ስልክሽ ላይ ይቀራል</span></div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-leaf-soft p-3"><div className="text-[11.5px] font-semibold text-leaf">{t("photo_sent")}</div><div className="text-xl font-semibold tabular-nums text-leaf">{t("n_bytes", { n: 0 })}</div></div>
                <div className="rounded-xl bg-lilac-soft p-3"><div className="text-[11.5px] font-semibold text-lilac">{t("code_sent")}</div><div className="text-xl font-semibold tabular-nums">{t("n_bytes", { n: 32 })}</div></div>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-1 text-[11px] font-semibold tabular-nums text-ink-3">
                {["e97f", "a2bf", "53fe", "f3fb"].map((c) => <span key={c} className="rounded-md bg-wash py-1 text-center ring-1 ring-line">{c}</span>)}
              </div>
            </div>
          </Card>
        ))}
        {slide(1, (
          <Card tilt="rotate-[1.5deg]">
            <div className="flex items-center gap-2 bg-leaf px-4 py-2 text-[13px] font-semibold text-on-status"><Icon name="check" className="size-4" stroke={2.6} />{t("track_received")}<span className="ml-auto font-normal opacity-90">ደርሷል</span></div>
            <div className="px-4 py-3">
              <div className="text-[11.5px] text-ink-3">{t("label_code")}</div>
              <div className="text-[24px] font-semibold tracking-[0.08em] tabular-nums">7KQ2-M4XD</div>
              <div className="mt-2 border-t-2 border-dashed border-line pt-2 text-[12.5px] text-ink-2">ሻጩን አታግኙ፤ አትክፈሉ። · Do not contact or pay the seller.</div>
            </div>
          </Card>
        ))}
        {slide(2, (
          <div className="relative rotate-[-1.5deg] rounded-t-[30px] rounded-b-[36px] bg-phone-body px-4 pt-4 pb-5 shadow-[0_24px_50px_-20px_rgb(0_0_0/0.55)] ring-1 ring-white/10">
            <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/20" />
            <div className="w-[210px] whitespace-pre-line rounded-xl bg-phone-screen px-3 py-2.5 font-mono text-[12.5px] leading-[1.5] text-phone-text">{ussd}</div>
            <div className="mt-3 flex items-center justify-between px-1 text-[12px] font-semibold text-white/80"><span>*888#</span><span className="rounded-full bg-[#1E7A50] px-2.5 py-0.5 text-white">Send</span></div>
          </div>
        ))}
        {slide(3, (
          <Card tilt="rotate-[2deg]">
            <div className="p-4">
              <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-ink-2"><span className="badge size-7 bg-lilac-soft text-lilac"><Icon name="bank" className="size-4" /></span>Sample Bank<span className="ml-auto tabular-nums text-ink-3">ብር 300.00</span></div>
              <div className="rounded-xl bg-madder-soft p-3">
                <div className="text-[13.5px] font-semibold text-madder">ከመላክዎ በፊት ያረጋግጡ</div>
                <div className="text-[12.5px] text-ink-2">Check before you send: <b className="tabular-nums text-ink">0900 000 012</b> was reported and confirmed.</div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-[12.5px] font-semibold">
                <span className="rounded-lg bg-brand py-1.5 text-center text-on-brand">Cancel</span>
                <span className="rounded-lg py-1.5 text-center ring-1 ring-line">Continue</span>
              </div>
            </div>
          </Card>
        ))}
      </div>
      <div className="relative mt-3 flex justify-center gap-1.5">
        {Array.from({ length: SLIDES }, (_, n) => <span key={n} className={`h-1.5 rounded-full transition-all ${i === n ? "w-5 bg-brand" : "w-1.5 bg-line"}`} />)}
      </div>
      {any && <p className="relative mt-2 text-center text-[11px] text-ink-3">
        Images 1–2: Ashara team. Photos 3–4: Khajitdadddy, N. Van Iperen (<a href="https://creativecommons.org/licenses/by-sa/4.0/" className="underline" rel="noreferrer">CC BY-SA 4.0</a>) · Wikimedia Commons</p>}
    </div>
  );
}

function Step({ n, icon, tone, title, text }: { n: number; icon: IconName; tone: string; title: string; text: string }) {
  return (
    <li className="card relative p-5 transition-transform hover:-translate-y-0.5">
      <div className="mb-3 flex items-center justify-between">
        <span className={`grid size-10 place-items-center rounded-xl ${tone}`}><Icon name={icon} className="size-5" /></span>
        <span className="text-[13px] font-semibold tabular-nums text-ink-3">0{n}</span>
      </div>
      <h3 className="mb-1.5 text-base">{title}</h3>
      <p className="text-[13.5px] text-ink-2">{text}</p>
    </li>
  );
}

export default function LandingView() {
  const { t } = useT();
  return (
    <>
      <Header current="/" />
      <main>
        <section className="hero relative overflow-hidden">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-10 pb-16 md:grid-cols-[1.15fr_1fr] md:px-6 md:pt-16 md:pb-16">
            <div className="animate-rise">
              <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-line bg-paper/80 px-3 py-1 text-[12.5px] font-semibold text-ink-2">
                <span className="size-1.5 rounded-full bg-brand" />{t("trust_anonymous")}<span className="text-line">|</span>{t("trust_private")}
              </span>
              <h1 className="max-w-[20ch] text-[28px] leading-[1.15] md:text-[42px]">{t("land_title")}</h1>
              <p className="mt-4 max-w-[52ch] text-ink-2 md:text-[16px]">{t("land_intro")}</p>
              <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
                <Link href="/report" className="btn-primary sm:w-auto sm:px-6"><Icon name="flag" className="size-[18px]" />{t("nav_report")}</Link>
                <Link href="/shield" className="btn min-h-12 rounded-xl px-6 text-base"><Icon name="fingerprint" className="size-[18px] text-brand" />{t("nav_shield")}</Link>
              </div>
            </div>
            <Preview />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pt-4 pb-12 md:px-6 md:pb-16">
          <h2 className="mb-6 text-[22px] md:text-[26px]">{t("land_how_title")}</h2>
          <ol className="grid gap-4 md:grid-cols-3">
            <Step n={1} icon="fingerprint" tone="bg-brand-soft text-brand" title={t("nav_shield")} text={t("land_shield_text")} />
            <Step n={2} icon="flag" tone="bg-lilac-soft text-lilac" title={t("land_trace_title")} text={t("land_trace_text")} />
            <Step n={3} icon="bank" tone="bg-leaf-soft text-leaf" title={t("land_warn_title")} text={t("land_warn_text")} />
          </ol>
        </section>

        <section className="mx-auto max-w-6xl px-5 md:px-6">
          <div className="grid gap-6 overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,var(--brand),var(--lilac))] p-6 text-white md:grid-cols-[1fr_1.4fr] md:p-10">
            <div>
              <span className="mb-3 grid size-11 place-items-center rounded-xl bg-white/15"><Icon name="shield" className="size-6" /></span>
              <h2 className="text-[22px] md:text-[26px]">{t("land_promise_title")}</h2>
            </div>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {["promise_name", "promise_photo", "promise_publish", "promise_pay"].map((k) => (
                <li key={k} className="flex items-start gap-2.5 rounded-2xl bg-white/12 p-3.5 text-[14px] font-semibold ring-1 ring-white/15">
                  <span className="mt-0.5 grid size-5 flex-none place-items-center rounded-full bg-white text-brand"><Icon name="check" className="size-3" stroke={3} /></span>{t(k)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-12 md:px-6 md:py-16">
          <div className="card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center md:p-8">
            <span className="badge size-12 bg-lilac-soft text-lilac"><Icon name="search" className="size-6" /></span>
            <div className="flex-1">
              <h2 className="text-lg">{t("land_check_title")}</h2>
              <p className="text-[13.5px] text-ink-2">{t("land_check_text")}</p>
            </div>
            <Link href="/status" className="btn-fill btn min-h-11 rounded-xl px-5">{t("nav_status")}</Link>
          </div>
        </section>
      </main>
      <Footer />
      <TabBar current="/" />
    </>
  );
}
