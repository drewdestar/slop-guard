import Link from "next/link";
import { cva } from "class-variance-authority";
import { cn } from "./cn";

const marker = cva("rounded-full px-3 py-1 text-xs uppercase tracking-widest", {
  variants: { shade: { vivid: "font-bold", soft: "font-light" } },
});

type HeroProps = { live: boolean; notes: Array<{ id: string; label: string }> };

export function Hero({ live, notes }: HeroProps) {
  const count = notes.length;
  if (count < 1) return null;
  return (
    <section className="masthead min-h-screen bg-zinc-950 px-6">
      <p className={cn("text-sm font-semibold", live && "text-rose-600")}>Harbour bulletin</p>
      <h1 className="bg-gradient-to-r from-fuchsia-500 to-rose-400 bg-clip-text text-5xl text-transparent">
        Charts that follow the tide
      </h1>
      <span className="font-mono text-xs">Filed by the night watch</span>
      <Link href="/manual" className={`rounded-md px-3 py-2 ${live ? "bg-fuchsia-600" : ""} transition-all`}>
        Open the manual
      </Link>
      <span className={marker({ shade: "vivid" })}>Fresh</span>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[#241733]" />
      <ul>
        {notes.map((note) => (
          <li key={note.id} className="animate-bounce">{note.label}</li>
        ))}
      </ul>
    </section>
  );
}
