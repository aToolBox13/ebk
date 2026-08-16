import { useEffect, useState } from "react";
import { X, GraduationCap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Term = { position: number; term: string; definition: string };

function dayOfYear(d = new Date()) {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
}

export function TermOfDayBar() {
  const today = new Date().toISOString().slice(0, 10);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [term, setTerm] = useState<Term | null>(null);

  useEffect(() => {
    const last = typeof window !== "undefined" ? localStorage.getItem("ykb-term-dismissed") : null;
    setDismissed(last === today);
  }, [today]);

  // Fetch the term for today. We cycle by (dayOfYear - 1) mod count.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Get total count so we can wrap around when we exceed 365 (or however many exist).
      const { count } = await supabase
        .from("terms_of_day")
        .select("id", { count: "exact", head: true });
      const total = count ?? 0;
      if (!total) return;
      const idx = ((dayOfYear() - 1) % total + total) % total;
      const { data } = await supabase
        .from("terms_of_day")
        .select("position, term, definition")
        .eq("position", idx)
        .maybeSingle();
      if (!cancelled && data) setTerm(data as Term);
    })();
    return () => { cancelled = true; };
  }, [today]);

  if (dismissed || !term) return null;

  function close() {
    localStorage.setItem("ykb-term-dismissed", today);
    setDismissed(true);
  }

  return (
    <>
      <div className="relative z-40 bg-primary/15 border-b border-primary/30">
        <div className="mx-auto max-w-2xl px-3 py-1.5 flex items-center gap-2 text-xs">
          <GraduationCap className="size-3.5 text-primary shrink-0" />
          <button
            onClick={() => setOpen(true)}
            className="flex-1 text-left truncate font-medium"
          >
            <span className="text-primary font-bold uppercase tracking-wider text-[10px] mr-2">Term of the day</span>
            <span className="font-semibold">{term.term}</span>
            <span className="text-muted-foreground"> — tap to learn</span>
          </button>
          <button onClick={close} aria-label="Dismiss" className="p-1 -mr-1 text-muted-foreground hover:text-foreground">
            <X className="size-3.5" />
          </button>
        </div>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          style={{ paddingTop: "max(1rem, env(safe-area-inset-top))", paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
          onClick={() => setOpen(false)}
        >
          <div
            className="glass rounded-3xl p-6 max-w-md w-full border border-primary/30 max-h-[80dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-primary">Term of the day</div>
              <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>
            <h3 className="text-2xl font-bold mb-2">{term.term}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{term.definition}</p>
            <button
              onClick={() => { close(); setOpen(false); }}
              className="mt-5 w-full rounded-xl bg-primary text-primary-foreground py-2.5 text-sm font-semibold"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
