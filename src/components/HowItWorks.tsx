import { useEffect, useState } from "react";
import { TrendingUp, Wallet, Zap, Trophy, GraduationCap } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

// auth.tsx sets this flag right after a NEW account is created. Logging in never sets it.
const SHOW_KEY = "ebk_show_tutorial";

const SLIDES = [
  {
    icon: TrendingUp,
    title: "Trade players like stocks",
    body: "Every NBA player has a price that moves with real performance. Buy low, sell high, and grow your portfolio.",
  },
  {
    icon: Wallet,
    title: "Start with virtual cash",
    body: "You begin with a starting balance of play money. Build your portfolio from the Marketplace and track it on your Dashboard.",
  },
  {
    icon: Zap,
    title: "News moves the market",
    body: "Hot streaks, injuries and big headlines shift prices. Most importantly, each game played influences stock prices.",
  },
  {
    icon: Trophy,
    title: "Compete with friends",
    body: "Create or join a league, then climb the standings and the global leaderboards by net worth.",
  },
  {
    icon: GraduationCap,
    title: "Learn as you play",
    body: "Transcend traditional fandom while learning at the same time! Check the Lessons tab for quick investing basics, and stay literate with the Term-of-the-Day. EBK is a fantasy simulation: no real money is involved.",
  },
];

function shouldShow(): boolean {
  try {
    return localStorage.getItem(SHOW_KEY) === "1";
  } catch {
    return false;
  }
}

function clearFlag() {
  try {
    localStorage.removeItem(SHOW_KEY);
  } catch {
    /* ignore */
  }
}

export function HowItWorks() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (shouldShow()) setOpen(true);
  }, []);

  const close = () => {
    clearFlag();
    setOpen(false);
  };

  const last = step === SLIDES.length - 1;
  const slide = SLIDES[step];
  const Icon = slide.icon;

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
      <DialogContent className="max-w-sm rounded-2xl text-center">
        <div className="mx-auto mt-2 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          <Icon className="h-8 w-8" />
        </div>
        <DialogTitle className="mt-4 text-xl font-bold">{slide.title}</DialogTitle>
        <DialogDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {slide.body}
        </DialogDescription>

        <div className="mt-5 flex justify-center gap-1.5">
          {SLIDES.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${i === step ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/30"}`}
            />
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <button
            onClick={close}
            className="px-3 py-2 text-sm text-muted-foreground"
          >
            Skip
          </button>
          <button
            onClick={() => (last ? close() : setStep(step + 1))}
            className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            {last ? "Start trading" : "Next"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}