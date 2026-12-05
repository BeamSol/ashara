"use client";
// Landing page: what Ashara does, the two ways in, and what it never does.
import Link from "next/link";
import { useEffect, useState } from "react";
import { Footer, Header, TabBar } from "./Chrome";
import { Icon, type IconName } from "./Icon";
import { useT } from "@/lib/i18n";

/** The hero pictures: the team's two images (README, "Landing photos"), changing every few
 *  seconds, pausing on hover and for reduced motion. Decorative, so hidden from screen readers. */
const PICS = ["/img/scene-1.jpg", "/img/scene-2.jpg"];
function Preview() {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (hold || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((n) => (n + 1) % PICS.length), 1000);
    return () => clearInterval(id);
  }, [hold]);

  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[520px] select-none" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
      <div className="relative aspect-[3/2] overflow-hidden rounded-[28px] bg-wash shadow-card ring-1 ring-line">
        {PICS.map((src, n) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt="" draggable={false}
            className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ease-out ${i === n ? "opacity-100" : "opacity-0"}`} />
        ))}
      </div>
      <div className="mt-3 flex justify-center gap-1.5">
        {PICS.map((_, n) => <span key={n} className={`h-1.5 rounded-full transition-all ${i === n ? "w-5 bg-brand" : "w-1.5 bg-line"}`} />)}
      </div>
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
          <div className="relative grid items-center gap-6 overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,var(--brand),var(--lilac))] p-6 text-white md:grid-cols-[1fr_1.4fr] md:p-10">
            <span aria-hidden="true" className="absolute -top-20 -left-16 size-64 rounded-full bg-white/10" />
            <span aria-hidden="true" className="absolute -bottom-24 left-1/3 size-56 rounded-full bg-white/5" />
            <div className="relative">
              <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/20"><Icon name="shield" className="size-6" /></span>
              <h2 className="text-[24px] leading-tight md:text-[30px]">{t("land_promise_title")}</h2>
              <p className="mt-2 max-w-[34ch] text-[14.5px] text-white/85">{t("land_promise_sub")}</p>
            </div>
            <ul className="relative grid gap-3 sm:grid-cols-2">
              {([["promise_name", "phone"], ["promise_photo", "image"], ["promise_publish", "globe"], ["promise_pay", "bank"]] as [string, IconName][]).map(([k, icon]) => (
                <li key={k} className="flex items-center gap-3 rounded-2xl bg-white/12 p-4 text-[14.5px] font-semibold leading-snug ring-1 ring-white/15 backdrop-blur-sm">
                  {/* the thing, struck through: Ashara never does it */}
                  <span aria-hidden="true" className="relative grid size-10 flex-none place-items-center rounded-full bg-white text-brand">
                    <Icon name={icon} className="size-5" />
                    <span className="absolute h-[2.5px] w-7 rotate-[-45deg] rounded-full bg-madder ring-2 ring-white" />
                  </span>
                  <span><span className="sr-only">{t("land_promise_title")}: </span>{t(k)}</span>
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
