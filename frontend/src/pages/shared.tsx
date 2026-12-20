import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, X } from "lucide-react";
import { useApp } from "../AppState";
import { Carrot, Cardamom, Kadhai } from "../components/Illustrations";

export const DishNameField: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => (
  <label className="block">
    <span className="text-sm font-semibold text-[#231915]">What is she cooking?</span>
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="e.g. Gajar ka Halwa"
      className="mt-1.5 w-full max-w-sm rounded-xl border border-[#DFCBB9] bg-[#FDF8F3] px-3.5 py-2.5 text-sm font-medium text-[#231915] focus:border-[#B83B1D] focus:outline-none focus:ring-2 focus:ring-[#B83B1D]/15"
    />
  </label>
);

const STAGES = [
  "Saving the video",
  "Listening to what Dadi says",
  "Watching what her hands do",
  "Turning “thoda sa” into spoons and grams",
  "Writing your step-by-step recipe",
];

/** Friendly progress screen while the backend works. Stages advance on a timer as a guide, not a measurement. */
export const AnalyzingScreen: React.FC<{ fromVideo: boolean }> = ({ fromVideo }) => {
  const stages = fromVideo ? STAGES : STAGES.slice(1).filter((s) => !s.startsWith("Watching"));
  const { liveTrace } = useApp();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setIndex((i) => Math.min(i + 1, stages.length - 1)), 4000);
    return () => window.clearInterval(t);
  }, [stages.length]);

  return (
    <div role="status" aria-live="polite" className="relative overflow-hidden rounded-[2rem] border border-[#EBDDCF] bg-white p-8 text-center shadow-sm">
      <div className="absolute -left-16 -top-16 h-56 w-56 animate-blob bg-[#FFE3D3]" aria-hidden />
      <div className="absolute -bottom-16 -right-10 h-56 w-56 animate-blob bg-[#E3F4E6]" style={{ animationDelay: "-7s" }} aria-hidden />
      <div className="relative mx-auto h-44 w-60">
        <Carrot className="absolute -left-2 top-2 w-10 animate-float" style={{ ["--r" as string]: "-20deg" }} />
        <Cardamom className="absolute -right-1 top-6 w-8 animate-float-slow" style={{ ["--r" as string]: "12deg" }} />
        <Kadhai stirring className="absolute bottom-0 left-1/2 w-52 -translate-x-1/2 drop-shadow-xl" />
      </div>
      <h2 className="relative mt-4 text-2xl font-bold text-[#231915]">Dadi&apos;s recipe is on the stove…</h2>
      <p className="relative mt-1 text-sm text-[#6B564B]">This usually takes under a minute. Keep this page open.</p>
      {liveTrace.length > 0 ? (
        <ol className="relative mx-auto mt-6 max-w-md space-y-2.5 text-left">
          {liveTrace.map((ev) => (
            <li key={ev.step} className="flex items-start gap-2.5 text-sm animate-pop">
              {ev.status === "running" ? (
                <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#B83B1D]" />
              ) : ev.status === "error" ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2E6F40]" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-[#231915]">{ev.step.replace(/^\d+\.\s*/, "")}</span>
                  {ev.status !== "running" && (
                    <span className="shrink-0 font-mono text-[11px] text-[#7B6256]">{(ev.duration_ms / 1000).toFixed(1)}s</span>
                  )}
                </div>
                <p className="text-xs text-[#6B564B]">{ev.service}: {ev.summary}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <ol className="relative mx-auto mt-6 max-w-sm space-y-2 text-left">
          {stages.map((stage, i) => (
            <li key={stage} className="flex items-center gap-2.5 text-sm transition-all duration-500" style={{ opacity: i <= index ? 1 : 0.55, transform: i === index ? "translateX(6px)" : "none" }}>
              {i < index ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2E6F40]" />
              ) : i === index ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#B83B1D]" />
              ) : (
                <span className="h-4 w-4 shrink-0 rounded-full border-2 border-[#E3D3C4]" />
              )}
              <span className={i <= index ? "font-semibold text-[#231915]" : "text-[#A08A7E]"}>{stage}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};

export const ErrorBanner: React.FC = () => {
  const { error, clearError } = useApp();
  if (!error) return null;
  return (
    <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="flex-1">{error}</p>
      <button type="button" aria-label="Dismiss" onClick={clearError} className="cursor-pointer rounded p-0.5 hover:bg-red-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

export const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = "", ...props }) => (
  <button
    type="button"
    {...props}
    className={`shine inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#B83B1D] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-[#B83B1D]/20 transition hover:-translate-y-0.5 hover:bg-[#9D3016] hover:shadow-lg active:translate-y-0 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 ${className}`}
  />
);

export const SecondaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = "", ...props }) => (
  <button
    type="button"
    {...props}
    className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#D4BDAA] bg-white px-5 py-3 text-sm font-semibold text-[#231915] transition hover:-translate-y-0.5 hover:border-[#B83B1D] hover:bg-[#FFF7F1] active:translate-y-0 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 ${className}`}
  />
);
