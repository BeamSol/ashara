---
name: ashara-copy
description: Rules for every word a person reads in Ashara (buttons, labels, errors, USSD menus, bot messages) in Amharic, Afaan Oromoo, Tigrinya and English. Use whenever writing or changing user-facing text.
---

# Ashara copy

The reader may be frightened, in a hurry, and reading on a small screen in her
second language. Every sentence should lower her effort.

## Voice

- Plain, calm, direct. Short sentences. Common words.
- Say what will happen, then let her choose. Never push.
- No blame, no drama, no cheerfulness. Not "Oops!", not "Great job!".
- Never promise what Ashara cannot do. It cannot delete content from the internet,
  identify a person, or guarantee that police or a bank will act.
- The product speaks as "Ashara" or with no subject. Never "I" or "we".

## Mechanics

- Sentence case everywhere. No exclamation marks. No emoji.
- Buttons are a verb and an object: "Send report", "Choose a photo",
  "Keep this screenshot safe". The same action keeps the same words everywhere.
- Labels have no full stop. Help text and messages do.
- Errors say what happened and what to do next: "No account number found. Type
  the number you were asked to pay."
- Numbers that matter are written as digits, grouped: 0900 000 001.
- USSD screens: at most 160 characters, options numbered, no punctuation tricks.

## Fixed sentences (use exactly, translate faithfully)

- After a report: "Report received. Your code is {code}. Do not contact or pay the seller."
- Blackmail first aid: "Do not pay. Do not delete the messages. Call 7711 (free) or police 991."
- Shield, after fingerprinting: "Your photo stayed on this phone. Only a short code was sent."
- Group notice from the bot: "A protected image was removed by Ashara."
- Alert to the owner: "1 attempt to post your photo was blocked."
- When nothing was found: "No warning signs found in what you shared. This is not a guarantee."
- Vault PIN warning: "If you forget this PIN, the screenshot cannot be recovered."
- Bank warning: "This account has been reported for blackmail or selling private images. Do you still want to continue?"

## Languages

- All text lives in `server/texts.json` as `{ "key": { "am": "", "om": "", "ti": "", "en": "" } }`.
  Pages and the USSD menu read from it. A missing translation falls back to Amharic.
- Never machine-translate silently. If you draft a translation, mark the key with
  `"_review": true` so a native speaker on the team checks it before the demo.
- Keep translations the same length or shorter than English where possible; test
  the longest one in the layout.
- Amharic and Tigrinya use Ethiopic script; Afaan Oromoo uses Latin (Qubee).
  Do not transliterate Amharic into Latin letters in the interface.

## Words to avoid

victim (say "the woman" or "you"), revenge porn (say "private images shared
without consent"), simply, just, easy, please, successfully, seamless, empower,
unlock, powerful, "click here".
