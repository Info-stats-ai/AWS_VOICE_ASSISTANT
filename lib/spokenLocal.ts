import type { LocalPlace } from "./types";

const INTRO: Record<string, (n: number) => string> = {
  en: (n) => `I found ${n} places near you. `,
  es: (n) => `Encontré ${n} sitios. `,
  fr: (n) => `J'ai trouvé ${n} lieux. `,
  de: (n) => `Ich habe ${n} Orte gefunden. `,
  pt: (n) => `Encontrei ${n} locais. `,
  hi: (n) => `मुझे ${n} जगहें मिलीं। `,
  zh: (n) => `找到${n}个地点。`,
  ja: (n) => `${n}件のスポットが見つかりました。`,
  ko: (n) => `${n}곳을 찾았습니다. `,
  ar: (n) => `وجدت ${n} أماكن. `,
};

const TOP: Record<string, string> = {
  en: "Top result",
  es: "Mejor",
  fr: "Meilleur",
  de: "Top",
  pt: "Principal",
  hi: "सबसे ऊपर",
  zh: "首选",
  ja: "トップ",
  ko: "첫",
  ar: "أعلى",
};

export function buildLocalGuideSpoken(
  places: LocalPlace[],
  languageCode: string,
): string {
  if (places.length === 0) {
    if (languageCode === "es") return "No encontré resultados.";
    if (languageCode === "fr") return "Aucun résultat trouvé.";
    return "I couldn't find any places for that search.";
  }
  const intro =
    (INTRO[languageCode] ?? INTRO.en)(places.length) +
    (TOP[languageCode] ?? TOP.en) +
    ": " +
    places[0].name +
    ". " +
    places[0].address.split(",").slice(0, 2).join(",") +
    ".";
  return intro;
}
