import React, { useState } from "react";
import {
  BookMarked,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  Languages,
  MessageCircleQuestion,
  Mic,
  MicOff,
  Send,
  Share2,
  Sparkles,
  Users,
  Volume2,
} from "lucide-react";
import { askKitchenAssistant } from "../api";
import { useSpeaker } from "../speech";
import { useVoiceCommands, voiceCommandsSupported } from "../voiceCommands";
import { DEMO_RECIPE_ID, useApp } from "../AppState";
import { navigate } from "../router";
import type { AlignedStep, AskKitchenResponse } from "../types";
import { Card, PageHeader } from "../components/Layout";
import { AndaazDecoderCards } from "../components/AndaazDecoderCards";
import { BeforeAfterStrip } from "../components/BeforeAfterStrip";
import { SyncedTimelinePlayer } from "../components/SyncedTimelinePlayer";
import { ErrorBanner, PrimaryButton, SecondaryButton } from "./shared";
import { CountUp, Reveal, Tilt, fireConfetti } from "../components/Motion";
import { Kadhai, StepScene } from "../components/Illustrations";

export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
  { code: "ta", label: "தமிழ்" },
  { code: "bn", label: "বাংলা" },
  { code: "mr", label: "मराठी" },
  { code: "te", label: "తెలుగు" },
  { code: "gu", label: "ગુજરાતી" },
];

const NoRecipeYet: React.FC = () => {
  const { loadDemo } = useApp();
  return (
    <Card className="py-12 text-center">
      <Kadhai className="mx-auto w-40 drop-shadow-lg" />
      <h2 className="mt-3 text-2xl font-bold text-[#231915]">No recipe yet</h2>
      <p className="mt-1 text-sm text-[#6B564B]">Record or upload Dadi cooking first, or open the sample recipe.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <PrimaryButton onClick={() => navigate("/record")}>Record a video</PrimaryButton>
        <SecondaryButton onClick={() => void loadDemo()}>See the sample</SecondaryButton>
      </div>
    </Card>
  );
};

export const RecipePage: React.FC = () => {
  const { recipe, activeStep, setActiveStep, uploadedVideoUrl, capturedFrames, translate, translating, language, share, notice, clearNotice } =
    useApp();

  if (!recipe) return <NoRecipeYet />;

  return (
    <>
      <PageHeader
        eyebrow={recipe.cook_name ? `${recipe.cook_name}'s recipe` : "Your recipe"}
        title={recipe.dish_name}
        description={recipe.subtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 rounded-xl border border-[#DFCBB9] bg-white px-3 py-2.5">
              <Languages className="h-4 w-4 text-[#B83B1D]" />
              <span className="sr-only">Recipe language</span>
              <select
                value={language}
                disabled={translating}
                onChange={(e) => void translate(e.target.value)}
                className="cursor-pointer bg-transparent text-sm font-semibold text-[#231915] focus:outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <SecondaryButton onClick={() => void share()} className="px-4 py-2.5">
              <Share2 className="h-4 w-4" />
              Share with family
            </SecondaryButton>
            <PrimaryButton onClick={() => navigate("/cook")} className="px-4 py-2.5">
              <ChefHat className="h-4 w-4" />
              Start cooking
            </PrimaryButton>
          </div>
        }
      />
      <ErrorBanner />
      {notice && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {notice}
          <button type="button" onClick={clearNotice} className="cursor-pointer text-xs font-semibold underline">
            OK
          </button>
        </div>
      )}
      {recipe.recipe_id === DEMO_RECIPE_ID && (
        <p className="mb-5 rounded-2xl bg-[#FFF4E0] px-4 py-3 text-sm text-[#7A5A12]">
          This is a sample recipe so you can see how it works. Record or upload Dadi cooking to make your own.
        </p>
      )}
      {translating && <p className="mb-4 text-sm text-[#6B564B]">Translating…</p>}

      <div className="mb-6 grid grid-cols-3 gap-3">
        {[
          { icon: Sparkles, value: recipe.vague_cues_resolved, label: "vague phrases made exact" },
          { icon: Clock, value: `${recipe.total_time_minutes} min`, label: "total time" },
          { icon: Users, value: recipe.servings, label: "servings" },
        ].map(({ icon: Icon, value, label }, i) => (
          <Reveal key={label} delay={i * 100} className="flex items-center gap-3 rounded-2xl border border-[#EBDDCF] bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-md">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0E5]">
              <Icon className="h-5 w-5 text-[#B83B1D]" />
            </span>
            <div>
              <div className="text-2xl font-extrabold leading-none text-[#231915]">
                {typeof value === "number" ? <CountUp to={value} /> : <CountUp to={parseInt(String(value), 10) || 0} suffix=" min" />}
              </div>
              <div className="mt-1 text-xs text-[#6B564B]">{label}</div>
            </div>
          </Reveal>
        ))}
      </div>

      <BeforeAfterStrip steps={recipe.steps} activeStep={activeStep} onSelectStep={setActiveStep} />

      <div className="space-y-6">
        <SyncedTimelinePlayer
          steps={recipe.steps}
          activeStep={activeStep}
          onSelectStep={setActiveStep}
          uploadedVideoUrl={uploadedVideoUrl}
          capturedFrames={capturedFrames}
          recipeId={recipe.recipe_id}
          dishName={recipe.dish_name}
        />
        <Reveal>
        <AndaazDecoderCards
          ingredients={recipe.ingredients}
          steps={recipe.steps}
          activeStep={activeStep}
          onSelectStep={setActiveStep}
        />
        </Reveal>
      </div>
    </>
  );
};

