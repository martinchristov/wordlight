import "server-only";
import type { Brief, Detail } from "@/lib/types";
import { norm } from "@/lib/tokenize";

// Demo data used when OPENAI_API_KEY is not set, so the UI works offline.
// Covers the Spanish → English sample text only.

interface Entry {
  brief: Brief;
  detail: Detail;
}

function E(
  lemma: string,
  partOfSpeech: string,
  pronunciation: string,
  translation: string,
  gloss: string,
  senses: string[],
  examples: [string, string][],
  forms: string[],
  usageNote: string,
  related: string[],
): Entry {
  return {
    brief: { lemma, partOfSpeech, pronunciation, translation, gloss },
    detail: {
      senses: senses.map((meaning) => ({ meaning, note: "" })),
      patterns: [],
      examples: examples.map(([text, translation]) => ({ text, translation })),
      forms,
      usageNote,
      related: related.map((term) => ({ term, translation: "" })),
    },
  };
}

const DARSE = E("darse cuenta (de)", "verb phrase", "ˈdaɾse ˈkwenta", "to realize", "To become aware of something.",
  ["to realize, to become aware (of)", "to notice"],
  [["Me di cuenta de mi error.", "I realized my mistake."], ["¿Te has dado cuenta de la hora?", "Have you noticed the time?"]],
  ["me doy cuenta", "te das cuenta", "se dio cuenta", "darme cuenta"],
  "The pronoun follows the person: darme, darte, darse… False friend: “realizar” means to carry out, not to realize.",
  ["notar", "percatarse", "enterarse"]);
const POCO = E("poco a poco", "adverb phrase", "ˈpoko a ˈpoko", "little by little", "Gradually, step by step.",
  ["gradually", "slowly, bit by bit"], [["Poco a poco, la ciudad se despertó.", "Little by little, the city woke up."]],
  [], "Often opens a sentence to show slow change over time.", ["paso a paso", "gradualmente"]);
const ALFIN = E("al fin y al cabo", "idiom", "al ˈfin i al ˈkabo", "after all", "At the end of the day; when everything is considered.",
  ["after all", "at the end of the day"], [["Al fin y al cabo, es tu decisión.", "At the end of the day, it’s your decision."]],
  [], "Usually followed by a comma and a conclusion.", ["después de todo", "en definitiva"]);
const ECHAR = E("echarse a reír", "verb phrase", "eˈtʃaɾse a reˈiɾ", "to burst out laughing", "Imperfect: “everyone would burst out laughing”.",
  ["to burst out laughing", "to start laughing suddenly"], [["Cuando lo vio, se echó a reír.", "When she saw it, she burst out laughing."]],
  ["me echo a reír", "se echó a reír", "se echaban a reír"],
  "“Echarse a + infinitive” = to suddenly start doing something: echarse a llorar (to burst into tears).", ["reírse", "carcajada"]);
const FORMA = E("formar parte (de)", "verb phrase", "foɾˈmaɾ ˈpaɾte", "to be part (of)", "To belong to or be included in something.",
  ["to be part of", "to belong to"], [["Formo parte del equipo.", "I’m part of the team."]],
  ["formo parte", "forma parte", "formaba parte"], "de + el contracts to “del”: forma parte del camino.", ["pertenecer", "integrar"]);
const AVECES = E("a veces", "adverb phrase", "a ˈβeθes", "sometimes", "On some occasions.",
  ["sometimes", "at times"], [["A veces cocino, a veces pido comida.", "Sometimes I cook, sometimes I order food."]],
  [], "Plural of “vez” (time, occasion): una vez, dos veces.", ["de vez en cuando", "siempre"]);
const EQUIV = E("equivocarse", "verb (reflexive)", "ekiβoˈkaɾse", "to get it wrong", "Imperfect: “I would get things wrong”.",
  ["to make a mistake", "to be wrong", "to get the wrong… (equivocarse de + noun)"],
  [["Me equivoqué de tren.", "I took the wrong train."], ["Si me equivoco, corrígeme.", "If I’m wrong, correct me."]],
  ["me equivoco", "te equivocas", "se equivocó", "me equivocaba"], "Spelling change: c → qu before e (me equivoqué).", ["equivocación", "error", "acertar"]);

