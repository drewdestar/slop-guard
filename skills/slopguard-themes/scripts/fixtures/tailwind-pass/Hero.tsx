import { useState } from "react";

type HeroProps = { onBegin?: () => void; entries: Array<{ id: string; label: string }> };

export function Hero({ onBegin, entries }: HeroProps) {
  const [begun, setBegun] = useState<boolean>(false);
  const begin = () => {
    setBegun(true);
    if (onBegin && entries.length > 0) onBegin();
  };
  return (
    <section className="mx-auto grid min-h-dvh max-w-6xl items-center gap-12 px-6 md:grid-cols-2">
      <div>
        <h1 className="font-display text-5xl text-ink">Tide tables the whole crew can read</h1>
        <p className="mt-4 text-lg text-muted">Write the reading once and the whole watch sees it.</p>
        <button
          type="button"
          onClick={begin}
          disabled={begun}
          className="mt-8 h-12 rounded-md bg-accent px-5 text-accent-ink transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:translate-y-px disabled:cursor-not-allowed motion-reduce:transition-none"
        >
          Open the tide table
        </button>
        <ul className="mt-8 space-y-2">
          {entries.map((e) => (
            <li key={e.id} className="text-sm text-muted">{e.label}</li>
          ))}
        </ul>
      </div>
      <figure data-slot="hero" className="aspect-[4/3] rounded-lg bg-well" />
    </section>
  );
}
