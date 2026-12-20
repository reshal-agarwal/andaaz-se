import React, { useEffect, useRef } from "react";
import { Clock, Eye, Flame, Volume2 } from "lucide-react";
import type { AlignedStep } from "../types";
import { AiClipPanel } from "./AiClipPanel";
import { StepScene } from "./Illustrations";

interface Props {
  steps: AlignedStep[];
  activeStep: number;
  onSelectStep: (stepNumber: number) => void;
  uploadedVideoUrl: string | null;
  capturedFrames: string[];
  recipeId: string;
  dishName: string;
}


export const SyncedTimelinePlayer: React.FC<Props> = ({
  steps,
  activeStep,
  onSelectStep,
  uploadedVideoUrl,
  capturedFrames,
  recipeId,
  dishName,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const current = steps.find((s) => s.step_number === activeStep) ?? steps[0];

  useEffect(() => {
    if (videoRef.current && current) {
      videoRef.current.currentTime = current.start_sec;
    }
  }, [activeStep, current]);

  if (!current) return null;

  const frameImg = capturedFrames[(current.step_number - 1) % Math.max(1, capturedFrames.length)];

  return (
    <section className="rounded-3xl border border-[#E8D8C8] bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-[#231915]">
          Step by step
        </h3>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8EFE6] px-3 py-1 text-xs font-semibold text-[#6B564B]">
          <Clock className="h-3.5 w-3.5 text-[#B83B1D]" />
          In the video: {current.timestamp_label}
        </span>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-6">
          {uploadedVideoUrl ? (
            <video
              ref={videoRef}
              src={uploadedVideoUrl}
              controls
              className="aspect-video w-full rounded-2xl bg-black object-cover"
            />
          ) : frameImg ? (
            <div className="relative overflow-hidden rounded-2xl border border-[#E8D8C8]">
              <img
                src={frameImg}
                alt={`Captured video frame for step ${current.step_number}`}
                className="aspect-video w-full object-cover"
              />
              <span className="absolute bottom-2 left-2 rounded-lg bg-black/75 px-2.5 py-1 text-xs font-medium text-white">
                Keyframe @ {current.timestamp_label}
              </span>
            </div>
          ) : (
            <div key={current.step_number} className="relative animate-[pop_0.5s_ease_both] overflow-hidden rounded-2xl border border-[#E8D8C8]">
              <StepScene text={`${current.title} ${current.exact_translation}`} index={current.step_number - 1} className="aspect-video w-full" />
              <div className="absolute inset-x-3 bottom-3 rounded-xl bg-white/90 px-3 py-2 text-left shadow-sm backdrop-blur-sm">
                <p className="text-xs font-bold text-[#231915]">
                  Step {current.step_number}: {current.title}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-[#5B463B]">{current.what_dadi_did_visually}</p>
              </div>
            </div>
          )}

          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {steps.map((step) => {
              const isSelected = step.step_number === current.step_number;
              return (
                <button
                  key={step.step_number}
                  type="button"
                  onClick={() => onSelectStep(step.step_number)}
                  className={`shrink-0 cursor-pointer rounded-xl border px-3 py-2 text-left transition duration-200 hover:-translate-y-0.5 ${
                    isSelected
                      ? "border-[#B83B1D] bg-[#FFF0E5] text-[#231915]"
                      : "border-[#E8D8C8] bg-[#FDF8F3] text-[#6B564B] hover:border-[#D4BDAA]"
                  }`}
                >
                  <div className="text-[11px] font-bold text-[#B83B1D]">
                    Step {step.step_number} • {step.timestamp_label}
                  </div>
                  <div className="mt-0.5 max-w-[140px] truncate text-xs font-medium">
                    {step.vague_cue_detected || step.title}
                  </div>
                </button>
              );
            })}
          </div>

          <AiClipPanel recipeId={recipeId} dishName={dishName} step={current} />
        </div>

        <div key={current.step_number} className="flex animate-page flex-col justify-between gap-3 rounded-2xl bg-[#FDF8F3] p-4 lg:col-span-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-[#B83B1D]">
                Step {current.step_number}: {current.title}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                <Flame className="h-3 w-3" />
                {current.heat_level} • ~{current.estimated_duration_min} min
              </span>
            </div>

            <div className="mt-3 rounded-xl border border-[#EADACA] bg-white p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#7B6256]">
                <Volume2 className="h-3.5 w-3.5 text-[#B83B1D]" />
                What Dadi said
              </div>
              <p className="mt-1 font-[family-name:var(--font-hand)] text-base text-[#231915]">&ldquo;{current.what_dadi_said}&rdquo;</p>
              {current.vague_cue_detected && (
                <span className="mt-2 inline-block rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                  Vague phrase: {current.vague_cue_detected}
                </span>
              )}
            </div>

            <div className="mt-2.5 rounded-xl border border-[#EADACA] bg-white p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#7B6256]">
                <Eye className="h-3.5 w-3.5 text-[#2E6F40]" />
                What Dadi did (from the video)
              </div>
              <p className="mt-1 text-sm text-[#231915]">{current.what_dadi_did_visually}</p>
            </div>
          </div>

          <div className="rounded-xl border border-[#BFE0C8] bg-[#EFFAF2] p-3">
            <div className="text-[11px] font-bold uppercase text-[#2E6F40]">
              Do this
            </div>
            <p className="mt-1 text-sm font-semibold text-[#1B4326]">{current.exact_translation}</p>
            {current.visual_doneness_cue && (
              <p className="mt-2 text-xs text-[#2E6F40]">
                <strong>Ready when:</strong> {current.visual_doneness_cue}
              </p>
            )}
            {current.beginner_warning && (
              <p className="mt-1.5 text-xs text-amber-800">
                <strong>Careful:</strong> {current.beginner_warning}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
