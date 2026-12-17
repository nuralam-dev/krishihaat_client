"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Bot, Leaf, LoaderCircle, MapPin, Send, ShoppingBasket, Sprout } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { AccessTokenError, getAccessToken, useSession } from "@/lib/auth-client";
import {
  assistantMessageSchema, HarvestAssistantError, requestHarvestAssistant,
  type RecommendedHarvestBatch,
} from "@/lib/harvest-assistant";
import { RecommendedHarvestCard } from "./RecommendedHarvestCard";

const loginHref = `/login?returnTo=${encodeURIComponent("/harvest-assistant")}`;
const suggestions = [
  { text: "Find vegetables available in Dhaka.", icon: MapPin },
  { text: "Show me upcoming fruit harvests.", icon: Sprout },
  { text: "Help me find rice within my budget.", icon: ShoppingBasket },
  { text: "সিলেটে কোন সবজির ব্যাচ পাওয়া যাচ্ছে?", icon: Leaf },
];
type SessionState = "checking" | "error" | "guest" | "restricted" | "buyer";
type ChatMessage =
  | { id: string; role: "user"; content: string }
  | { id: string; role: "assistant"; content: string; recommendedBatches: RecommendedHarvestBatch[] };
type ChatError = { message: string; status?: number };

export function HarvestAssistant() {
  const { data: session, isPending, isRefetching, error, refetch } = useSession();
  const sessionState: SessionState = isPending || isRefetching ? "checking" : error ? "error"
    : !session?.user ? "guest" : session.user.role === "user" ? "buyer" : "restricted";
  return <AssistantChat key={session?.user ? `${session.user.id}:${session.user.role}` : "guest"}
    sessionState={sessionState} onRetrySession={() => { void refetch().catch(() => {}); }} />;
}

