---
name: gasha-design
description: Visual design system for every Gasha page. Use before creating, restyling or reviewing any HTML/CSS in this repo so pages look designed for this subject, not generated from a template.
---

# Gasha design system

Design as a small studio would for this exact client: women in Ethiopia using a
safety tool on a low-cost Android phone with weak data, plus reviewers and bank
staff on laptops. Calm, plain, trustworthy. It should look like a well-made public
service, not a startup landing page.

## Process for any new page

1. Write a five-line plan: the page's one job, the one thing the eye lands on
   first, layout sketch in ASCII, which tokens it uses, what you will leave out.
2. Check the plan against "Tells to avoid" below. Revise anything that matches.
3. Build mobile-first at 360px wide, then check 1280px.
4. Screenshot it and critique it once. Remove one thing.

## Tokens (put these in `static/css/tokens.css`; never hard-code colours elsewhere)

```css
:root {
  --paper:   #FFFFFF;   /* page */
  --wash:    #F2F4F8;   /* quiet panels, table stripes */
  --ink:     #1B2450;   /* indigo: text, primary buttons, the band */
  --ink-2:   #4A5578;   /* secondary text */
  --line:    #C9CFDD;   /* borders */
  --saffron: #E3A008;   /* reported, caution, under review */
  --madder:  #B3261E;   /* confirmed danger, destructive, quick exit */
  --leaf:    #1F7A4D;   /* done, protected, sent */
  --radius-s: 4px;      /* inputs, buttons */
  --radius-l: 10px;     /* the receipt stub and phone frames only */
  --tap: 48px;          /* minimum touch target */
}
```

Colour carries status and nothing else: saffron = reported or waiting,
madder = confirmed or destructive, leaf = safe or done. Never use colour as
decoration. Text on saffron is `--ink`; text on madder and leaf is white.

## The one signature element: the tibeb band

A narrow woven band, like the patterned border of traditional cotton cloth, runs
across the top of every Gasha page (8px tall on phones, 12px on desktop). Build it
with pure CSS repeating gradients: small diamonds and bars in saffron, madder and
leaf on indigo. It is the only ornament in the product. Do not repeat the pattern
anywhere else, and do not add a logo mark beyond the word "Gasha" set in the
heading weight.

The mock bank page does NOT get the band. It must look like someone else's app
(grey-blue header, different button shape) so the audience reads it as a third party.

## Type

- No web fonts over the network. Use the system stack so pages load instantly:
  `font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Noto Sans Ethiopic", sans-serif;`
- If Ethiopic renders badly on a test phone, self-host one Noto Sans Ethiopic file
  in `static/fonts/` and nothing else.
- Scale: 15 / 17 / 21 / 28 px. Body 17px on phones, line-height 1.5 (1.7 for
  Ethiopic script, which is taller). Two weights only: 400 and 650.
- Headings are sentence case, left aligned, no decoration.
- Account numbers and codes: same font, `font-variant-numeric: tabular-nums`,
  grouped with thin spaces (0900 000 001). Do not switch to monospace.
- Max line length 60 characters on reading text.

## Layout by page type

**Reporter pages (/, /status, /shield, /shield/alerts)**: one column, one job per
screen, generous vertical rhythm (16px between fields, 32px between groups).
Labels above inputs. One primary button per screen, full width, 48px tall,
indigo. Secondary actions are plain text buttons. No cards: use space and a
single hairline to separate groups.

**The receipt** (after sending a report): show the receipt code as a ticket stub:
white panel, 10px radius, a dashed tear line across it, the code large (28px,
tabular numerals), one line of instruction below. This is the reporter flow's one
memorable moment. Keep everything around it quiet.

**The Shield result**: after fingerprinting, show two plain facts side by side:
"Photo sent: 0 bytes" and "Code sent: 32 bytes", with the code beneath in four
groups. This is Shield's memorable moment.

**Reviewer dashboard and provider console**: working tools for people at desks.
Dense, calm, table-first. Queue as a real `<table>` with sticky header, rows 40px,
status as a small filled label (4px radius). Map on the right at desktop width,
below on narrow screens. No stat tiles, no charts for their own sake.

**Map**: channels are small indigo-outlined rectangles; accounts are filled
circles sized by report count; colour by case status using the status colours.
White background, `--line` edges, labels 13px. No physics jitter after load.

**Fake phone**: a simple feature-phone outline with a green-on-dark text screen
and a number pad. It may be a little playful; it is a prop.

## Components

- Buttons: 4px radius, no shadows, no gradients. Primary = indigo fill, white text.
  Destructive = madder outline. Disabled buttons are avoided: validate on press and
  say what is missing.
- Inputs: 1px `--line` border, 4px radius, 48px tall, visible 2px indigo focus ring.
- Status label: small filled rectangle with a word, never a coloured dot alone.
- Quick exit: fixed at the top right of every reporter page, a madder-outlined
  button labelled in the current language. One tap replaces the page with a
  neutral site and clears in-memory state.
- Icons: at most eight, inline SVG, 1.5px stroke, drawn simply. No icon font, no emoji.
- Motion: only in response to a tap (a panel opening, the receipt appearing).
  150 to 200ms, ease-out. Respect `prefers-reduced-motion`.

## Tells to avoid (these make a page look machine-made)

- Purple or blue-to-purple gradients; any gradient used as decoration.
- A hero section, tagline, or marketing sentence on a tool page.
- Grids of identical rounded cards with soft grey shadows.
- Cream background with serif headings and a terracotta accent.
- Near-black background with a neon accent.
- ALL-CAPS tracked-out labels above headings; "01 / 02 / 03" markers on things
  that are not steps; middle dots joining metadata; arrows appended to buttons.
- One word of a heading in a different colour or italic.
- Emoji as icons; sparkles; glass blur; glowing borders.
- Centered body text; everything the same border radius; everything animated in.
- Placeholder copy such as "Welcome to", "Get started", "Seamless", "Powerful".

## Performance and access

- Each reporter page under 150 KB total, usable on a slow connection, working
  without JavaScript for reading and with it for sending.
- Contrast at least 4.5:1. Every control reachable by keyboard with a visible focus.
- `lang` attribute set per language; text direction left to right for all three.
- Test at 360x640 before calling a page done.
