import { Send, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { MockAiBadge } from "@/components/Badges";
import { primaryButton } from "@/components/RouteActions";
import { useTransit } from "@/components/TransitProvider";
import { cn } from "@/lib/utils";
import type { Language } from "@/types";
import { answerQuery } from "@/utils/assistant";

interface Message {
  id: number;
  from: "user" | "helper";
  text: string;
}

const CHIPS: { en: string; hi: string }[] = [
  { en: "Cheapest route?", hi: "सबसे सस्ता रूट?" },
  { en: "Earliest departure?", hi: "सबसे पहली गाड़ी?" },
  { en: "Reach Prem Mandir?", hi: "प्रेम मंदिर कैसे पहुँचें?" },
  { en: "Visitor tips", hi: "आगंतुक सुझाव" },
];

const COPY = {
  en: {
    intro:
      "Hi! I'm a rule-based helper, not a real AI model. I answer only from this app's curated stops, routes, fares and static timings.",
    placeholder: "Ask e.g. GLA to Krishna Janmabhoomi",
    ask: "Ask",
    inputLabel: "Ask the route helper",
  },
  hi: {
    intro:
      "नमस्ते! मैं नियम-आधारित सहायक हूँ, असली AI मॉडल नहीं। मैं केवल इस ऐप के क्यूरेटेड स्टॉप, रूट, किराये और स्टैटिक समय से उत्तर देता हूँ।",
    placeholder: "पूछें, जैसे: जीएलए से जन्मभूमि",
    ask: "पूछें",
    inputLabel: "रूट सहायक से पूछें",
  },
} as const;

export function AssistantPanel({ fromId, toId }: { fromId: string; toId: string }) {
  const { db } = useTransit();
  const [lang, setLang] = useState<Language>("en");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const logRef = useRef<HTMLDivElement>(null);
  const copy = COPY[lang];

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages]);

  const ask = (question: string) => {
    const text = question.trim();
    if (!text) return;
    const answer = answerQuery(db, text, lang, { now: new Date(), fromStopId: fromId, toStopId: toId });
    setMessages((current) => {
      const base = current.length * 2;
      return [
        ...current,
        { id: base + 1, from: "user", text },
        { id: base + 2, from: "helper", text: answer },
      ];
    });
    setDraft("");
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    ask(draft);
  };

  return (
    <section className="surface p-4 sm:p-5" aria-labelledby="assistant-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="assistant-title" className="flex items-center gap-2 text-base font-bold text-foreground">
          <Sparkles className="size-4 text-primary" aria-hidden="true" />
          AI-Assisted Route Helper
        </h2>
        <div role="group" aria-label="Answer language" className="inline-flex rounded-full border border-border bg-background p-0.5">
          {(["en", "hi"] as const).map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={lang === code}
              onClick={() => setLang(code)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-bold transition-colors",
                lang === code ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {code === "en" ? "EN" : "हिंदी"}
            </button>
          ))}
        </div>
      </div>
      <MockAiBadge className="mt-2" />

      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label="Route helper conversation"
        className="mt-3 max-h-80 space-y-2 overflow-y-auto rounded-xl border border-border bg-background p-3"
      >
        <p className="rounded-xl rounded-tl-sm bg-card px-3 py-2 text-sm text-foreground shadow-soft">{copy.intro}</p>
        {messages.map((message) => (
          <p
            key={message.id}
            data-testid={message.from === "helper" ? "helper-answer" : "user-question"}
            className={cn(
              "whitespace-pre-line rounded-xl px-3 py-2 text-sm",
              message.from === "user"
                ? "ml-8 rounded-tr-sm bg-primary text-primary-foreground"
                : "mr-4 rounded-tl-sm bg-card text-foreground shadow-soft",
            )}
          >
            {message.text}
          </p>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {CHIPS.map((chip) => (
          <button
            key={chip.en}
            type="button"
            onClick={() => ask(chip[lang])}
            className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft"
          >
            {chip[lang]}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          aria-label={copy.inputLabel}
          placeholder={copy.placeholder}
          className="min-w-0 rounded-xl border border-input bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
        <button type="submit" className={primaryButton}>
          <Send className="size-4" aria-hidden="true" />
          {copy.ask}
        </button>
      </form>
    </section>
  );
}
