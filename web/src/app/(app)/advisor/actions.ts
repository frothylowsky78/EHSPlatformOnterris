"use server";

import { createClient } from "@/lib/supabase/server";
import type { RegulatoryCitation } from "@/lib/types";

export interface AdvisorResult {
  query: string;
  citations: RegulatoryCitation[];
  note: string;
}

// Common EHS stop-words we don't want to match on.
const STOP = new Set([
  "the", "a", "an", "of", "for", "and", "or", "to", "in", "on", "is", "are",
  "what", "how", "do", "i", "we", "my", "our", "with", "about", "regulation",
  "regulations", "rule", "rules", "osha", "epa", "requirement", "requirements",
]);

/**
 * Retrieval-grounded advisor. It does NOT generate free-form regulatory claims.
 * It searches the vetted `regulatory_citations` table (source_verified = true)
 * for relevant standards and returns them verbatim with links to the source.
 *
 * This is the safe seam described in docs/AI_SAFETY.md: a language model can
 * later be layered on top to *phrase* an answer, but it must cite only the rows
 * returned here — never invent a citation.
 */
export async function askAdvisor(_prev: unknown, formData: FormData): Promise<AdvisorResult> {
  const query = String(formData.get("query") ?? "").trim();
  const supabase = await createClient();

  const keywords = query
    .toLowerCase()
    .replace(/[^a-z0-9\s.]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));

  if (keywords.length === 0) {
    return {
      query,
      citations: [],
      note: "Enter a topic (e.g. \"lockout tagout\", \"forklift\", \"chemical labeling\").",
    };
  }

  // Build an OR filter across code/title/summary for each keyword.
  const or = keywords
    .flatMap((k) => [
      `title.ilike.%${k}%`,
      `summary.ilike.%${k}%`,
      `code.ilike.%${k}%`,
    ])
    .join(",");

  const { data } = await supabase
    .from("regulatory_citations")
    .select("*")
    .eq("source_verified", true)
    .or(or)
    .returns<RegulatoryCitation[]>();

  const citations = data ?? [];
  return {
    query,
    citations,
    note:
      citations.length > 0
        ? "These verified standards may apply. This is informational, not legal advice — confirm applicability with a qualified EHS professional."
        : "No matching verified standard in the reference library. Do not assume none applies — consult a qualified EHS professional.",
  };
}
