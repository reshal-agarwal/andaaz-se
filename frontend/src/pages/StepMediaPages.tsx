import React, { useState } from "react";
import { ChefHat, Clapperboard, Film, Headphones, Pause, Play, Square } from "lucide-react";
import { useApp } from "../AppState";
import { navigate } from "../router";
import { useSpeaker, type VoiceLang } from "../speech";
import type { AlignedStep } from "../types";
import { AiClipPanel } from "../components/AiClipPanel";
import { Card, PageHeader } from "../components/Layout";
import { PrimaryButton, SecondaryButton } from "./shared";

const NoRecipe: React.FC = () => {
  const { loadDemo } = useApp();
  return (
    <Card className="py-12 text-center">
      <ChefHat className="mx-auto h-10 w-10 text-[#B83B1D]" />
      <h2 className="mt-3 text-lg font-bold text-[#231915]">No recipe yet</h2>
      <p className="mt-1 text-sm text-[#6B564B]">Make a recipe first, or open the sample recipe.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <PrimaryButton onClick={() => navigate("/record")}>Record a video</PrimaryButton>
        <SecondaryButton onClick={() => void loadDemo()}>See the sample</SecondaryButton>
      </div>
    </Card>
  );
};

const StepHeading: React.FC<{ step: AlignedStep }> = ({ step }) => (
  <div className="flex items-start gap-3">
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF0E5] text-sm font-extrabold text-[#B83B1D]">
      {step.step_number}
    </span>
    <div className="min-w-0">
      <p className="font-bold text-[#231915]">{step.title}</p>
      <p className="mt-0.5 text-sm text-[#4A3830]">{step.exact_translation}</p>
    </div>
  </div>
);

