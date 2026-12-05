"use client";
// Tester hub: every page, the demo keys (only while ASHARA_DEMO_KEYS=1) and the demo story.
// For the team and testers. English only, like the other desk tools.
import Link from "next/link";
import { useState } from "react";
import { DeskShell } from "./Chrome";
import { Icon, type IconName } from "./Icon";
import { useDemoKeys } from "@/lib/demokeys";

const PUBLIC: { href: string; icon: IconName; title: string; text: string }[] = [
  { href: "/", icon: "home", title: "Home", text: "What Ashara does and the two ways in." },
  { href: "/report", icon: "flag", title: "Report an account", text: "Paste a seller's or blackmailer's message; get a receipt code." },
  { href: "/status", icon: "search", title: "Check a report", text: "Type a receipt code to see how far it got." },
  { href: "/shield", icon: "fingerprint", title: "Protect a photo", text: "Turn a photo into a code on the phone. Try it with the internet off." },
  { href: "/shield/alerts", icon: "clock", title: "Blocked attempts", text: "When and where Guard removed a protected photo." },
];
const DESK: { href: string; icon: IconName; title: string; text: string; key?: "reviewer" | "partner" }[] = [
  { href: "/review", icon: "grid", title: "Review queue", text: "Map and queue. Approve cases with 3+ reporters.", key: "reviewer" },
  { href: "/provider", icon: "inbox", title: "Provider console", text: "Open the sealed case file and confirm it.", key: "partner" },
  { href: "/bank", icon: "bank", title: "Bank app", text: "Send money to a confirmed account: a warning appears." },
  { href: "/phone", icon: "phone", title: "USSD phone", text: "Report from a basic phone: dial *888#." },
];
const STORY: [string, string, string][] = [
  ["Protect a photo", "/shield", "Use a consenting team member's own photo. The cup is refused on purpose."],
  ["Post a copy in the test group", "", "From a non-admin account, with the caption: Full video 300 birr telebirr 0900 000 012. Guard removes it and reports the line."],
  ["Add two more reports", "/report", "From two other browsers (or one by USSD on /phone): 0900 000 012, channel @ashara_demo_a."],
  ["Approve", "/review", "The case shows 3 reporters, level medium. Press Approve."],
  ["Confirm", "/provider", "Sign in as Demo mobile money, open the case, press Confirmed."],
  ["Warning", "/bank", "Send to 0900 000 012: “Check before you send” appears. 0900 000 050 goes through."],
  ["Status", "/status", "The receipt code from step 3 now says confirmed."],
];

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-small" onClick={async () => {
      try { await navigator.clipboard.writeText(text); } catch {}
      setDone(true); setTimeout(() => setDone(false), 2000);
    }}><Icon name={done ? "check" : "copy"} className="size-4" />{done ? "Copied" : "Copy"}</button>
  );
}

