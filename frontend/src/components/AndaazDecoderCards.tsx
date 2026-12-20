import React from "react";
import { AlertTriangle, CheckCircle2, Eye, MessageSquareQuote } from "lucide-react";
import type { AlignedStep, IngredientItem } from "../types";

interface Props {
  ingredients: IngredientItem[];
  steps: AlignedStep[];
  activeStep: number;
  onSelectStep: (stepNumber: number) => void;
}

export const AndaazDecoderCards: React.FC<Props> = ({
  ingredients,
  steps,
  activeStep,
  onSelectStep,
}) => {
  return (
    <div className="space-y-6">
      {/* Ingredient Decoder Table */}
      <section className="rounded-3xl border border-[#E8D8C8] bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#231915]">
              &ldquo;Andaaz&rdquo; to Exact Kitchen Measurements
            </h3>
            <p className="text-xs text-[#6B564B]">
              Every subjective Hindi phrase converted from visual spoon/katori pours into beginner-safe units
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#EFE3D7] text-[11px] font-bold uppercase tracking-wider text-[#7B6256]">
                <th className="py-2.5 pr-4">Ingredient</th>
                <th className="py-2.5 pr-4">Dadi&apos;s Phrase</th>
                <th className="py-2.5 pr-4">Exact Beginner Quantity</th>
                <th className="py-2.5 pr-4">Metric</th>
                <th className="py-2.5">Why It Matters</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F6EDE4]">
              {ingredients.map((item) => (
                <tr key={item.name} className="align-top">
                  <td className="py-3 pr-4 font-semibold text-[#231915]">{item.name}</td>
                  <td className="py-3 pr-4 italic text-[#B83B1D]">{item.dadi_phrase}</td>
                  <td className="py-3 pr-4 font-semibold text-[#2E6F40]">{item.exact_quantity}</td>
                  <td className="py-3 pr-4 whitespace-nowrap font-mono text-xs text-[#5B463B]">
                    {item.metric_grams_or_ml}
                  </td>
                  <td className="py-3 text-xs text-[#6B564B]">{item.prep_note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Step-by-Step Alignment Cards */}
      <section className="space-y-3">
        <h3 className="text-base font-bold text-[#231915]">
          Step-by-Step Recipe with Visual Doneness Checkpoints
        </h3>
        {steps.map((step) => {
          const isActive = step.step_number === activeStep;
          return (
            <article
              key={step.step_number}
              onClick={() => onSelectStep(step.step_number)}
              className={`cursor-pointer rounded-2xl border p-4 transition ${
                isActive
                  ? "border-[#B83B1D] bg-white shadow-md"
                  : "border-[#E8D8C8] bg-white/85 hover:border-[#D4BDAA]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                      isActive ? "bg-[#B83B1D] text-white" : "bg-[#F8EFE6] text-[#231915]"
                    }`}
                  >
                    {step.step_number}
                  </span>
                  <h4 className="font-bold text-[#231915]">{step.title}</h4>
                </div>
                <span className="rounded-full bg-[#F8EFE6] px-2.5 py-0.5 font-mono text-xs text-[#6B564B]">
                  {step.timestamp_label}
                </span>
              </div>

              <div className="mt-3 grid gap-3 md:grid-cols-3">
                <div className="rounded-xl bg-[#FDF8F3] p-3">
                  <div className="flex items-center gap-1 text-[11px] font-bold uppercase text-[#7B6256]">
                    <MessageSquareQuote className="h-3.5 w-3.5 text-[#B83B1D]" />
                    Dadi Said
                  </div>
                  <p className="mt-1 text-xs italic text-[#231915]">&ldquo;{step.what_dadi_said}&rdquo;</p>
                </div>

                <div className="rounded-xl bg-[#FDF8F3] p-3">
                  <div className="flex items-center gap-1 text-[11px] font-bold uppercase text-[#7B6256]">
                    <Eye className="h-3.5 w-3.5 text-[#2E6F40]" />
                    Camera Saw
                  </div>
                  <p className="mt-1 text-xs text-[#231915]">{step.what_dadi_did_visually}</p>
                </div>

                <div className="rounded-xl bg-[#EFFAF2] p-3">
                  <div className="flex items-center gap-1 text-[11px] font-bold uppercase text-[#2E6F40]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    First-Timer Action
                  </div>
                  <p className="mt-1 text-xs font-semibold text-[#1B4326]">{step.exact_translation}</p>
                </div>
              </div>

              <div className="mt-3 flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:justify-between">
                <p className="font-medium text-[#2E6F40]">
                  <strong>Visual Doneness Cue:</strong> {step.visual_doneness_cue}
                </p>
                {step.beginner_warning && (
                  <p className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 font-medium text-amber-900">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    {step.beginner_warning}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
};
