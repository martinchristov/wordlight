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

/**
 * URL-safe slug from a title: lowercase ASCII words joined by "-", at most ~6 words.
 * Accents are stripped and Cyrillic/Turkish letters transliterated; scripts with no
 * Latin form (e.g. Arabic) give "", and the server then uses a random slug.
 */
export function slugify(title: string): string {
  const latin = [...title.toLowerCase().normalize("NFKD")]
    .map((ch) => TRANSLIT[ch] ?? ch)
    .join("")
    .replace(/[\u0300-\u036f]/g, "");
  return latin
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, 6)
    .join("-")
    .slice(0, 60)
    .replace(/-+$/, "");
}

const TRANSLIT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l",
  м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch",
  ш: "sh", щ: "sht", ъ: "a", ь: "y", ю: "yu", я: "ya", ё: "yo", ы: "y", э: "e",
  ı: "i", ß: "ss", æ: "ae", ø: "o", œ: "oe", ł: "l", đ: "d", ð: "d", þ: "th",
};

export function countWords(body: string): number {
  return tokenizeParagraphs(body).flat().filter(isWord).length;
}