export const CookPage: React.FC = () => {
  const { recipe, activeStep, setActiveStep, language } = useApp();
  const { speak: say, stop, speaking } = useSpeaker();
  const [handsFree, setHandsFree] = useState(false);
  const step = recipe ? recipe.steps.find((s) => s.step_number === activeStep) ?? recipe.steps[0] : null;
  const total = recipe?.steps.length ?? 0;
  const lang = language === "hi" ? "hi-IN" : "en-IN";
  const sayStep = (s: AlignedStep) =>
    void say([`Step ${s.step_number}. ${s.exact_translation}. Ready when: ${s.visual_doneness_cue}`], lang);
  const speak = () => step && sayStep(step);
  const goTo = (n: number) => {
    const next = recipe?.steps.find((s) => s.step_number === n);
    if (!next) return;
    setActiveStep(n);
    if (handsFree) sayStep(next);
  };
  const { heard, error: micError } = useVoiceCommands(handsFree, speaking, (cmd) => {
    if (!step) return;
    if (cmd === "next") goTo(step.step_number + 1);
    else if (cmd === "previous") goTo(step.step_number - 1);
    else if (cmd === "repeat") sayStep(step);
    else if (cmd === "howMuch") void say([step.exact_translation], lang);
    else if (cmd === "readyWhen") void say([`Ready when: ${step.visual_doneness_cue}`], lang);
    else stop();
  });
  if (!recipe || !step) return <NoRecipeYet />;

  return (
    <>
      <PageHeader eyebrow="Cook along" title={recipe.dish_name} description="One step at a time, in big text. Tap Read aloud to keep your hands free." />
      <div className="mb-4 h-2 overflow-hidden rounded-full bg-[#EFE3D7]" aria-hidden>
        <div className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#2E6F40] to-[#8DB35A] transition-all duration-700 ease-out" style={{ width: `${(step.step_number / total) * 100}%` }}>
          <span className="shine absolute inset-0" />
        </div>
      </div>
      <Card className="sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-bold uppercase tracking-wide text-[#2E6F40]">
            Step {step.step_number} of {total} · {step.heat_level} heat · about {step.estimated_duration_min} min
          </span>
          <div className="flex flex-wrap gap-2">
            {voiceCommandsSupported() && (
              <SecondaryButton
                aria-pressed={handsFree}
                onClick={() => {
                  setHandsFree((on) => !on);
                  if (!handsFree) speak();
                }}
                className={`px-4 py-2 ${handsFree ? "border-[#2E6F40] bg-[#EFFAF2] text-[#1B4326]" : ""}`}
              >
                {handsFree ? <Mic className="h-4 w-4 animate-pulse text-[#2E6F40]" /> : <MicOff className="h-4 w-4" />}
                {handsFree ? "Listening" : "Hands-free"}
              </SecondaryButton>
            )}
            <SecondaryButton onClick={speaking ? stop : speak} className="px-4 py-2">
              <Volume2 className="h-4 w-4" />
              {speaking ? "Stop" : "Read aloud"}
            </SecondaryButton>
          </div>
        </div>
        {handsFree && (
          <p className="mt-3 rounded-xl bg-[#F8EFE6] px-3 py-2 text-sm text-[#6B564B]">
            {micError ?? (
              <>
                Say <strong>&ldquo;next&rdquo;</strong>, <strong>&ldquo;repeat&rdquo;</strong>, <strong>&ldquo;kitna?&rdquo;</strong>,{" "}
                <strong>&ldquo;kab tak?&rdquo;</strong> or <strong>&ldquo;back&rdquo;</strong>.
                {heard && <span className="ml-2 italic">Heard: &ldquo;{heard}&rdquo;</span>}
              </>
            )}
          </p>
        )}
        <div key={step.step_number} className="mt-6 grid animate-page items-center gap-6 md:grid-cols-[1fr_260px]">
          <p className="text-2xl font-bold leading-snug text-[#1B4326] sm:text-3xl">{step.exact_translation}</p>
          <StepScene text={`${step.title} ${step.exact_translation}`} index={step.step_number - 1} className="hidden aspect-square rounded-3xl md:block" />
        </div>
        <div className="mt-6 rounded-2xl bg-[#EFFAF2] p-4 text-base text-[#1B4326]">
          <strong>Ready when:</strong> {step.visual_doneness_cue}
        </div>
        {step.beginner_warning && (
          <div className="mt-3 rounded-2xl bg-amber-50 p-4 text-base text-amber-900">
            <strong>Careful:</strong> {step.beginner_warning}
          </div>
        )}
        <p className="mt-5 text-sm italic text-[#6B564B]">Dadi said: &ldquo;{step.what_dadi_said}&rdquo;</p>
        <div className="mt-8 flex items-center justify-between gap-3">
          <SecondaryButton disabled={step.step_number <= 1} onClick={() => goTo(step.step_number - 1)}>
            <ChevronLeft className="h-4 w-4" /> Previous
          </SecondaryButton>
          {step.step_number < total ? (
            <PrimaryButton onClick={() => goTo(step.step_number + 1)}>
              Next step <ChevronRight className="h-4 w-4" />
            </PrimaryButton>
          ) : (
            <div className="flex flex-wrap gap-2">
              <SecondaryButton onClick={() => navigate("/assistant")}>
                <MessageCircleQuestion className="h-4 w-4" /> Something look wrong?
              </SecondaryButton>
              <PrimaryButton onClick={() => fireConfetti()} className="bg-[#2E6F40] hover:bg-[#245832]">
                <Sparkles className="h-4 w-4" /> I made it!
              </PrimaryButton>
            </div>
          )}
        </div>
      </Card>
    </>
  );
};