export const VideosPage: React.FC = () => {
  const { recipe } = useApp();
  if (!recipe) return <NoRecipe />;

  return (
    <>
      <PageHeader
        eyebrow="AI step videos"
        title="See what each step should look like"
        description="Dadi's own video shows what she did. These short AI videos show what the food should look like at each step, so you know when to move on. Each one takes 1 to 3 minutes to make."
      />
      <a
        href="#/full"
        className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-[#E3D3F0] bg-[#FAF6FD] px-4 py-3 text-sm font-semibold text-[#4A2E6B] hover:border-[#5B3A82]"
      >
        <span className="flex items-center gap-2">
          <Film className="h-4 w-4" /> Want the whole recipe as one video and one audio file?
        </span>
        <span className="underline">Make it all at once</span>
      </a>
      <div className="grid gap-5 lg:grid-cols-2">
        {recipe.steps.map((step) => (
          <Card key={step.step_number}>
            <StepHeading step={step} />
            {step.visual_doneness_cue && (
              <p className="mt-3 rounded-xl bg-[#EFFAF2] px-3 py-2 text-xs text-[#1B4326]">
                <strong>Ready when:</strong> {step.visual_doneness_cue}
              </p>
            )}
            <AiClipPanel recipeId={recipe.recipe_id} dishName={recipe.dish_name} step={step} />
          </Card>
        ))}
      </div>
      <p className="mt-6 flex items-center gap-2 text-xs text-[#8A7064]">
        <Clapperboard className="h-3.5 w-3.5" />
        AI videos are illustrations made by a computer, not recordings of Dadi.
      </p>
    </>
  );
};

const VOICES: { code: VoiceLang; label: string; recipeLang: string }[] = [
  { code: "en-IN", label: "English", recipeLang: "en" },
  { code: "hi-IN", label: "हिन्दी (Hindi)", recipeLang: "hi" },
];
const SPEEDS = [0.8, 1, 1.2];

const stepScript = (step: AlignedStep) =>
  `Step ${step.step_number}. ${step.exact_translation}. ${step.visual_doneness_cue ? `Ready when: ${step.visual_doneness_cue}.` : ""} ${
    step.beginner_warning ? `Careful: ${step.beginner_warning}` : ""
  }`.trim();

export const ListenPage: React.FC = () => {
  const { recipe, language, translate, translating, setActiveStep } = useApp();
  const { speak, stop, speaking } = useSpeaker();
  const [current, setCurrent] = useState<number | null>(null);
  const [rate, setRate] = useState(1);
  if (!recipe) return <NoRecipe />;

  const voice: VoiceLang = language === "hi" ? "hi-IN" : "en-IN";

  const play = async (fromIndex: number, onlyOne: boolean) => {
    const steps = onlyOne ? [recipe.steps[fromIndex]] : recipe.steps.slice(fromIndex);
    await speak(
      steps.map(stepScript),
      voice,
      rate,
      (i) => {
        const n = steps[i].step_number;
        setCurrent(n);
        setActiveStep(n);
      }
    );
    setCurrent(null);
  };

  const halt = () => {
    stop();
    setCurrent(null);
  };

  return (
    <>
      <PageHeader
        eyebrow="Listen to steps"
        title="Hear the recipe, hands-free"
        description="Play one step, or play them all in order while you cook. The steps are read in the language you pick."
      />
      <a
        href="#/full"
        className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-[#E3D3F0] bg-[#FAF6FD] px-4 py-3 text-sm font-semibold text-[#4A2E6B] hover:border-[#5B3A82]"
      >
        <span className="flex items-center gap-2">
          <Film className="h-4 w-4" /> Want the whole recipe as one video and one audio file?
        </span>
        <span className="underline">Make it all at once</span>
      </a>

      <Card className="mb-6">
        <div className="flex flex-wrap items-end gap-5">
          <div>
            <p className="text-sm font-semibold text-[#231915]">Language</p>
            <div className="mt-1.5 flex gap-1 rounded-xl bg-[#F8EFE6] p-1">
              {VOICES.map((v) => (
                <button
                  key={v.code}
                  type="button"
                  disabled={translating}
                  aria-pressed={voice === v.code}
                  onClick={() => {
                    halt();
                    void translate(v.recipeLang);
                  }}
                  className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${
                    voice === v.code ? "bg-white text-[#231915] shadow-sm" : "text-[#6B564B]"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#231915]">Speed</p>
            <div className="mt-1.5 flex gap-1 rounded-xl bg-[#F8EFE6] p-1">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={rate === s}
                  onClick={() => setRate(s)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                    rate === s ? "bg-white text-[#231915] shadow-sm" : "text-[#6B564B]"
                  }`}
                >
                  {s === 1 ? "Normal" : s < 1 ? "Slower" : "Faster"}
                </button>
              ))}
            </div>
          </div>
          <div className="ml-auto">
            {speaking ? (
              <PrimaryButton onClick={halt}>
                <Square className="h-4 w-4 fill-current" /> Stop
              </PrimaryButton>
            ) : (
              <PrimaryButton disabled={translating} onClick={() => void play(0, false)}>
                <Headphones className="h-4 w-4" /> Play all steps
              </PrimaryButton>
            )}
          </div>
        </div>
        {translating && <p className="mt-3 text-sm text-[#6B564B]">Translating the recipe…</p>}
      </Card>

      <ol className="space-y-3">
        {recipe.steps.map((step, index) => {
          const isCurrent = current === step.step_number;
          return (
            <li
              key={step.step_number}
              className={`flex items-center justify-between gap-4 rounded-3xl border bg-white p-5 transition ${
                isCurrent ? "border-[#2E6F40] ring-2 ring-[#2E6F40]/15" : "border-[#EBDDCF]"
              }`}
            >
              <StepHeading step={step} />
              <button
                type="button"
                aria-label={isCurrent ? `Stop step ${step.step_number}` : `Play step ${step.step_number}`}
                onClick={() => (isCurrent ? halt() : void play(index, true))}
                className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition ${
                  isCurrent ? "bg-[#2E6F40] text-white" : "bg-[#EFFAF2] text-[#2E6F40] hover:bg-[#DDF2E3]"
                }`}
              >
                {isCurrent ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
};
