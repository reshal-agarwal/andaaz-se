import React from "react";
import { ArrowRight, Eye, Ear, Ruler } from "lucide-react";
import type { AlignedStep } from "../types";

const BASIS = {
  seen_in_video: { icon: Eye, label: "Seen in video", cls: "bg-emerald-100 text-emerald-800" },
  heard: { icon: Ear, label: "She said it", cls: "bg-sky-100 text-sky-800" },
  estimated: { icon: Ruler, label: "Standard measure", cls: "bg-amber-100 text-amber-900" },
} as const;

const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.round(sec % 60)).padStart(2, "0")}`;

/** Wrap each vague phrase Dadi used in a <mark>, so the "before" side shows exactly what was unclear. */
function highlight(text: string, cues: string | null | undefined): React.ReactNode {
  const phrases = (cues ?? "")
    .split(/[,+]/)
    .map((p) => p.trim())
    .filter((p) => p.length > 1 && text.toLowerCase().includes(p.toLowerCase()));
  if (!phrases.length) return text;
  const escaped = phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text.split(new RegExp(`(${escaped.join("|")})`, "gi")).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="rounded bg-[#FFE0A8] px-0.5 text-[#7A3A0A]">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

interface Props {
  steps: AlignedStep[];
  activeStep: number;
  onSelectStep: (stepNumber: number) => void;
}

export const BeforeAfterStrip: React.FC<Props> = ({ steps, activeStep, onSelectStep }) => {
  const vague = steps.filter((s) => s.vague_cue_detected);
  if (!vague.length) return null;

  return (
    <section aria-label="What Dadi said, made exact" className="mb-6">
      <h2 className="mb-3 font-sans text-sm font-bold uppercase tracking-wider text-[#7B6256]">Dadi said → you measure</h2>
      <div className="flex snap-x gap-3 overflow-x-auto pb-2">
        {vague.map((s) => {
          const basis = BASIS[s.measure_basis ?? "estimated"];
          const Icon = basis.icon;
          return (
            <button
              key={s.step_number}
              type="button"
              onClick={() => onSelectStep(s.step_number)}
              aria-pressed={s.step_number === activeStep}
              className={`flex w-80 shrink-0 snap-start cursor-pointer flex-col rounded-2xl border bg-white p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md ${
                s.step_number === activeStep ? "border-[#B83B1D] ring-2 ring-[#B83B1D]/15" : "border-[#EBDDCF]"
              }`}
            >
              <p className="font-hand text-[15px] leading-snug text-[#5B463B]">
                &ldquo;{highlight(s.what_dadi_said, s.vague_cue_detected)}&rdquo;
              </p>
              <div className="my-2 flex items-center gap-2 text-[#B83B1D]">
                <ArrowRight className="h-4 w-4" />
                <span className="h-px flex-1 bg-[#F0E2D4]" />
              </div>
              <p className="text-sm font-semibold text-[#1F5130]">{s.exact_translation}</p>
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3 text-[11px] font-semibold">
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${basis.cls}`}>
                  <Icon className="h-3 w-3" />
                  {basis.label}
                </span>
                {s.evidence_sec != null && (
                  <span className="rounded-full bg-[#F8EFE6] px-2 py-0.5 font-mono text-[#6B564B]">at {mmss(s.evidence_sec)}</span>
                )}
                <span className="ml-auto text-[#A08A7E]">Step {s.step_number}</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
