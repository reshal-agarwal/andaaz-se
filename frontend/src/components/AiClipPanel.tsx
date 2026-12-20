import React, { useEffect, useRef } from "react";
import { Clapperboard, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { fetchAiClipStatus, startAiClip } from "../api";
import { useApp } from "../AppState";
import type { AlignedStep, ClipJob } from "../types";

interface Props {
  recipeId: string;
  dishName: string;
  step: AlignedStep;
}

const POLL_MS = { mock: 1500, "aws-live": 10000 } as const;
const MAX_POLLS = 60; // ~10 minutes in live mode; Nova Reel usually needs 1-3 minutes for 6 seconds.

/**
 * User-facing "show me" button. Renders a short AI illustration (Amazon Nova Reel) of a step.
 * The prompt, job id and S3 location stay on the Developer page.
 */
export const AiClipPanel: React.FC<Props> = ({ recipeId, dishName, step }) => {
  const { clips, setClip } = useApp();
  const timers = useRef<number[]>([]);
  const alive = useRef(true);
  const polling = useRef<Set<number>>(new Set()); // steps this panel is already polling

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
      polling.current.clear();
    };
  }, []);

  const poll = (job: ClipJob, attempt: number) => {
    polling.current.add(job.step_number);
    const t = window.setTimeout(async () => {
      try {
        const latest = await fetchAiClipStatus(job);
        if (latest.status === "in_progress" && attempt < MAX_POLLS) {
          setClip(recipeId, job.step_number, { job: latest });
          if (alive.current) poll(latest, attempt + 1);
          return;
        } else if (latest.status === "in_progress") {
          setClip(recipeId, job.step_number, { job: latest, error: "This is taking unusually long. Please try again." });
        } else {
          setClip(recipeId, job.step_number, { job: latest });
        }
      } catch (err) {
        setClip(recipeId, job.step_number, { job, error: err instanceof Error ? err.message : "Status check failed" });
      }
      polling.current.delete(job.step_number);
    }, POLL_MS[job.mode]);
    timers.current.push(t);
  };

  // Resume polling if the user left the page while a clip was still rendering.
  const state = clips[`${recipeId}:${step.step_number}`] ?? {};
  const job = state.job;
  useEffect(() => {
    if (job?.status === "in_progress" && !state.error && !polling.current.has(job.step_number)) poll(job, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipeId, step.step_number]);

  const generate = async () => {
    setClip(recipeId, step.step_number, { starting: true });
    try {
      const started = await startAiClip({ recipe_id: recipeId, dish_name: dishName, step });
      setClip(recipeId, step.step_number, { job: started });
      poll(started, 1);
    } catch (err) {
      setClip(recipeId, step.step_number, { error: err instanceof Error ? err.message : "Couldn't start the video" });
    }
  };

  const busy = state.starting || job?.status === "in_progress";
  const demoDone = job?.status === "completed" && !job.video_url;

  return (
    <div className="mt-4 rounded-2xl border border-[#E3D3F0] bg-[#FAF6FD] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-bold text-[#4A2E6B]">
            <Clapperboard className="h-4 w-4" />
            Not sure what this should look like?
          </p>
          <p className="mt-0.5 text-xs text-[#5E4E6B]">We can make a short video showing this step.</p>
        </div>
        {!busy && (
          <button
            type="button"
            onClick={() => void generate()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#5B3A82] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4A2E6B]"
          >
            {job ? <RefreshCw className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
            {job ? "Make it again" : "Show me this step"}
          </button>
        )}
      </div>

      {busy && (
        <p className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-[#5B3A82]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Making your video. This takes 1 to 3 minutes; you can keep reading meanwhile.
        </p>
      )}

      {job?.status === "completed" && job.video_url && (
        <div className="relative mt-3 overflow-hidden rounded-xl">
          <video src={job.video_url} controls loop autoPlay muted playsInline className="aspect-video w-full bg-black" />
          <span className="absolute left-2 top-2 rounded-md bg-[#5B3A82]/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
            AI illustration, not Dadi&apos;s footage
          </span>
        </div>
      )}

      {demoDone && (
        <p className="mt-3 rounded-lg bg-white p-2.5 text-xs text-[#5E4E6B]">
          Step videos are switched off in sample mode. They appear here once the app is fully connected.
        </p>
      )}

      {(job?.status === "failed" || state.error) && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
          Sorry, we couldn&apos;t make this video. Please try again in a moment.
        </p>
      )}
    </div>
  );
};
