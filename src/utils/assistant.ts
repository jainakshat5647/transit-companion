import { STOP_IDS } from "@/data/seed";
import type { Language, Route, TransitDb } from "@/types";
import { parseFare } from "@/utils/fares";
import { NO_DIRECT_MESSAGE, planJourney } from "@/utils/routing";
import {
  departuresFor,
  formatCountdown,
  getNextDeparture,
  weekdayOf,
  type NextDeparture,
} from "@/utils/schedule";

/**
 * Labelled Mock AI: a deterministic, rule-based query engine over the 5 tables.
 * No language model is called — the same question always gives the same answer
 * for the same data and clock time.
 */

export interface AssistantContext {
  now: Date;
  /** Planner selections, "" when unset. */
  fromStopId: string;
  toStopId: string;
}

const ALIASES: Record<string, string[]> = {
  s01: ["gla", "university", "campus", "जीएलए", "कैंपस", "यूनिवर्सिटी"],
  s02: ["chaumuha", "चौमुहां", "चौमुहा"],
  s03: ["akbarpur", "अकबरपुर"],
  s04: ["chhatikara", "chatikara", "छटीकरा"],
  s05: ["prem mandir", "प्रेम मंदिर"],
  s06: ["iskcon", "इस्कॉन"],
  s07: ["akshay patra", "अक्षय पात्र"],
  s08: ["highway plaza", "mandi chauraha", "मंडी"],
  s09: ["goverdhan", "govardhan", "गोवर्धन"],
  s10: ["bhuteshwar", "भूतेश्वर"],
  s11: ["mathura junction", "mathura jn", "junction", "mathura station", "जंक्शन", "स्टेशन"],
  s12: ["janmabhoomi", "janmbhoomi", "janmabhumi", "जन्मभूमि", "deeg gate"],
};

const KEYWORDS = {
  tips: ["tip", "visitor", "advice", "सुझाव", "टिप", "सलाह"],
  cheapest: ["cheap", "budget", "lowest", "sasta", "सस्ता", "सस्ती", "कम किराया"],
  earliest: ["earliest", "first", "early", "pehli", "पहली", "सबसे पहले", "जल्दी"],
  fare: ["fare", "price", "cost", "kiraya", "किराया", "₹"],
  schedule: ["time", "timing", "schedule", "when", "next", "समय", "कब", "अगली"],
} as const;

const includesAny = (query: string, words: readonly string[]) => words.some((w) => query.includes(w));

function detectStops(db: TransitDb, query: string): string[] {
  const hits: { id: string; index: number }[] = [];
  for (const stop of db.stops) {
    const terms = [stop.name.toLowerCase(), ...(ALIASES[stop.id] ?? [])];
    const positions = terms.map((t) => query.indexOf(t)).filter((i) => i >= 0);
    if (positions.length > 0) hits.push({ id: stop.id, index: Math.min(...positions) });
  }
  return hits.sort((a, b) => a.index - b.index).map((h) => h.id);
}

function resolvePair(db: TransitDb, mentioned: string[], ctx: AssistantContext): [string, string] | null {
  const [first, second] = mentioned;
  if (first && second) return [first, second];
  if (first) {
    const preferred = ctx.fromStopId && ctx.fromStopId !== first ? ctx.fromStopId : STOP_IDS.gla;
    const from = preferred === first ? STOP_IDS.mathuraJunction : preferred;
    return db.stops.some((s) => s.id === from) ? [from, first] : null;
  }
  if (ctx.fromStopId && ctx.toStopId && ctx.fromStopId !== ctx.toStopId) {
    return [ctx.fromStopId, ctx.toStopId];
  }
  return null;
}

const stopName = (db: TransitDb, id: string) => db.stops.find((s) => s.id === id)?.name ?? id;

function countdown(next: NextDeparture | null, lang: Language): string {
  if (lang === "en") return formatCountdown(next);
  if (!next) return "कोई स्टैटिक समय दर्ज नहीं है";
  if (next.dayOffset === 0) {
    return next.minutesAway === 0
      ? "अभी रवाना हो रही है • स्टैटिक शेड्यूल"
      : `अगली ${next.minutesAway} मिनट में (${next.time}) • स्टैटिक शेड्यूल`;
  }
  if (next.dayOffset === 1) return `अगली गाड़ी कल ${next.time} बजे`;
  return `अगली गाड़ी ${next.weekday} को ${next.time} बजे`;
}

const footer = (lang: Language) =>
  lang === "en"
    ? "Source: curated static dataset (5 tables) — not live tracking."
    : "स्रोत: क्यूरेटेड स्टैटिक डेटा (5 टेबल) — लाइव ट्रैकिंग नहीं।";

