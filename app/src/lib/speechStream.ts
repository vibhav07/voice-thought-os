import type { IntentType, LifeProfile } from "../types";
import { localRouteTranscriptMulti } from "./localRouter";

export type SpeechRecognitionResultItem = {
  isFinal: boolean;
  0: { transcript: string; confidence?: number };
};

export type SpeechRecognitionEventLike = {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultItem>;
};

export type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onaudiostart?: (() => void) | null;
  onsoundstart?: (() => void) | null;
  onspeechstart?: (() => void) | null;
  onspeechend?: (() => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
};

export interface StreamWord {
  id: string;
  index: number;
  text: string;
  isFinal: boolean;
}

export interface PreviewCard {
  id: string;
  domain: "work" | "personal";
  intent: IntentType;
  projectName: string;
  title: string;
  rawSnippet: string;
}

export function extractSpeechSegments(
  results: ArrayLike<SpeechRecognitionResultItem>
): { finalText: string; interimText: string; fullText: string } {
  let finalChunk = "";
  let interimChunk = "";

  for (let i = 0; i < results.length; i++) {
    const item = results[i];
    const text = item?.[0]?.transcript?.trim() || "";
    if (!text) continue;
    if (item.isFinal) {
      finalChunk += `${text} `;
    } else {
      interimChunk += `${text} `;
    }
  }

  const finalText = finalChunk.trim();
  const interimText = interimChunk.trim();
  const fullText = [finalText, interimText].filter(Boolean).join(" ").trim();
  return { finalText, interimText, fullText };
}

export function tokenizeWords(finalText: string, interimText: string): StreamWord[] {
  const finalTokens = finalText.trim() ? finalText.trim().split(/\s+/) : [];
  const interimTokens = interimText.trim() ? interimText.trim().split(/\s+/) : [];

  const words: StreamWord[] = [];
  for (let i = 0; i < finalTokens.length; i++) {
    words.push({
      id: `w-${i}`,
      index: i,
      text: finalTokens[i],
      isFinal: true,
    });
  }
  for (let j = 0; j < interimTokens.length; j++) {
    const idx = finalTokens.length + j;
    words.push({
      id: `w-${idx}`,
      index: idx,
      text: interimTokens[j],
      isFinal: false,
    });
  }
  return words;
}

export function buildStreamPreviewCards(
  transcript: string,
  existingProjects: string[] = [],
  userProfile?: LifeProfile
): PreviewCard[] {
  const trimmed = transcript.trim();
  if (!trimmed) return [];
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  if (wordCount < 2) return [];

  try {
    const routed = localRouteTranscriptMulti(trimmed, {
      existing_projects: existingProjects,
      user_profile: userProfile,
    });
    return routed.slice(0, 4).map((t, idx) => ({
      id: t.id || `preview-${idx}`,
      domain: t.domain === "work" ? "work" : "personal",
      intent: t.intent,
      projectName: t.project_name || t.project_tag || "General Inbox",
      title: t.title || trimmed.split(/\s+/).slice(0, 6).join(" "),
      rawSnippet: t.raw_transcript || "",
    }));
  } catch {
    return [];
  }
}

export function assignWordsToCards(
  words: StreamWord[],
  cards: PreviewCard[]
): number[] {
  if (words.length === 0) return [];
  if (cards.length <= 1) return words.map(() => 0);

  // Build character ranges for each word inside the joined lowercase transcript
  const wordRanges: { start: number; end: number }[] = [];
  let cursor = 0;
  const fullLower = words.map((w) => w.text.toLowerCase()).join(" ");
  for (const w of words) {
    const len = w.text.length;
    wordRanges.push({ start: cursor, end: cursor + len });
    cursor += len + 1;
  }

  // Locate each card's snippet inside fullLower
  const cardSpans: { cardIdx: number; start: number; end: number }[] = [];
  let searchFrom = 0;
  for (let c = 0; c < cards.length; c++) {
    const snippet = cards[c].rawSnippet.trim().toLowerCase();
    if (!snippet) continue;
    const probe = snippet.length > 32 ? snippet.slice(0, 32) : snippet;
    let foundAt = fullLower.indexOf(probe, searchFrom);
    if (foundAt === -1) foundAt = fullLower.indexOf(probe);
    if (foundAt !== -1) {
      cardSpans.push({
        cardIdx: c,
        start: foundAt,
        end: foundAt + snippet.length,
      });
      searchFrom = Math.min(fullLower.length, foundAt + Math.max(1, probe.length));
    }
  }

  // If we matched spans cleanly, map each word by midpoint (with nearest-span fallback)
  if (cardSpans.length >= 2) {
    return wordRanges.map((range) => {
      const mid = (range.start + range.end) / 2;
      for (const span of cardSpans) {
        if (mid >= span.start && mid <= span.end) {
          return span.cardIdx;
        }
      }
      let bestCard = cardSpans[0].cardIdx;
      let bestDist = Infinity;
      for (const span of cardSpans) {
        const dist = Math.min(Math.abs(mid - span.start), Math.abs(mid - span.end));
        if (dist < bestDist) {
          bestDist = dist;
          bestCard = span.cardIdx;
        }
      }
      return bestCard;
    });
  }

  // Fallback: proportional word slices across cards
  return words.map((_, i) =>
    Math.min(cards.length - 1, Math.floor((i * cards.length) / words.length))
  );
}
