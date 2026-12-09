import { isWord, tokenizeParagraphs } from "@/lib/tokenize";

/** Title for a tile: the first sentence (or line), trimmed to ~60 characters. */
export function deriveTitle(body: string): string {
  const first = body.trim().split(/\n/)[0] ?? "";
  const sentence = first.match(/^.*?[.!?…؟。](?=\s|$)/u)?.[0] ?? first;
  const clean = sentence.replace(/\s+/g, " ").trim();
  if (clean.length <= 60) return clean || "Untitled";
  const cut = clean.slice(0, 60);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 30 ? cut.slice(0, lastSpace) : cut).replace(/[,;:]$/, "")}…`;
}

export function countWords(body: string): number {
  return tokenizeParagraphs(body).flat().filter(isWord).length;
}
