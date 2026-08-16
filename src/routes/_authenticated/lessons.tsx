import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, ChevronRight, GraduationCap, Sparkles, X, ArrowLeft, ArrowRight, Award, Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { LESSONS, LESSON_REWARD, QUIZ_PASS_THRESHOLD, type Lesson } from "@/lib/lessons";
import { formatCurrency } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/lessons")({
  head: () => ({ meta: [{ title: "Learn · EBK" }] }),
  component: Lessons,
});

function Lessons() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [active, setActive] = useState<Lesson | null>(null);

  const completionsQ = useQuery({
    queryKey: ["lesson-completions", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("lesson_completions")
        .select("lesson_id")
        .eq("user_id", user!.id);
      return new Set((data ?? []).map((d) => d.lesson_id));
    },
  });

  const done = completionsQ.data ?? new Set<string>();
  const totalDone = done.size;
  const totalEarned = totalDone * LESSON_REWARD;

  async function completeLesson(id: string) {
    if (!user) return;
    if (done.has(id)) {
      toast.info("You've already earned the reward for this lesson.");
      setActive(null);
      return;
    }
    const { error: e1 } = await supabase
      .from("lesson_completions")
      .insert({ user_id: user.id, lesson_id: id });
    if (e1 && !e1.message.includes("duplicate")) {
      toast.error(e1.message);
      return;
    }
    const { data: prof } = await supabase.from("profiles").select("balance").eq("id", user.id).single();
    const newBal = (prof?.balance ?? 0) + LESSON_REWARD;
    await supabase.from("profiles").update({ balance: newBal }).eq("id", user.id);
    toast.success(`+${formatCurrency(LESSON_REWARD)} Draft Bucks earned!`);
    qc.invalidateQueries({ queryKey: ["lesson-completions"] });
    qc.invalidateQueries({ queryKey: ["profile"] });
    setActive(null);
  }

  return (
    <AppShell title="Learn">
      <div className="glass rounded-3xl p-6 mb-6 flex items-center gap-4">
        <div className="size-14 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
          <GraduationCap className="size-7" />
        </div>
        <div className="flex-1">
          <div className="text-xs uppercase tracking-widest text-muted-foreground font-semibold">
            Progress · {totalDone}/{LESSONS.length}
          </div>
          <div className="text-lg font-bold">Earned {formatCurrency(totalEarned)} so far</div>
          <div className="text-xs text-muted-foreground">
            {formatCurrency(LESSON_REWARD)} per lesson · pass {QUIZ_PASS_THRESHOLD}/5 to claim
          </div>
        </div>
      </div>

      <div className="space-y-3 mb-4">
        {LESSONS.map((l) => {
          const isDone = done.has(l.id);
          return (
            <button
              key={l.id}
              onClick={() => setActive(l)}
              className="w-full glass rounded-2xl overflow-hidden hover:bg-surface-2 transition text-left group"
            >
              <div className="relative h-32 overflow-hidden">
                <img
                  src={l.hero}
                  alt={l.title}
                  loading="lazy"
                  width={1280}
                  height={720}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
                <div className="absolute bottom-2 left-3 flex items-center gap-2">
                  {isDone && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/90 text-primary-foreground text-[10px] font-bold uppercase tracking-wider px-2 py-0.5">
                      <Check className="size-3" /> Done
                    </span>
                  )}
                </div>
              </div>
              <div className="p-4 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="font-semibold truncate">{l.title}</div>
                  <div className="text-xs text-muted-foreground truncate">{l.subtitle}</div>
                  <div className="text-[10px] text-muted-foreground mt-1 uppercase tracking-widest">
                    {l.minutes} min · {l.steps.length} sections · 5-question quiz · +{formatCurrency(LESSON_REWARD)}
                  </div>
                </div>
                <ChevronRight className="size-5 text-muted-foreground shrink-0" />
              </div>
            </button>
          );
        })}
      </div>

      {active && (
        <LessonPlayer
          lesson={active}
          alreadyDone={done.has(active.id)}
          onClose={() => setActive(null)}
          onComplete={() => completeLesson(active.id)}
        />
      )}
    </AppShell>
  );
}

type QuizState = {
  answers: (number | null)[];
  checked: boolean;
};

