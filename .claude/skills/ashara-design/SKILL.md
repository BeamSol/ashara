---
name: ashara-design
description: Visual design system for every Ashara page. Use before creating, restyling or reviewing any HTML/CSS in this repo so pages look designed for this subject, not generated from a template.
---

# Ashara design system

Design as a small studio would for this exact client: women in Ethiopia using a
safety tool on a low-cost Android phone with weak data, plus reviewers and bank
staff on laptops. Feminine and professional at the same time: soft, warm colour,
clean layout, calm type. It should feel like a well-made app people trust, never
like a bare form and never like a toy.

**Direction (team decisions, 2026-12-05):** first "polished app", then refined the
same day to "feminine and professional": a blush and lilac palette with a raspberry
accent, a smaller type scale, light and dark mode, a landing page, a footer and a
sidebar for the staff tools. The woven tibeb band was removed at the team's request.

## Process for any new page

1. Write a five-line plan: the page's one job, the one thing the eye lands on
   first, layout sketch in ASCII, which tokens it uses, what you will leave out.
2. Check the plan against "Tells to avoid" below. Revise anything that matches.
3. Build mobile-first at 360px wide, then check 1280px, in light and dark.
4. Screenshot it and critique it once. Remove one thing.

## Tokens (CSS variables in `web/app/globals.css`, swapped by the `.dark` class)

Tailwind's default palette is removed; utilities map to the variables, so every class
works in both modes.

