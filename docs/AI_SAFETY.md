# AI Safety Policy — Compliance Advisor

The Compliance Advisor is the platform's AI feature. In EHS software, a
confidently wrong regulatory citation is not a harmless "hallucination" — it is
the kind of error that leads a customer to mis-manage a hazard or fail an
inspection. This document states the rules the advisor is built to, and why.

## The core rule: retrieve, don't invent

The advisor **must never emit a regulatory citation, code number, deadline, or
applicability determination that it generated from a model's memory.**

Instead it **retrieves** from `regulatory_citations`, a curated table where
every row has:

- a real regulation `code` (e.g. `29 CFR 1910.147`),
- an `agency` (OSHA, EPA, …),
- a human-written `summary`,
- a `source_url` pointing to the official text, and
- a `source_verified` boolean — **only verified rows may ever be surfaced.**

The prototype (`web/src/app/(app)/advisor/`) implements exactly this: it
keyword-matches the user's question against verified rows and returns them
verbatim, each linking to its official source. There is no generative step.

## Why this shape

| Risk with a naive LLM advisor | How this design removes it |
|---|---|
| Invents a plausible-looking CFR number | Citations come only from a vetted table; none can be fabricated |
| Cites a real rule that doesn't apply | Every result links to source so a human verifies applicability |
| States a deadline with false confidence | The advisor surfaces standards, not deadlines/determinations |
| Silent when nothing matches → user assumes "no rule applies" | Explicitly warns that absence of a match ≠ absence of a requirement |

## Guardrails in the product

1. **Grounding.** Answers are limited to `source_verified = true` rows.
2. **Attribution.** Every citation renders its code, agency, and a link to the
   official source.
3. **Honest framing.** The UI states the advisor is informational, not legal
   advice, and that a qualified EHS professional must confirm applicability.
4. **Safe empty state.** No match returns an explicit "do not assume none
   applies — consult a professional," never silence.

## Adding a language model later (safely)

A model may be layered on to *phrase* a conversational answer. The contract:

- The model is given **only** the retrieved verified citations as context.
- It may cite **only** those rows; any citation it emits must map to a returned
  `id`. Post-generation, drop or flag any citation not in the retrieved set.
- It must preserve every `source_url`.
- It must not assert deadlines, penalties, or applicability as fact — it frames
  them as "this standard may apply; confirm with your EHS lead."

Retrieval stays the source of truth. The model is a presentation layer over
verified data, never an authority on its own.

## Maintaining the citation library

`regulatory_citations` is a curated asset, not a scrape. Codes and URLs must be
verified against [eCFR](https://www.ecfr.gov/) and OSHA/EPA sources before a row
is marked `source_verified`, and re-verified on a schedule, since regulations
change. The Regulatory Change Monitor module (roadmap) will feed this process.
