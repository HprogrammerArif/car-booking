"use client";

import { Fragment, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Check, ChevronDown, Link2, ListChecks, Mail, Phone, Search, SearchX, X } from "lucide-react";
import { EASE, MaskLines } from "@/components/landing/reveal";
import { BRAND } from "@/lib/config";
import { HELP_TOPICS, POPULAR_ARTICLES, type HelpArticle, type HelpTopic } from "@/lib/help-content";
import { cn } from "@/lib/utils";

const ALL = HELP_TOPICS.flatMap((t) => t.articles.map((a) => ({ ...a, topic: t })));
const BY_ID = new Map(ALL.map((a) => [a.id, a]));
const TOPIC_IDS = new Set(HELP_TOPICS.map((t) => t.id));
const tel = BRAND.supportPhone.replace(/[^\d+]/g, "");

const words = (q: string) => q.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Articles containing every word: question matches first, then answers. Only
 * if nothing matches does a topic name count ("refunds" → that whole topic).
 */
function search(terms: string[]) {
  const has = (text: string) => terms.every((w) => text.toLowerCase().includes(w));
  const inText = ALL.filter((a) => has(`${a.q} ${a.a}`));
  if (!inText.length) return ALL.filter((a) => has(`${a.q} ${a.a} ${a.topic.label}`));
  return [...inText.filter((a) => has(a.q)), ...inText.filter((a) => !has(a.q))];
}

/** Wraps each searched word in <mark>. */
function Highlight({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return <>{text}</>;
  const parts = text.split(new RegExp(`(${terms.map(escape).join("|")})`, "gi"));
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? <mark key={i} className="rounded bg-primary/35 px-0.5 text-foreground">{p}</mark> : <Fragment key={i}>{p}</Fragment>,
      )}
    </>
  );
}

/**
 * The whole help center: search in the hero, shortcuts, then every article by
 * topic. Desktop browses with a sticky topic list; phones get topic tiles and
 * a sticky chip bar. Searching swaps the topics for one list of matches.
 */
