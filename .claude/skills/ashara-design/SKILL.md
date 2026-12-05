---
name: ashara-design
description: Visual design system for every Ashara page. Use before creating, restyling or reviewing any HTML/CSS in this repo so pages look designed for this subject, not generated from a template.
---

# Ashara design system

Design as a small studio would for this exact client: women in Ethiopia using a
safety tool on a low-cost Android phone with weak data, plus reviewers and bank
staff on laptops. Warm, polished and trustworthy: it should feel like a well-made
mobile app people are glad to open, never like a bare form.

**Direction (team decision, 2026-12-05):** "polished app". The earlier plain rules
(no cards, no shadows, 4px corners, colour only for status) made the pages look
unfinished, so they are replaced by the rules below. The palette, the tibeb band,
the safety controls and the copy rules are unchanged.

## Process for any new page

1. Write a five-line plan: the page's one job, the one thing the eye lands on
   first, layout sketch in ASCII, which tokens it uses, what you will leave out.
2. Check the plan against "Tells to avoid" below. Revise anything that matches.
3. Build mobile-first at 360px wide, then check 1280px.
4. Screenshot it and critique it once. Remove one thing.

## Tokens (in `web/app/globals.css`; Tailwind's default palette is removed)

Core: `paper` white, `wash` #F4F6FB page, `ink` #1B2450 indigo, `ink-2` secondary
text, `ink-3` muted text, `line` borders, `saffron` #E3A008, `madder` #B3261E,
`leaf` #1F7A4D. Soft tints for backgrounds behind status and icons: `ink-soft`,
`saffron-soft`, `madder-soft`, `leaf-soft`. Header glow: `ink-glow`, `ink-deep`.
Radii: `rounded-tight` 12px (inputs, buttons), `rounded-stub` 22px (cards, receipt).
Shadows: `shadow-card` (cards), `shadow-lift` (primary button), `shadow-bar` (tab bar).

Status colours still mean status: saffron = reported or waiting, madder = confirmed
or destructive, leaf = safe or done. Their soft tints may also tint icon badges and
choice tiles (madder-soft for "selling images", saffron-soft for "blackmail").
Saffron is also the brand accent (brand tile, step numbers, hero chips).

## The one signature element: the tibeb band

A narrow woven band, like the patterned border of traditional cotton cloth, runs
across the top of every Ashara page (8px tall on phones, 12px on desktop). Build it
with pure CSS repeating gradients: small diamonds and bars in saffron, madder and
leaf on indigo. It is the only ornament in the product. Do not repeat the pattern
anywhere else. The brand is a saffron rounded tile with a fingerprint icon (አሻራ) next to
the word "Ashara" in the heading weight.

The mock bank page does NOT get the band. It must look like someone else's app
(grey-blue header, different button shape) so the audience reads it as a third party.

## Type

- No web fonts over the network. Use the system stack so pages load instantly:
  `font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Noto Sans Ethiopic", sans-serif;`
- If Ethiopic renders badly on a test phone, self-host one Noto Sans Ethiopic file
  in `web/public/fonts/` and nothing else.
- Scale: 15 / 17 / 21 / 28 px. Body 17px on phones, line-height 1.5 (1.7 for
  Ethiopic script, which is taller). Two weights only: 400 and 650.
- Headings are sentence case, left aligned, no decoration.
- Account numbers and codes: same font, `font-variant-numeric: tabular-nums`,
  grouped with thin spaces (0900 000 001). Do not switch to monospace.
- Max line length 60 characters on reading text.

## Layout by page type

**Reporter pages (/, /status, /shield, /shield/alerts)**: sticky indigo top bar with
the band as its hem, then an indigo hero (page title, one line, up to two trust chips
with saffron checks, a faint fingerprint mark on the right). The white sheet rises over
the hero with rounded top corners. Steps use saffron numbered circles joined by a thin
line. Choice tiles are large, with a tinted icon badge and a check circle. Upload zones
are soft indigo with a dashed edge. One primary button per screen: indigo, 56px, full
width, `shadow-lift`. On phones a floating tab bar sits at the bottom; on desktop the
nav is a pill group in the top bar and side cards sit to the right.

**The receipt**: a ticket card: a leaf strip with a check and "Received", the code
large (38px, tabular numerals), a dashed tear line with notches, then the instruction.

**The Shield result**: two tiles side by side, "Photo sent: 0 bytes" on leaf-soft and
"Code sent: 32 bytes" on ink-soft, then the code as sixteen small chips.

**Status**: a four-step tracker (received, under review, sent, confirmed) above the
sentence for the current state.

**Reviewer dashboard and provider console**: working tools for people at desks.
Calm and table-first. Four small count cards (ready, waiting, sent, confirmed)
above the queue. Queue as a real `<table>` in a card, sticky header, rows 48px,
status as a tinted pill. Map in a card on the right at desktop width, below on narrow
screens. No charts for their own sake.

**Map**: channels are small indigo-outlined rectangles; accounts are filled
circles sized by report count; colour by case status using the status colours.
White background, `--line` edges, labels 13px. No physics jitter after load.

**Fake phone**: a simple feature-phone outline with a green-on-dark text screen
and a number pad. It may be a little playful; it is a prop.

## Components

- Buttons: primary = indigo fill, white text, 56px, rounded-2xl, `shadow-lift`.
  Secondary = white with a `line` border, 12px corners. Destructive = madder text
  with a soft madder border. Validate on press and say what is missing.
- Inputs: 1.5px `line` border, 12px corners, 48px+ tall, indigo border and a soft
  ink-soft ring on focus.
- Cards: white, 22px corners, `shadow-card`. Card titles carry a round icon badge.
- Status label: a tinted pill with a word, never a coloured dot alone.
- Messages: tinted background with a 4px left edge in the status colour.
- Quick exit: top right of every page, a white pill with madder text, labelled in the
  current language. One tap replaces the page with a neutral site and clears state.
- Icons: inline SVG line icons from `web/components/Icon.tsx`. No icon font, no emoji.
- Motion: a short rise (200ms, ease-out) when a panel, result or receipt appears.
  Respect `prefers-reduced-motion`.

## Tells to avoid (these make a page look machine-made)

- Purple gradients or rainbow gradients. The only gradient is the indigo hero glow.
- Marketing copy on a tool page: "Welcome to", "Get started", "Seamless", "Powerful".
- Near-black background with a neon accent; glass blur; glowing borders; sparkles.
- Emoji as icons. One word of a heading in another colour or italic.
- Centered body text (the receipt code and empty states are the exceptions).
- Everything animated in; animation that is not a response to the person.

## Performance and access

- Keep reporter pages light. React and Next.js alone are about 155 KB gzipped, so pages
  are about 200 KB; add no large libraries to reporter pages.
- Contrast at least 4.5:1. Every control reachable by keyboard with a visible focus.
- `lang` attribute set per language; text direction left to right for all three.
- Test at 360x640 before calling a page done.