const SAMPLE_QUESTIONS = [
  "My carrots still look watery. Should I add the milk now?",
  "How much is Dadi's 'thoda sa ghee' in spoons?",
  "Why did the halwa turn watery again after adding sugar?",
];

export const AssistantPage: React.FC = () => {
  const { recipe, activeStep, setActiveStep } = useApp();
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<{ q: string; a: AskKitchenResponse }[]>([]);
  const [askError, setAskError] = useState<string | null>(null);
  if (!recipe) return <NoRecipeYet />;

  const ask = async (text?: string) => {
    const q = (text ?? question).trim();
    if (!q) return;
    setLoading(true);
    setAskError(null);
    try {
      const a = await askKitchenAssistant({ question: q, recipe, current_step_number: activeStep });
      setHistory((h) => [...h, { q, a }]);
      setQuestion("");
      if (a.referenced_step) setActiveStep(a.referenced_step);
    } catch {
      setAskError("Couldn't get an answer right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Ask a question"
        title="Stuck in the middle of cooking?"
        description={`Ask about colour, texture or amounts for ${recipe.dish_name}. Answers are based on what Dadi did in the video.`}
      />
      <Card>
        <div className="flex flex-wrap gap-2">
          {SAMPLE_QUESTIONS.map((sq) => (
            <button
              key={sq}
              type="button"
              disabled={loading}
              onClick={() => void ask(sq)}
              className="cursor-pointer rounded-full border border-[#E8D8C8] bg-[#FDF8F3] px-3.5 py-1.5 text-xs font-medium text-[#5B463B] hover:border-[#B83B1D] hover:text-[#B83B1D] disabled:opacity-50"
            >
              {sq}
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-4">
          {history.map(({ q, a }, i) => (
            <div key={i} className="space-y-2">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[#B83B1D] px-4 py-2.5 text-sm text-white">{q}</p>
              <div className="w-fit max-w-[90%] rounded-2xl rounded-bl-md border border-[#EADACA] bg-[#FDF8F3] px-4 py-3 text-sm">
                <p className="font-medium text-[#231915]">{a.answer}</p>
                {a.visual_check_tip && <p className="mt-2 text-[#2E6F40]"><strong>Look for:</strong> {a.visual_check_tip}</p>}
                {a.referenced_step && (
                  <button type="button" onClick={() => navigate("/recipe")} className="mt-2 cursor-pointer text-xs font-semibold text-[#B83B1D] underline">
                    See step {a.referenced_step}
                  </button>
                )}
              </div>
            </div>
          ))}
          {loading && <p className="text-sm text-[#6B564B]">Thinking…</p>}
          {askError && <p role="alert" className="text-sm text-red-700">{askError}</p>}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask();
          }}
          className="mt-5 flex gap-2"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Are my carrots dry enough for milk?"
            aria-label="Your question"
            className="flex-1 rounded-xl border border-[#DFCBB9] bg-[#FDF8F3] px-4 py-3 text-sm text-[#231915] focus:border-[#B83B1D] focus:outline-none focus:ring-2 focus:ring-[#B83B1D]/15"
          />
          <PrimaryButton type="submit" disabled={loading || !question.trim()} className="px-4">
            <Send className="h-4 w-4" />
            Ask
          </PrimaryButton>
        </form>
      </Card>
    </>
  );
};

export const VaultPage: React.FC = () => {
  const { savedRecipes, openSaved, recipe } = useApp();
  return (
    <>
      <PageHeader eyebrow="Saved" title="Family recipe vault" description="Every recipe you make is kept here, so the whole family can cook Dadi's food." />
      <ErrorBanner />
      {savedRecipes.length === 0 ? (
        <Card className="py-12 text-center">
          <BookMarked className="mx-auto h-10 w-10 text-[#B83B1D]" />
          <h2 className="mt-3 text-lg font-bold text-[#231915]">Nothing saved yet</h2>
          <p className="mt-1 text-sm text-[#6B564B]">Recipes you make from a video or her words show up here.</p>
          <PrimaryButton onClick={() => navigate("/record")} className="mt-5">Record a video</PrimaryButton>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {savedRecipes.map((item, i) => (
            <Reveal key={item.recipe_id} delay={i * 90}>
            <Tilt>
            <button
              type="button"
              onClick={() => void openSaved(item.recipe_id)}
              className={`w-full cursor-pointer overflow-hidden rounded-3xl border bg-white text-left shadow-sm transition hover:shadow-xl ${
                recipe?.recipe_id === item.recipe_id ? "border-[#B83B1D]" : "border-[#EBDDCF]"
              }`}
            >
              <StepScene text={item.dish_name} index={i} className="h-32 w-full" />
              <div className="p-5">
              <p className="text-base font-bold text-[#231915]">{item.dish_name}</p>
              <p className="mt-1 line-clamp-2 text-sm text-[#6B564B]">{item.subtitle}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full bg-[#FFF0E5] px-2.5 py-1 text-[#B83B1D]">{item.vague_cues_resolved} phrases made exact</span>
                <span className="rounded-full bg-[#EFFAF2] px-2.5 py-1 text-[#2E6F40]">{item.total_time_minutes} min</span>
              </div>
              {item.created_at && (
                <p className="mt-3 text-xs text-[#A08A7E]">
                  Saved {new Date(item.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                </p>
              )}
              </div>
            </button>
            </Tilt>
            </Reveal>
          ))}
        </div>
      )}
    </>
  );
};