export default function DemoView() {
  const keys = useDemoKeys();

  function openAs(href: string, storageKey: string, key: string) {
    sessionStorage.setItem(storageKey, key);
    location.href = href;
  }

  return (
    <DeskShell active="/demo">
      <main className="mx-auto max-w-5xl px-4 pt-6 pb-10 md:px-8">
        <h1 className="text-[24px]">Tester hub</h1>
        <p className="mt-1 max-w-[62ch] text-ink-2">Every page of the prototype, the keys for the staff tools, and the demo story in order. All numbers here are made up.</p>

        <section className="card mt-6 p-5 md:p-6">
          <h2 className="mb-1 flex items-center gap-2.5 text-base"><span className="badge bg-saffron-soft text-ink"><Icon name="key" className="size-[18px]" /></span>Keys for the staff tools</h2>
          {!keys ? (
            <p className="text-sm text-ink-2">Keys are hidden. To show them here, add <code>ASHARA_DEMO_KEYS=1</code> to <code>server/.env</code> and restart the server, or read them from the output of <code>seed.reset</code>.</p>
          ) : (
            <>
              <p className="mb-4 text-[13px] text-ink-2">Shown because <code>ASHARA_DEMO_KEYS=1</code>: anyone with this address can open the staff tools. Remove it before any real use. A reset makes new keys.</p>
              <div className="grid gap-2.5">
                {[{ who: "Reviewer", note: "for /review", key: keys.reviewer, href: "/review", sk: "ashara_reviewer_key" },
                  ...keys.partners.map((p) => ({ who: p.name, note: `/provider, gets ${p.accounts}`, key: p.key, href: "/provider", sk: "ashara_partner_key" }))].map((k) => (
                  <div key={k.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-tight bg-wash px-3.5 py-2.5 ring-1 ring-line">
                    <span className="min-w-[12rem] flex-1"><b className="text-[14px]">{k.who}</b><small className="block text-xs text-ink-2">{k.note}</small></span>
                    <code className="rounded-md bg-paper px-2 py-1 text-[13px] ring-1 ring-line">{k.key}</code>
                    <Copy text={k.key} />
                    <button type="button" className="btn-fill btn btn-small" onClick={() => openAs(k.href, k.sk, k.key)}>Open signed in</button>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {([["For women and reporters", PUBLIC, "bg-brand-soft text-brand"], ["Staff and partner tools (demo)", DESK, "bg-lilac-soft text-lilac"]] as const).map(([title, list, tone]) => (
            <section key={title}>
              <h2 className="mb-3 text-[17px]">{title}</h2>
              <ul className="grid gap-2.5">
                {list.map((p) => (
                  <li key={p.href}>
                    <Link href={p.href} className="card flex items-center gap-3.5 p-3.5 no-underline transition-transform hover:-translate-y-0.5">
                      <span className={`grid size-10 flex-none place-items-center rounded-xl ${tone}`}><Icon name={p.icon} className="size-5" /></span>
                      <span className="min-w-0 flex-1"><b className="block text-[14.5px] text-ink">{p.title}</b><span className="text-[13px] text-ink-2">{p.text}</span></span>
                      <code className="hidden text-xs text-ink-3 sm:inline">{p.href}</code>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className="card mt-6 p-5 md:p-6">
          <h2 className="mb-3 text-[17px]">The demo story, in order</h2>
          <ol className="grid gap-2">
            {STORY.map(([title, href, text], i) => (
              <li key={title} className="flex items-start gap-3">
                <span className="grid size-7 flex-none place-items-center rounded-full bg-brand text-[13px] font-semibold text-on-brand">{i + 1}</span>
                <span className="text-[14px]"><b>{title}</b>{href && <> · <Link href={href} className="font-semibold text-brand">{href}</Link></>}<br /><span className="text-ink-2">{text}</span></span>
              </li>
            ))}
          </ol>
        </section>

        <section className="card mt-6 p-5 md:p-6">
          <h2 className="mb-3 text-[17px]">Demo numbers (made up, the only ones allowed)</h2>
          <dl className="grid grid-cols-[10em_1fr] gap-x-3 gap-y-2 text-[14px]">
            <dt className="text-ink-2">Phone / wallet</dt><dd className="m-0 tabular-nums">0900 000 001 to 0900 000 099</dd>
            <dt className="text-ink-2">Bank account</dt><dd className="m-0 tabular-nums">1000 0000 0000 01 to 1000 0000 0000 99</dd>
            <dt className="text-ink-2">Channel</dt><dd className="m-0">@ashara_demo_a, @ashara_demo_b, ... (never looked up)</dd>
            <dt className="text-ink-2">USSD code</dt><dd className="m-0">*888# on /phone</dd>
          </dl>
          <p className="mt-3 text-[13px] text-ink-2">One report never triggers anything: a case needs 3 different phones. Reports from one browser count once.</p>
        </section>
      </main>
    </DeskShell>
  );
}
