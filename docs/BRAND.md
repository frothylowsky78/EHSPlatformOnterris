# Brand Application

How the Onterris brand is applied in the platform UI, derived from
**Onterris Brand Guidelines — Logo Rules** and the supplied logo artwork.
This is an interim reference until the Brand MCP / full brand system is
available; treat the full guidelines as authoritative where they differ.

## Assets

Approved artwork lives in `web/public/brand/` (copied from the repo root):

- `onterris-positive.svg` — **positive** logo (navy wordmark) for **light**
  backgrounds.
- `onterris-negative.svg` — **negative** logo (white wordmark) for **dark**
  backgrounds.

The `<Logo>` component (`web/src/components/Logo.tsx`) renders these files
directly. Per the guidelines the logo is **never recreated or typeset** in
markup — always the artwork files.

## Color tokens (`web/tailwind.config.ts`)

| Token | Hex | Role |
|---|---|---|
| `navy` (DEFAULT / 800) | `#252d42` | Wordmark navy — primary chrome: nav, buttons, dark accents |
| `dot` (DEFAULT / 500) | `#5d9cec` | The "Pale Blue Dot" — brand accent, links, focus rings |
| `risk.green/yellow/orange/red` | — | **Functional** EHS risk signal, not brand |

Navy and Dot ship with tint/shade scales for hover and surface use.

### Why risk colors stay Red/Yellow/Green

Incident severity and status use Red/Yellow/Green because that is an EHS
**safety convention** (risk signalling), not decoration. Overriding it with
brand blues would reduce at-a-glance clarity for the EHS manager, so brand
colors are applied to *chrome and identity* while the semantic risk palette is
preserved for *risk*.

## Logo usage rules honored

- **Contrast:** positive on light, negative on dark (sidebar + login use
  positive on light surfaces).
- **One instance per view.**
- **Clear space** preserved via wrapper padding around the mark.
- **Minimum size:** the ™ lockup stays ≥110 px wide where shown (sidebar 140 px,
  login 150 px), keeping the ™ legible per the guideline.
- **No alteration:** not stretched, recolored, boxed, outlined, or shadowed.
- The Pale Blue Dot always remains blue.
- The product name ("EHS Platform") is a **separate label**, not merged into the
  logo lockup — confirm any formal sub-brand lockup with the brand team.

## Not yet specified (pending full guidelines / Brand MCP)

- **Typography.** The Logo-Rules section doesn't include the type system; the UI
  currently uses a system sans stack. Swap in the official brand typeface when
  the Typography section is available.
- **Extended UI palette** (surfaces, borders, states beyond navy/dot).
- **Iconography** and imagery guidance.

Tagline in use: **"For Planet & Progress."**