const DICT: Record<string, Entry> = {
  "darme cuenta": DARSE, "darme cuenta de": DARSE,
  "poco a poco": POCO, "al fin y al cabo": ALFIN,
  "se echaban a reír": ECHAR, "echaban a reír": ECHAR,
  "forma parte": FORMA, "forma parte del": FORMA,
  "a veces": AVECES,
  equivocaba: EQUIV, "me equivocaba": EQUIV, equivocarse: EQUIV,
  "llegué": E("llegar", "verb", "ʎeˈɣe", "I arrived", "Preterite, 1st person singular: “I arrived”.",
    ["to arrive (at a place)", "to reach (a goal, an amount)", "to come (a time, a moment)"],
    [["¿A qué hora llega el tren?", "What time does the train arrive?"], ["Llegamos a un acuerdo.", "We reached an agreement."]],
    ["llego", "llegas", "llegó", "llegué", "llegaré", "llegado"], "Spelling change: g → gu before e keeps the hard sound (llegué).", ["llegada", "venir"]),
  "sabía": E("saber", "verb", "saˈβi.a", "I knew", "Imperfect: “I knew” (an ongoing state in the past).",
    ["to know (a fact)", "to know how to (+ infinitive)", "to taste (of / like)"],
    [["No sé dónde está.", "I don’t know where it is."], ["¿Sabes nadar?", "Can you swim?"]],
    ["sé", "sabes", "sabe", "supe", "sabía", "sabré", "sabido"], "Saber is for facts and skills; conocer is for people and places.", ["conocer", "sabor"]),
  "mañana": E("mañana", "noun, feminine · adverb", "maˈɲana", "morning", "“Cada mañana” — every morning.",
    ["morning", "tomorrow (adverb)", "the future (el mañana)"], [["Nos vemos mañana por la mañana.", "See you tomorrow morning."]],
    ["la mañana", "las mañanas"], "With an article it is the morning; without, it usually means tomorrow.", ["madrugada", "tarde"]),
  camarero: E("camarero", "noun, masculine", "kamaˈɾeɾo", "waiter", "A person who serves in a bar or restaurant.",
    ["waiter, bartender", "steward (on a ship)"], [["El camarero nos trajo la cuenta.", "The waiter brought us the bill."]],
    ["camarero", "camarera", "camareros"], "In much of Latin America “mesero” is more common.", ["mesero", "barra"]),
  "corregía": E("corregir", "verb", "koreˈxi.a", "corrected (me)", "Imperfect: “he used to correct (me)”.",
    ["to correct (mistakes)", "to mark, to grade", "to adjust"], [["¿Puedes corregir mi texto?", "Can you correct my text?"]],
    ["corrijo", "corriges", "corrigió", "corregía", "corregido"], "Stem-changing (e → i) and g → j before a and o.", ["corrección", "correcto"]),
  paciencia: E("paciencia", "noun, feminine", "paˈθjenθja", "patience", "“Con paciencia” — patiently.",
    ["patience", "calm tolerance"], [["Ten paciencia, ya llega.", "Be patient, it’s on its way."]],
    ["paciencia", "paciente", "pacientemente"], "“Con + noun” often works like an English adverb.", ["paciente", "impaciencia"]),
  aprender: E("aprender", "verb", "apɾenˈdeɾ", "to learn", "To acquire knowledge or a skill.",
    ["to learn", "to learn how to (aprender a + infinitive)"], [["Quiero aprender a cocinar.", "I want to learn to cook."]],
    ["aprendo", "aprendes", "aprendió", "aprendido"], "Use “aprender a” before an infinitive.", ["aprendizaje", "enseñar"]),
  idioma: E("idioma", "noun, masculine", "iˈðjoma", "language", "A language spoken by a people or nation.",
    ["language"], [["Habla cuatro idiomas.", "She speaks four languages."]],
    ["el idioma", "los idiomas"], "Masculine despite ending in -a: el idioma, el problema.", ["lengua", "lenguaje"]),
  sino: E("sino", "conjunction", "ˈsino", "but (rather)", "Corrects a negative: not X, but Y.",
    ["but rather (after a negative)", "except", "fate (el sino)"], [["No es rojo sino azul.", "It isn’t red but blue."]],
    [], "Use “sino”, not “pero”, when the first part is negated and the second replaces it.", ["pero"]),
  camino: E("camino", "noun, masculine", "kaˈmino", "journey", "Figurative here: the process of learning.",
    ["path, road", "way, route", "journey, process"], [["Vamos por buen camino.", "We’re on the right track."]],
    ["el camino", "los caminos"], "“Por el camino” means on the way.", ["caminar", "sendero"]),
};

export const MOCK_PHRASES = [
  "al fin y al cabo", "se echaban a reír", "poco a poco", "darme cuenta de", "forma parte del", "A veces",
];

const SENTENCES: Record<string, string> = {
  "cuando llegué a sevilla": "When I arrived in Seville, I knew almost no Spanish.",
  "cada mañana tomaba un": "Every morning I had a coffee in the same bar, and the waiter patiently corrected me.",
  "poco a poco empecé a": "Little by little I began to realize that learning a language isn’t about memorizing lists, but about living the words.",
  "a veces me equivocaba": "Sometimes I got things wrong and everyone burst out laughing, but I never felt ridiculous.",
  "al fin y al cabo equivocarse": "After all, making mistakes is part of the journey.",
};

function placeholder(term: string): Entry {
  return {
    brief: {
      lemma: term,
      partOfSpeech: "",
      pronunciation: "",
      translation: "[AI translation]",
      gloss: "Demo mode: add OPENAI_API_KEY to .env.local for real results.",
    },
    detail: { senses: [], patterns: [], examples: [], forms: [], usageNote: "", related: [] },
  };
}

export function mockBrief(term: string): Brief {
  return (DICT[norm(term)] ?? placeholder(term)).brief;
}

export function mockDetail(term: string): Detail {
  return (DICT[norm(term)] ?? placeholder(term)).detail;
}

export function mockSentence(sentence: string): string {
  const n = norm(sentence);
  const key = Object.keys(SENTENCES).find((k) => n.startsWith(k));
  return key ? SENTENCES[key] : "[AI sentence translation]";
}