function routeLine(db: TransitDb, route: Route, ctx: AssistantContext, lang: Language): string {
  return `• ${route.label}\n  ${route.fare_note}\n  ${countdown(getNextDeparture(db, route.id, ctx.now), lang)}`;
}

function journeyAnswer(db: TransitDb, pair: [string, string], ctx: AssistantContext, lang: Language): string {
  const [from, to] = pair;
  const plan = planJourney(db, from, to);
  const heading =
    lang === "en"
      ? `${stopName(db, from)} → ${stopName(db, to)}`
      : `${stopName(db, from)} से ${stopName(db, to)}`;
  if (plan.direct.length > 0) {
    const lines = plan.direct.slice(0, 2).map((m) => {
      const stops =
        lang === "en"
          ? `${m.intermediateStops} intermediate stop${m.intermediateStops === 1 ? "" : "s"}`
          : `बीच में ${m.intermediateStops} स्टॉप`;
      return `${routeLine(db, m.route, ctx, lang)}\n  ${stops}`;
    });
    const intro = lang === "en" ? "Direct route found:" : "सीधा रूट उपलब्ध है:";
    return [heading, intro, ...lines, footer(lang)].join("\n");
  }
  const transfer = plan.transfers[0];
  if (transfer) {
    const body =
      lang === "en"
        ? `${NO_DIRECT_MESSAGE}.\nSmart 1-Transfer Option: take "${transfer.first.route.label}" to ${transfer.transferStop.name}, then change to "${transfer.second.route.label}".`
        : `इस क्रम में कोई सीधा रूट नहीं मिला।\nस्मार्ट 1-ट्रांसफर विकल्प: "${transfer.first.route.label}" से ${transfer.transferStop.name} तक जाएँ, फिर "${transfer.second.route.label}" लें।`;
    const first = countdown(getNextDeparture(db, transfer.first.route.id, ctx.now), lang);
    return [heading, body, `${lang === "en" ? "First leg" : "पहला चरण"}: ${first}`, footer(lang)].join("\n");
  }
  return [
    heading,
    lang === "en"
      ? `${NO_DIRECT_MESSAGE}, and no 1-transfer option exists in the curated network.`
      : "इस क्रम में न सीधा रूट है, न 1-ट्रांसफर विकल्प।",
    footer(lang),
  ].join("\n");
}

function candidateRoutes(db: TransitDb, pair: [string, string] | null): Route[] {
  if (!pair) return db.routes;
  const direct = planJourney(db, pair[0], pair[1]).direct.map((m) => m.route);
  return direct.length > 0 ? direct : db.routes;
}

function cheapestAnswer(db: TransitDb, pair: [string, string] | null, ctx: AssistantContext, lang: Language): string {
  const routes = candidateRoutes(db, pair)
    .map((route) => ({ route, shared: parseFare(route.fare_note).shared }))
    .filter((r): r is { route: Route; shared: number } => r.shared !== null);
  const min = Math.min(...routes.map((r) => r.shared));
  const winners = routes.filter((r) => r.shared === min);
  if (winners.length === 0) {
    return lang === "en" ? "No fares are listed yet." : "अभी कोई किराया दर्ज नहीं है।";
  }
  const scope = pair
    ? `${stopName(db, pair[0])} → ${stopName(db, pair[1])}`
    : lang === "en"
      ? "the whole network"
      : "पूरा नेटवर्क";
  const intro =
    lang === "en"
      ? `Cheapest shared fare for ${scope}: ₹${min} per seat`
      : `${scope} के लिए सबसे सस्ता शेयर्ड किराया: ₹${min} प्रति सीट`;
  return [intro, ...winners.map((w) => routeLine(db, w.route, ctx, lang)), footer(lang)].join("\n");
}

function earliestAnswer(db: TransitDb, pair: [string, string] | null, ctx: AssistantContext, lang: Language): string {
  const today = weekdayOf(ctx.now);
  const firsts = candidateRoutes(db, pair)
    .map((route) => ({ route, time: departuresFor(db, route.id, today)[0] }))
    .filter((r): r is { route: Route; time: string } => r.time !== undefined)
    .sort((a, b) => a.time.localeCompare(b.time));
  const first = firsts[0];
  if (!first) {
    return lang === "en" ? "No departures are listed for today." : "आज के लिए कोई समय दर्ज नहीं है।";
  }
  const intro =
    lang === "en"
      ? `Earliest static departure today (${today}): ${first.time}`
      : `आज (${today}) की सबसे पहली स्टैटिक गाड़ी: ${first.time}`;
  const lines = firsts
    .slice(0, 3)
    .map((f) => `• ${f.time} — ${f.route.label}\n  ${countdown(getNextDeparture(db, f.route.id, ctx.now), lang)}`);
  return [intro, ...lines, footer(lang)].join("\n");
}