function AssistantChat({ sessionState, onRetrySession }: { sessionState: SessionState; onRetrySession: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ChatError | null>(null);
  const lock = useRef(false);
  const request = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const history = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const buyer = sessionState === "buyer";
  const canSend = buyer && !pending && Boolean(draft.trim());

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; request.current?.abort(); };
  }, []);
  useEffect(() => {
    const region = history.current;
    if (!region) return;
    region.scrollTo({ top: region.scrollHeight, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [messages, pending]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!buyer || lock.current || pending) return;
    const parsed = assistantMessageSchema.safeParse({ message: draft });
    if (!parsed.success) {
      setError({ message: parsed.error.issues[0].message, status: 400 });
      textarea.current?.focus();
      return;
    }
    const message = parsed.data.message;
    const controller = new AbortController();
    request.current = controller;
    lock.current = true;
    setPending(true);
    setError(null);
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content: message };
    setMessages((previous) => {
      const last = previous.at(-1);
      return last?.role === "user" && last.content === message ? previous : [...previous, userMessage];
    });
    try {
      const token = await getAccessToken();
      const result = await requestHarvestAssistant(message, token, controller.signal);
      if (!mounted.current || controller.signal.aborted) return;
      setMessages((previous) => [...previous, {
        id: crypto.randomUUID(), role: "assistant", content: result.reply,
        recommendedBatches: result.recommendedBatches,
      }]);
      setDraft("");
    } catch (reason) {
      if (mounted.current && !controller.signal.aborted) setError({
        message: reason instanceof Error && reason.message ? reason.message : "Unable to get a reply. Please try again.",
        status: reason instanceof HarvestAssistantError || reason instanceof AccessTokenError ? reason.status : undefined,
      });
    } finally {
      lock.current = false;
      if (mounted.current) setPending(false);
      if (request.current === controller) request.current = null;
    }
  }

  function chooseSuggestion(text: string) {
    if (lock.current) return;
    setDraft(text);
    setError(null);
    textarea.current?.focus();
  }

  return <section aria-labelledby="assistant-heading" className="mx-auto w-full min-w-0 max-w-4xl py-3 sm:py-6">
    <div className="mb-6 text-center">
      <h1 id="assistant-heading" className="text-3xl font-bold tracking-tight text-primary sm:text-4xl">Harvest Assistant</h1>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">Find produce by crop, district, price or harvest date. Ask in English or বাংলা.</p>
    </div>
    <div className="min-w-0 overflow-hidden rounded-3xl border border-primary/10 bg-card">
      {messages.length === 0 ? <div className="px-5 py-8 text-center sm:px-8 sm:py-10">
        <span className="mx-auto mb-5 flex size-16 items-center justify-center rounded-full bg-secondary text-primary"><Bot className="size-8" aria-hidden="true" strokeWidth={1.75} /></span>
        <h2 className="text-2xl font-semibold tracking-tight text-primary">What’s growing on your mind?</h2>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">Choose a question to get started, or write your own below.</p>
        <div className="mx-auto mt-6 grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
          {suggestions.map(({ text, icon: Icon }) => <Button key={text} type="button" variant="outline" disabled={pending}
            onClick={() => chooseSuggestion(text)} className="h-auto min-h-16 min-w-0 justify-start gap-3 rounded-2xl border-primary/10 bg-background/50 px-4 py-3 text-left whitespace-normal motion-reduce:transition-none">
            <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" /><span lang={/[\u0980-\u09ff]/u.test(text) ? "bn" : "en"} className="min-w-0 break-words text-sm font-normal leading-relaxed">{text}</span>
          </Button>)}
        </div>
      </div> : <div ref={history} role="log" aria-label="Harvest assistant conversation" aria-live="polite" aria-relevant="additions" className="max-h-[60dvh] min-h-64 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-6">
        {messages.map((message) => <article key={message.id} aria-label={message.role === "user" ? "Your message" : "Harvest Assistant reply"} className={`flex min-w-0 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
          <div className={`min-w-0 space-y-3 ${message.role === "assistant" && message.recommendedBatches.length > 0 ? "w-full max-w-full" : "max-w-[92%] sm:max-w-[85%]"}`}>
            <div className={`min-w-0 rounded-2xl px-4 py-3 ${message.role === "user" ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border border-primary/10 bg-background text-foreground"}`}>
              <p className={`mb-1.5 text-xs font-semibold ${message.role === "user" ? "text-primary-foreground/80" : "text-primary"}`}>{message.role === "user" ? "You" : "Harvest Assistant"}</p>
              <p dir="auto" lang={/[\u0980-\u09ff]/u.test(message.content) ? "bn" : "en"} className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere] sm:text-base">{message.content}</p>
            </div>
            {message.role === "assistant" && message.recommendedBatches.length > 0 && <ul role="list" aria-label="Recommended harvests" className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
              {message.recommendedBatches.map((batch) => <li key={batch.batchId} className="min-w-0"><RecommendedHarvestCard batch={batch} /></li>)}
            </ul>}
          </div>
        </article>)}
        {pending && <p role="status" className="flex items-center gap-2 text-sm text-primary"><LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />Finding harvests…</p>}
      </div>}

      <div className="space-y-3 border-t border-primary/10 bg-background/40 p-4 sm:p-5">
        {sessionState === "checking" && <p role="status" className="text-sm text-muted-foreground">Checking your account…</p>}
        {sessionState === "guest" && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/10 bg-secondary/50 p-3">
          <p className="text-sm text-primary">Log in with a buyer account to chat.</p>
          <Link href={loginHref} prefetch={false} className={buttonVariants({ className: "rounded-full px-5 motion-reduce:transition-none" })}>Log in to chat</Link>
        </div>}
        {sessionState === "restricted" && <p role="status" className="rounded-xl border border-primary/10 bg-secondary/50 p-3 text-sm text-primary">Harvest Assistant is available to buyer accounts. You can still <Link href="/harvest-batches" className="font-medium underline underline-offset-4">explore harvests</Link>.</p>}
        {sessionState === "error" && <div className="flex flex-wrap items-center gap-3"><p role="alert" className="text-sm text-destructive">Unable to verify your session.</p><Button type="button" variant="outline" onClick={onRetrySession}>Retry account check</Button></div>}
        {error && <div id="assistant-error" role="alert" className="rounded-xl border border-destructive/15 bg-destructive/5 p-3 text-sm text-destructive">
          <p>{error.message}</p>
          {error.status === 401 && <Link href={loginHref} prefetch={false} className="mt-2 inline-flex min-h-11 items-center font-medium underline underline-offset-4">Log in again</Link>}
          {error.status === 403 && <p className="mt-2">A buyer account is required to send messages.</p>}
        </div>}
        <form noValidate onSubmit={send} aria-label="Send a message to Harvest Assistant" aria-busy={pending} className="space-y-2">
          <label htmlFor="assistant-message" className="sr-only">Your message</label>
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
            <textarea ref={textarea} id="assistant-message" name="message" value={draft} maxLength={500} rows={3} dir="auto"
              placeholder="Ask about produce, districts, prices or harvest dates…"
              readOnly={!buyer} disabled={pending || sessionState === "checking"}
              aria-describedby={`assistant-message-hint${error ? " assistant-error" : ""}`}
              aria-invalid={error?.status === 400}
              className="form-control min-h-24 flex-1 resize-y bg-card"
              onChange={(event) => { setDraft(event.target.value); setError(null); }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) {
                  event.preventDefault();
                  if (canSend) event.currentTarget.form?.requestSubmit();
                }
              }} />
            <Button type="submit" disabled={!canSend} className="min-h-11 gap-2 rounded-full px-5 motion-reduce:transition-none">
              {pending ? <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
              {pending ? "Sending…" : "Send"}
            </Button>
          </div>
          <div id="assistant-message-hint" className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
            <span>English or বাংলা · Enter to send · Shift+Enter for a new line</span><span className="tabular-nums">{draft.length}/500</span>
          </div>
        </form>
      </div>
    </div>
  </section>;
}