- Surfaces and text: `wash` (#FBF7FA blush page), `paper` (white cards), `ink`
  (#2B1B33 aubergine text), `ink-2` (secondary), `ink-3` (muted), `line` (borders),
  `ink-soft` (tinted surface).
- Accent: `brand` #A8326E raspberry (primary buttons, active nav, step numbers,
  focus), `brand-2` hover, `brand-soft` tint, `on-brand` text. Secondary `lilac`
  #6E54C8 with `lilac-soft`.
- Status: `saffron` waiting, `madder` confirmed or destructive, `leaf` done, each
  with a `-soft` tint. Text on filled leaf or madder uses `on-status`.
- Dark mode redefines every variable (deep plum surfaces, brighter accents). Never
  hard-code a colour in a view; if one is missing, add a variable to both modes.
- Radii: 12px inputs and buttons, 20px cards. Shadows: `shadow-card`, `shadow-lift`
  (primary button), `shadow-bar` (tab bar).

Brand and lilac carry identity. Saffron, madder and leaf still mean status and
nothing else. The mock bank (/bank) now sits inside the demo desk in Ashara's palette, with
dark mode (team decision, 2026-12-05): its fictional name "Sample Bank" and a "Demo partner" tag
mark it as a third party. Never use a real bank's name or look.

## Brand

A rounded tile with a raspberry-to-lilac gradient and a white fingerprint icon
(አሻራ means fingerprint), next to the word "Ashara". No other logo mark.

## Type

- No web fonts over the network. Use the system stack:
  `system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Noto Sans Ethiopic", sans-serif`.
- If Ethiopic renders badly on a test phone, self-host one Noto Sans Ethiopic file
  in `web/public/fonts/` and nothing else.
- Scale: 12 / 13.5 / 15 / 17 / 20 / 26 px; body 15px, line-height 1.5 (1.7 for
  Ethiopic). Page titles 24px on phones, 32px on desktop; the landing headline 28px
  and 42px. Weights 400 and 600.
- Headings are sentence case, left aligned, no decoration.
- Account numbers and codes: same font, tabular numerals, grouped (0900 000 001).
- Max line length about 60 characters on reading text.

## Layout by page type

**All public pages**: a frosted sticky top bar (brand, nav pills, language,
light/dark, quick exit), a footer (brand, links, "Press Esc twice", demo note), and
on phones a floating four-tab bar (Home, Report, Check, Protect).

**Landing (/)**: light gradient hero with a headline, one paragraph, two buttons
(Report an account, Protect a photo) and a preview built from real components that
rotates every 3.2 s through four scenes (Shield, receipt, USSD in Amharic, bank warning),
pausing on hover and for reduced motion. Each card carries a small woven tibeb strip
(`.tibeb`): the only place the tibeb appears (team request, 2026-12-05). Each scene can sit
over a real photo `/img/scene-N.jpg` (Wikimedia Commons, Habesha women cropped so no face shows, credited; README, "Landing photos");
missing photos fall back to the scene alone; "How Ashara works" in three cards; "What Ashara never does" on a
raspberry-to-lilac panel; a card linking to the status check.

**Reporter pages (/report, /status, /shield, /shield/alerts)**: a light gradient
hero (title, one line, up to two trust chips), then a white sheet that rises over
it, with side cards on desktop. Steps use raspberry numbered circles joined by a
thin line. Choice tiles have a tinted icon badge and a check circle. One primary
button per screen.

**The receipt**: a ticket card: a leaf strip with "Received", the code large (30px,
tabular numerals), a dashed tear line with notches, then the instruction.

**The Shield flow**: a big fingerprint pad ("Make a fingerprint of a photo"), then a card
with the 17x16 grey grid drawn blocky beside three steps (reading, checking for a person,
making the fingerprint). A refusal is a saffron message with "This photo shows me".

**The Shield result**: "Photo sent: 0 bytes" on leaf-soft next to "Code sent: 32
bytes" on lilac-soft, then the code as sixteen small chips.

**Status**: a four-step tracker (received, under review, sent, confirmed) above the
sentence for the current state.

**Staff tools (/review, /provider)**: a left sidebar ("Demo desk": review queue,
provider console, bank app, USSD phone, light/dark, quick exit), collapsing to a top
bar on small screens. Calm and table-first: four small count cards above the queue,
the queue as a real `<table>` in a card with a sticky header and 48px rows, status as
a tinted pill, the map in a card beside it on wide screens and below otherwise.

**Map**: channels are small lilac-outlined boxes; accounts are filled circles sized
by report count and coloured by case status. Labels 12 to 13px. No jitter after load.

**Fake phone**: a feature-phone outline with a green-on-dark screen and a number pad.
It may be a little playful; it is a prop.

## Components

- Buttons: primary = raspberry fill, white text, 48px, rounded-xl, `shadow-lift`.
  Secondary = paper with a `line` border. Destructive = madder text and border.
  Validate on press and say what is missing.
- Inputs: 1px `line` border, 12px corners, 44px+ tall, raspberry border and a soft
  ring on focus.
- Cards: paper, 20px corners, hairline border, `shadow-card`. Card titles carry a
  round tinted icon badge.
- Status label: a tinted pill with a word, never a coloured dot alone.
- Messages: tinted background with a 4px left edge in the status colour.
- Quick exit: top right of every page (bottom of the sidebar on staff pages), a pill
  with madder border and text, labelled in the current language. One tap replaces
  the page with a neutral site and clears state. Esc twice does the same.
- Icons: inline SVG line icons from `web/components/Icon.tsx`. No icon font, no emoji.
- Motion: a short rise (about 200ms, ease-out) when a panel, result or receipt
  appears. Respect `prefers-reduced-motion`.

## Tells to avoid (these make a page look machine-made)

- Rainbow gradients; gradients on text. Gradients only on the hero background, the
  brand tile and the "never does" panel.
- Marketing filler: "Welcome to", "Get started", "Seamless", "Powerful", "Empower".
- Near-black background with a neon accent; glowing borders; sparkles.
- Emoji as icons. One word of a heading in another colour or italic.
- Centered body text (the receipt code and empty states are the exceptions).
- Oversized type: if a heading wraps to four lines on a phone, it is too big.
- Everything animated in; animation that is not a response to the person.

## Performance and access

- Keep reporter pages light. React and Next.js alone are about 155 KB gzipped, so
  pages are about 200 KB; add no large libraries to reporter pages.
- Contrast at least 4.5:1 in both modes. Every control reachable by keyboard with a
  visible focus.
- `lang` attribute set per language; text direction left to right for all three.
- Test at 360x640 in light and dark before calling a page done.