export function HelpCenter() {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const terms = useMemo(() => words(deferred), [deferred]);
  const searching = terms.length > 0;
  const results = useMemo(() => (searching ? search(terms) : []), [terms, searching]);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = useCallback((id: string) => setOpen((s) => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  }), []);
  const input = useRef<HTMLInputElement>(null);

  // `/help#refund-timing` opens that article and brings it into view; `#payments` jumps to the topic.
  const goTo = useCallback((id: string, smooth = true) => {
    if (BY_ID.has(id)) {
      setQuery("");
      setOpen((s) => new Set(s).add(id));
    }
    if (!BY_ID.has(id) && !TOPIC_IDS.has(id)) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
    }));
  }, []);
  useEffect(() => {
    const fromHash = () => { const id = decodeURIComponent(location.hash.slice(1)); if (id) goTo(id, false); };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [goTo]);

  // Desktop: "/" focuses the search, like most help centers.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const jump = (id: string) => {
    history.replaceState(null, "", `#${id}`);
    goTo(id);
  };

  return (
    <>
      {/* ---------- Hero with search ---------- */}
      <section className="dark relative isolate overflow-hidden bg-background text-foreground">
        <div aria-hidden className="absolute -top-40 right-0 -z-10 size-[42rem] rounded-full bg-primary/10 blur-[140px]" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(color-mix(in_oklch,var(--foreground)_5%,transparent)_1px,transparent_1px),linear-gradient(90deg,color-mix(in_oklch,var(--foreground)_5%,transparent)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
        <div className="mx-auto max-w-3xl px-4 pt-10 pb-24 text-center sm:pt-14 md:pt-20 md:pb-32">
          <p className="eyebrow mb-4 sm:mb-5">Help center</p>
          <h1 className="display text-[2.5rem] md:text-7xl">
            <MaskLines lines={["How can we", <span key="b" className="text-muted-foreground">help you today?</span>]} />
          </h1>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.3, ease: EASE }}>
            <form role="search" onSubmit={(e) => e.preventDefault()} className="relative mx-auto mt-8 max-w-2xl sm:mt-10">
              <label htmlFor="help-search" className="sr-only">Search help articles</label>
              <Search aria-hidden className="pointer-events-none absolute left-5 top-1/2 z-10 size-5 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={input}
                id="help-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search help, e.g. refund"
                autoComplete="off"
                enterKeyHint="search"
                className="h-14 w-full rounded-full border bg-card/80 pl-13 pr-14 text-base shadow-lg outline-none backdrop-blur transition-colors placeholder:text-muted-foreground focus:border-primary/60 focus:ring-4 focus:ring-primary/15 md:h-16 md:text-lg [&::-webkit-search-cancel-button]:hidden"
              />
              {query ? (
                <button type="button" onClick={() => { setQuery(""); input.current?.focus(); }} aria-label="Clear search" className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                  <X className="size-5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-5 top-1/2 hidden -translate-y-1/2 rounded-md border px-2 py-0.5 font-mono text-xs text-muted-foreground md:block">/</kbd>
              )}
            </form>
            <div className="-mx-4 mt-5 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
              <span className="shrink-0 text-xs text-muted-foreground">Popular:</span>
              {POPULAR_ARTICLES.map((id) => (
                <button key={id} type="button" onClick={() => jump(id)} className="min-h-9 shrink-0 rounded-full border bg-card/60 px-3.5 text-xs transition-colors hover:border-primary/50 hover:bg-card sm:text-sm">
                  {BY_ID.get(id)!.q.replace(/\?$/, "")}
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ---------- Shortcuts, overlapping the hero ---------- */}
      <div className={cn("relative z-10 mx-auto -mt-14 max-w-site px-4 md:-mt-16", searching && "hidden")}>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Shortcut href="/dashboard/customer?view=rides" icon={ListChecks} title="My rides" text="Track, cancel or get a receipt" />
          <Shortcut href="/book" icon={ArrowRight} title="Book a ride" text="Upfront price in seconds" />
          <Shortcut href={`mailto:${BRAND.supportEmail}`} icon={Mail} title="Email us" text={BRAND.supportEmail} />
          <Shortcut href={`tel:${tel}`} icon={Phone} title="Call us" text={BRAND.supportPhone} />
        </ul>
      </div>

      {/* ---------- Articles ---------- */}
      <section className={cn("mx-auto max-w-site px-4 py-12 md:py-20", searching && "relative z-10 -mt-16 pt-0 md:-mt-20 md:pt-0")} aria-label="Help articles">
        {searching ? (
          <SearchResults results={results} query={deferred.trim()} terms={terms} onClear={() => { setQuery(""); input.current?.focus(); }} />
        ) : (
          <Browse open={open} toggle={toggle} jump={jump} />
        )}
      </section>
    </>
  );
}

function Shortcut({ href, icon: Icon, title, text }: { href: string; icon: typeof Mail; title: string; text: string }) {
  const external = href.startsWith("mailto:") || href.startsWith("tel:");
  const body = (
    <>
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-brand-ink transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><Icon className="size-5" /></span>
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        <span className="block truncate text-xs text-muted-foreground sm:text-sm">{text}</span>
      </span>
    </>
  );
  const cls = "group flex h-full flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-md sm:flex-row sm:items-center sm:p-5";
  return <li>{external ? <a href={href} className={cls}>{body}</a> : <Link href={href} className={cls}>{body}</Link>}</li>;
}

/* ---------- Browsing by topic ---------- */

