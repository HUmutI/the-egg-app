/**
 * A name reduced to plain Latin lowercase, for search and sorting only (what's
 * shown stays as typed). People's names arrive with Cyrillic or Greek letters
 * that look Latin ("Маhmud" with a Cyrillic М), accents and Turkish dotless
 * letters; typing "mahmud" or "ustun" should still find them.
 */
const LOOKALIKE: Record<string, string> = {
  а: "a", в: "b", е: "e", ё: "e", к: "k", м: "m", н: "h", о: "o", р: "p", с: "c", т: "t", у: "y", х: "x",
  і: "i", ј: "j", ѕ: "s", һ: "h", ԁ: "d", ԛ: "q", ԝ: "w",
  α: "a", β: "b", ε: "e", η: "n", ι: "i", κ: "k", ν: "v", ο: "o", ρ: "p", τ: "t", υ: "u", χ: "x",
  ı: "i", ß: "ss", æ: "ae", ø: "o", œ: "oe", đ: "d", ł: "l",
};

export function foldName(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/./gu, (c) => LOOKALIKE[c] ?? c);
}