function LessonPlayer({
  lesson,
  alreadyDone,
  onClose,
  onComplete,
}: {
  lesson: Lesson;
  alreadyDone: boolean;
  onClose: () => void;
  onComplete: () => void;
}) {
  const totalStages = lesson.steps.length + 1; // steps + quiz screen
  const [stage, setStage] = useState(0);
  const [quiz, setQuiz] = useState<QuizState>({
    answers: Array(lesson.quiz.length).fill(null),
    checked: false,
  });

  const inQuiz = stage === lesson.steps.length;
  const progress = ((stage + 1) / totalStages) * 100;

  const correctCount = quiz.answers.reduce<number>(
    (acc, a, i) => (a === lesson.quiz[i].correctIndex ? acc + 1 : acc),
    0,
  );
  const allAnswered = quiz.answers.every((a) => a !== null);
  const passed = quiz.checked && correctCount >= QUIZ_PASS_THRESHOLD;

  return (
    <div
      className="fixed inset-0 z-50 bg-background flex flex-col animate-in fade-in"
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
        minHeight: "100dvh",
      }}
    >
      <header className="flex items-center justify-between p-4 border-b border-border">
        <button onClick={onClose} className="rounded-full glass p-2" aria-label="Close">
          <X className="size-4" />
        </button>
        <div className="text-xs uppercase tracking-widest text-muted-foreground font-semibold truncate max-w-[60%]">
          {lesson.title}
        </div>
        <div className="size-8" />
      </header>
      <div className="h-1 bg-surface-2">
        <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
      </div>

      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl w-full p-6">
          {!inQuiz && (
            <div className="animate-fade-in">
              {stage === 0 && (
                <img
                  src={lesson.hero}
                  alt={lesson.title}
                  loading="lazy"
                  width={1280}
                  height={720}
                  className="w-full h-48 object-cover rounded-2xl mb-6"
                />
              )}
              <div className="text-xs font-bold uppercase tracking-widest text-primary mb-2">
                Section {stage + 1} of {lesson.steps.length}
              </div>
              <h2 className="text-2xl font-bold mb-4">{lesson.steps[stage].heading}</h2>
              <div className="text-base leading-relaxed text-foreground/85 whitespace-pre-line">
                {lesson.steps[stage].body}
              </div>
              {lesson.steps[stage].example && (
                <div className="mt-5 rounded-2xl border border-primary/30 bg-primary/5 p-4">
                  <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-widest mb-2">
                    <Lightbulb className="size-3.5" /> Worked example
                  </div>
                  <div className="text-sm leading-relaxed text-foreground/85">
                    {lesson.steps[stage].example}
                  </div>
                </div>
              )}
            </div>
          )}
          {inQuiz && (
            <div className="animate-fade-in">
              <div className="inline-flex items-center gap-2 rounded-full bg-primary/15 text-primary px-3 py-1 text-xs font-bold uppercase tracking-widest mb-4">
                <Sparkles className="size-3.5" /> Final quiz · answer {QUIZ_PASS_THRESHOLD}/5 to claim
              </div>
              {quiz.checked && (
                <div className={`mb-5 rounded-2xl p-4 flex items-center gap-3 ${passed ? "bg-primary/10 border border-primary/40" : "bg-destructive/10 border border-destructive/40"}`}>
                  <Award className={`size-6 ${passed ? "text-primary" : "text-destructive"}`} />
                  <div className="flex-1">
                    <div className="font-bold">
                      {passed ? `You scored ${correctCount}/5 — nice work.` : `You scored ${correctCount}/5.`}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {passed ? "Claim your Draft Bucks below." : `Need ${QUIZ_PASS_THRESHOLD}/5 to earn. Retry the quiz.`}
                    </div>
                  </div>
                </div>
              )}
              <div className="space-y-6">
                {lesson.quiz.map((q, qi) => {
                  const picked = quiz.answers[qi];
                  return (
                    <div key={qi}>
                      <div className="font-semibold mb-3">
                        <span className="text-primary">Q{qi + 1}.</span> {q.prompt}
                      </div>
                      <div className="space-y-2">
                        {q.choices.map((c, ci) => {
                          const selected = picked === ci;
                          const isCorrect = quiz.checked && ci === q.correctIndex;
                          const isWrongPick =
                            quiz.checked && selected && ci !== q.correctIndex;
                          return (
                            <button
                              key={ci}
                              disabled={quiz.checked}
                              onClick={() => {
                                if (quiz.checked) return;
                                const next = [...quiz.answers];
                                next[qi] = ci;
                                setQuiz({ ...quiz, answers: next });
                              }}
                              className={`w-full text-left rounded-2xl border p-3.5 text-sm transition ${
                                isCorrect
                                  ? "bg-primary/15 border-primary text-foreground"
                                  : isWrongPick
                                    ? "bg-destructive/10 border-destructive/50 text-foreground"
                                    : selected
                                      ? "bg-surface-2 border-primary/60"
                                      : "glass border-border hover:bg-surface-2"
                              }`}
                            >
                              {c}
                            </button>
                          );
                        })}
                      </div>
                      {quiz.checked && (
                        <div className="mt-2 text-xs text-foreground/75 leading-relaxed pl-1">
                          <span className="font-bold text-primary">Why: </span>
                          {q.explanation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="p-4 border-t border-border">
        <div className="mx-auto max-w-2xl flex gap-3">
          {stage > 0 && !inQuiz && (
            <button
              onClick={() => setStage(stage - 1)}
              className="rounded-2xl glass px-5 py-3.5 font-semibold flex items-center gap-2"
            >
              <ArrowLeft className="size-4" /> Back
            </button>
          )}
          {!inQuiz && (
            <button
              onClick={() => setStage(stage + 1)}
              className="flex-1 rounded-2xl bg-primary text-primary-foreground py-3.5 font-semibold gold-glow flex items-center justify-center gap-2"
            >
              {stage === lesson.steps.length - 1 ? "Start quiz" : "Next"} <ArrowRight className="size-4" />
            </button>
          )}
          {inQuiz && !quiz.checked && (
            <button
              onClick={() => setQuiz({ ...quiz, checked: true })}
              disabled={!allAnswered}
              className="flex-1 rounded-2xl bg-primary text-primary-foreground py-3.5 font-semibold gold-glow disabled:opacity-40"
            >
              Grade my quiz
            </button>
          )}
          {inQuiz && quiz.checked && !passed && (
            <button
              onClick={() => setQuiz({ answers: Array(lesson.quiz.length).fill(null), checked: false })}
              className="flex-1 rounded-2xl glass py-3.5 font-semibold"
            >
              Retry quiz
            </button>
          )}
          {inQuiz && quiz.checked && passed && (
            <button
              onClick={onComplete}
              className="flex-1 rounded-2xl bg-primary text-primary-foreground py-3.5 font-semibold gold-glow flex items-center justify-center gap-2"
            >
              {alreadyDone ? (
                <>Finish <Check className="size-4" /></>
              ) : (
                <>Claim {formatCurrency(LESSON_REWARD)} <Sparkles className="size-4" /></>
              )}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