function Browse({ open, toggle, jump }: { open: Set<string>; toggle: (id: string) => void; jump: (id: string) => void }) {
  const [active, setActive] = useState(HELP_TOPICS[0].id);
  const chips = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target.id, e.isIntersecting);
      const first = HELP_TOPICS.find((t) => seen.get(t.id));
      if (first) setActive(first.id);
      else if (scrollY < (document.getElementById(HELP_TOPICS[0].id)?.offsetTop ?? 0)) setActive(HELP_TOPICS[0].id);
    }, { rootMargin: "-140px 0px -55% 0px" });
    for (const t of HELP_TOPICS) { const el = document.getElementById(t.id); if (el) io.observe(el); }
    return () => io.disconnect();
  }, []);

  // Phones: keep the current topic's chip in view.
  useEffect(() => {
    const bar = chips.current;
    const chip = bar?.querySelector<HTMLElement>(`[data-topic="${active}"]`);
    if (bar && chip) bar.scrollTo({ left: chip.offsetLeft - bar.clientWidth / 2 + chip.clientWidth / 2, behavior: "smooth" });
  }, [active]);

  return (
    <>
      {/* Phones and tablets: every topic at a glance. */}
      <div className="lg:hidden">
        <h2 className="eyebrow mb-4">Browse by topic</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {HELP_TOPICS.map((t) => (
            <button key={t.id} type="button" onClick={() => jump(t.id)} className="flex min-h-28 flex-col items-start justify-between gap-3 rounded-2xl border bg-card p-4 text-left transition-colors hover:border-primary/50">
              <span className="grid size-10 place-items-center rounded-xl bg-muted"><t.icon className="size-5" /></span>
              <span>
                <span className="block text-sm font-semibold leading-snug">{t.label}</span>
                <span className="block text-xs text-muted-foreground">{t.articles.length} articles</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Phones and tablets: a topic bar that stays under the header while reading. */}
      <div className="sticky top-16 z-20 -mx-4 mt-8 border-y bg-background/90 backdrop-blur md:top-20 lg:hidden">
        <div ref={chips} className="flex gap-1.5 overflow-x-auto px-4 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {HELP_TOPICS.map((t) => (
            <button
              key={t.id} type="button" data-topic={t.id} onClick={() => jump(t.id)}
              aria-current={active === t.id ? "location" : undefined}
              className={cn("min-h-9 shrink-0 rounded-full px-3.5 text-sm transition-colors", active === t.id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted")}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-10 lg:mt-0 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-16">
        {/* Desktop: the topic list stays beside the articles. */}
        <nav aria-label="Help topics" className="hidden lg:block">
          <div className="sticky top-28">
            <p className="eyebrow mb-4">Topics</p>
            <ul className="space-y-1">
              {HELP_TOPICS.map((t) => (
                <li key={t.id}>
                  <a
                    href={`#${t.id}`}
                    onClick={(e) => { e.preventDefault(); jump(t.id); }}
                    aria-current={active === t.id ? "location" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                      active === t.id ? "bg-card font-medium shadow-sm ring-1 ring-border" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <t.icon className={cn("size-4 shrink-0", active === t.id && "text-brand-ink")} />
                    <span className="flex-1">{t.label}</span>
                    <span className="font-mono text-xs text-muted-foreground">{t.articles.length}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="space-y-12 md:space-y-16">
          {HELP_TOPICS.map((t) => <TopicSection key={t.id} topic={t} open={open} toggle={toggle} />)}
        </div>
      </div>
    </>
  );
}

function TopicSection({ topic, open, toggle }: { topic: HelpTopic; open: Set<string>; toggle: (id: string) => void }) {
  return (
    <section id={topic.id} aria-labelledby={`${topic.id}-h`} className="scroll-mt-36 md:scroll-mt-40 lg:scroll-mt-28">
      <div className="mb-4 flex items-center gap-3 md:mb-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-brand-ink"><topic.icon className="size-5" /></span>
        <div className="min-w-0">
          <h2 id={`${topic.id}-h`} className="text-xl font-semibold tracking-tight md:text-2xl">{topic.label}</h2>
          <p className="text-sm text-muted-foreground">{topic.blurb}</p>
        </div>
      </div>
      <ul className="overflow-hidden rounded-2xl border bg-card">
        {topic.articles.map((a) => <Article key={a.id} article={a} open={open.has(a.id)} onToggle={() => toggle(a.id)} />)}
      </ul>
    </section>
  );
}

/* ---------- One question and its answer ---------- */

function Article({ article, open, onToggle, terms = [], topicLabel }: {
  article: HelpArticle; open: boolean; onToggle?: () => void; terms?: string[]; topicLabel?: string;
}) {
  const [copied, setCopied] = useState(false);
  const panel = `${article.id}-panel`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}/help#${article.id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* Clipboard blocked: nothing to do. */ }
  };
  return (
    <li id={article.id} className="scroll-mt-36 border-b last:border-b-0 md:scroll-mt-40 lg:scroll-mt-28">
      <h3>
        <button
          id={`${article.id}-q`} type="button" onClick={onToggle} aria-expanded={open} aria-controls={panel} disabled={!onToggle}
          className="flex min-h-14 w-full items-center gap-4 px-4 py-4 text-left transition-colors hover:bg-muted/50 disabled:cursor-default disabled:hover:bg-transparent sm:px-6"
        >
          <span className="min-w-0 flex-1">
            {topicLabel && <span className="mb-1 block text-xs font-medium text-brand-ink">{topicLabel}</span>}
            <span className="block font-medium leading-snug"><Highlight text={article.q} terms={terms} /></span>
          </span>
          {onToggle && (
            <span className={cn("grid size-8 shrink-0 place-items-center rounded-full border transition-transform duration-300", open && "rotate-180 border-primary/50 bg-primary/10")}>
              <ChevronDown className="size-4" />
            </span>
          )}
        </button>
      </h3>
      <div id={panel} role="region" aria-labelledby={`${article.id}-q`} hidden={!open} className="px-4 pb-5 sm:px-6">
        <p className="max-w-2xl leading-relaxed text-muted-foreground"><Highlight text={article.a} terms={terms} /></p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {article.links?.map((l) => (
            <Link key={l.href + l.label} href={l.href} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors hover:border-primary/50 hover:bg-primary/5">
              {l.label}<ArrowRight className="size-3.5" />
            </Link>
          ))}
          <button type="button" onClick={copy} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
            {copied ? <><Check className="size-4 text-brand-ink" />Link copied</> : <><Link2 className="size-4" />Copy link</>}
          </button>
        </div>
      </div>
    </li>
  );
}

/* ---------- Search ---------- */

function SearchResults({ results, query, terms, onClear }: {
  results: (HelpArticle & { topic: HelpTopic })[]; query: string; terms: string[]; onClear: () => void;
}) {
  return (
    <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border bg-card shadow-lg">
      <div className="flex items-center justify-between gap-4 border-b px-4 py-3 sm:px-6">
        <h2 aria-live="polite" className="text-base font-semibold md:text-lg">
          {results.length ? `${results.length} ${results.length === 1 ? "answer" : "answers"} for “${query}”` : `No answers for “${query}”`}
        </h2>
        <button type="button" onClick={onClear} className="min-h-10 shrink-0 rounded-full px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">Clear</button>
      </div>
      {results.length ? (
        <ul>
          {results.map((a) => <Article key={a.id} article={a} open terms={terms} topicLabel={a.topic.label} />)}
        </ul>
      ) : (
        <div className="p-8 text-center">
          <SearchX className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-medium">Try different words, or ask us directly.</p>
          <p className="mt-1 text-sm text-muted-foreground">Have your ride reference ready if it&apos;s about a booking (it starts with RZV-).</p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <a href={`mailto:${BRAND.supportEmail}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground"><Mail className="size-4" />Email support</a>
            <a href={`tel:${tel}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border px-5 text-sm font-medium"><Phone className="size-4" />Call {BRAND.supportPhone}</a>
          </div>
        </div>
      )}
    </div>
  );
}