function faresAnswer(db: TransitDb, lang: Language): string {
  const intro = lang === "en" ? "Fare notes for every curated route:" : "सभी रूटों के किराये:";
  return [intro, ...db.routes.map((r) => `• ${r.label}\n  ${r.fare_note}`), footer(lang)].join("\n");
}

function tipsAnswer(db: TransitDb, lang: Language): string {
  const cheapest = Math.min(
    ...db.routes.map((r) => parseFare(r.fare_note).shared).filter((n): n is number => n !== null),
  );
  const lines =
    lang === "en"
      ? [
          "Visitor tips:",
          `• Shared autos charge per seat (from ₹${cheapest}); agree on a reserved-auto fare before boarding.`,
          "• Carry small change or use UPI — most drivers accept it.",
          "• Timings here are a static reference; shared autos usually leave once they fill up, so reach the stop 10 minutes early.",
          "• Last listed departures are around 20:00–20:30. Plan the return leg before evening darshan.",
          "• For temples, get down at Chhatikara Crossing and change towards Prem Mandir or ISKCON.",
          "• Travelling as a group of 3–4? A reserved auto split is often close to the shared fare — see the fare split calculator in Route Details.",
        ]
      : [
          "आगंतुकों के लिए सुझाव:",
          `• शेयर्ड ऑटो प्रति सीट किराया लेते हैं (₹${cheapest} से शुरू); रिज़र्व ऑटो का किराया बैठने से पहले तय करें।`,
          "• खुले पैसे रखें या UPI से भुगतान करें।",
          "• यहाँ के समय स्टैटिक संदर्भ हैं; शेयर्ड ऑटो भरने पर चलते हैं, इसलिए 10 मिनट पहले पहुँचें।",
          "• आख़िरी गाड़ियाँ लगभग 20:00–20:30 तक हैं। शाम के दर्शन से पहले वापसी की योजना बना लें।",
          "• मंदिरों के लिए छटीकरा क्रॉसिंग पर उतरकर प्रेम मंदिर या इस्कॉन की ओर बदलें।",
          "• 3–4 लोगों का समूह हो तो रिज़र्व ऑटो बाँटकर लगभग शेयर्ड किराये जितना पड़ता है।",
        ];
  return [...lines, footer(lang)].join("\n");
}

export function answerQuery(db: TransitDb, rawQuery: string, lang: Language, ctx: AssistantContext): string {
  const query = rawQuery.toLowerCase().trim();
  if (!query) {
    return lang === "en" ? "Please type a question or tap a quick chip." : "कृपया कोई प्रश्न लिखें या ऊपर का चिप दबाएँ।";
  }
  const mentioned = detectStops(db, query);
  const pair = resolvePair(db, mentioned, ctx);

  if (includesAny(query, KEYWORDS.tips)) return tipsAnswer(db, lang);
  if (includesAny(query, KEYWORDS.cheapest)) return cheapestAnswer(db, mentioned.length > 0 ? pair : null, ctx, lang);
  if (includesAny(query, KEYWORDS.earliest)) return earliestAnswer(db, mentioned.length > 0 ? pair : null, ctx, lang);
  if (mentioned.length > 0 && pair) return journeyAnswer(db, pair, ctx, lang);
  if (includesAny(query, KEYWORDS.fare)) return faresAnswer(db, lang);
  if (includesAny(query, KEYWORDS.schedule)) return earliestAnswer(db, pair, ctx, lang);

  return lang === "en"
    ? [
        "I can only answer from the curated dataset. Try:",
        "• “Cheapest route?” or “Cheapest route to Prem Mandir”",
        "• “Earliest departure?”",
        "• “GLA to Krishna Janmabhoomi” (I’ll find direct or 1-transfer options)",
        "• “Visitor tips”",
        footer(lang),
      ].join("\n")
    : [
        "मैं केवल क्यूरेटेड डेटा से उत्तर दे सकता हूँ। ऐसे पूछें:",
        "• “सबसे सस्ता रूट?”",
        "• “सबसे पहली गाड़ी?”",
        "• “जीएलए से जन्मभूमि”",
        "• “आगंतुकों के लिए सुझाव”",
        footer(lang),
      ].join("\n");
}
