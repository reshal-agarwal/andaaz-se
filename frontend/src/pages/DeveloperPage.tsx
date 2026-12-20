import React, { useState } from "react";
import { Clapperboard, Cloud, Download, EyeOff, FileJson, Mic, RefreshCw } from "lucide-react";
import { fetchAwsStatus } from "../api";
import { useApp } from "../AppState";
import type { AwsStatus } from "../types";
import { Card, PageHeader } from "../components/Layout";
import { AgentTracePanel } from "../components/AgentTracePanel";
import { AwsConnectionModal } from "../components/AwsConnectionModal";
import { SecondaryButton } from "./shared";

const Row: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex justify-between gap-4 border-b border-[#F2E7DC] py-2 text-sm last:border-0">
    <span className="text-[#6B564B]">{label}</span>
    <span className="truncate text-right font-mono text-xs font-semibold text-[#231915]">{value}</span>
  </div>
);

export const DeveloperPage: React.FC<{ onHide: () => void }> = ({ onHide }) => {
  const { awsStatus: initialStatus, recipe, clips, backendReachable } = useApp();
  const [status, setStatus] = useState<AwsStatus | null>(initialStatus);
  const [refreshing, setRefreshing] = useState(false);
  const [showSetup, setShowSetup] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    try {
      setStatus(await fetchAwsStatus());
    } finally {
      setRefreshing(false);
    }
  };

  const shown = status ?? initialStatus;
  const live = shown?.mode === "aws-live";
  const clipEntries = Object.entries(clips).filter(([, c]) => c.job || c.error);

  const downloadJson = () => {
    if (!recipe) return;
    const blob = new Blob([JSON.stringify(recipe, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${recipe.recipe_id}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <PageHeader
        eyebrow="Owner only"
        title="Developer"
        description="AWS connection, the agent's pipeline trace, and the prompts behind each AI step video. This page is not in the sidebar for visitors; open #/developer to get here."
        actions={
          <SecondaryButton onClick={onHide} className="px-4 py-2.5">
            <EyeOff className="h-4 w-4" />
            Hide from this browser's sidebar
          </SecondaryButton>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold text-[#231915]">
              <Cloud className={`h-4 w-4 ${live ? "text-emerald-600" : "text-amber-600"}`} />
              AWS connection
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                !backendReachable ? "bg-red-100 text-red-800" : live ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"
              }`}
            >
              {!backendReachable ? "Backend offline" : live ? "Live AWS" : "Mock mode"}
            </span>
          </div>
          <div className="mt-3">
            <Row label="Region" value={shown?.aws_region ?? "–"} />
            <Row label="Credentials in .env" value={shown ? (shown.has_aws_credentials ? "yes" : "no") : "–"} />
            <Row label="S3 bucket" value={shown?.s3_bucket_name ?? "–"} />
            <Row label="DynamoDB table" value={shown?.dynamodb_table_name ?? "–"} />
            <Row label="Bedrock model" value={shown?.bedrock_model_id ?? "–"} />
            <Row label="Polly voice" value={shown?.polly_voice_id ?? "–"} />
            <Row label="Transcribe languages" value={shown?.transcribe_languages?.join(", ") ?? "–"} />
          </div>
          {shown?.services && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {shown.services.map((s) => (
                <span key={s} className="rounded-md bg-[#FFF0E5] px-2 py-0.5 text-[11px] font-semibold text-[#B83B1D]">
                  {s}
                </span>
              ))}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <SecondaryButton onClick={() => void refresh()} disabled={refreshing} className="px-3.5 py-2 text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
            </SecondaryButton>
            <SecondaryButton onClick={() => setShowSetup(true)} className="px-3.5 py-2 text-xs">
              Setup steps
            </SecondaryButton>
          </div>
        </Card>

        <Card>
          <h2 className="flex items-center gap-2 font-bold text-[#231915]">
            <FileJson className="h-4 w-4 text-[#B83B1D]" />
            Current recipe
          </h2>
          {recipe ? (
            <>
              <div className="mt-3">
                <Row label="recipe_id" value={recipe.recipe_id} />
                <Row label="mode" value={recipe.mode} />
                <Row label="steps / ingredients" value={`${recipe.steps.length} / ${recipe.ingredients.length}`} />
                <Row label="S3 video" value={recipe.video_s3_uri ?? "–"} />
              </div>
              <SecondaryButton onClick={downloadJson} className="mt-4 px-3.5 py-2 text-xs">
                <Download className="h-3.5 w-3.5" /> Download recipe JSON
              </SecondaryButton>
            </>
          ) : (
            <p className="mt-3 text-sm text-[#6B564B]">No recipe loaded.</p>
          )}
        </Card>
      </div>

      {recipe && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <AgentTracePanel
            trace={recipe.agent_trace}
            mode={recipe.mode}
            videoS3Uri={recipe.video_s3_uri}
            detectedObjects={recipe.detected_visual_objects}
            awsServicesUsed={recipe.aws_services_used}
          />
          <Card>
            <h2 className="flex items-center gap-2 font-bold text-[#231915]">
              <Mic className="h-4 w-4 text-[#B83B1D]" />
              Raw transcript (Amazon Transcribe)
            </h2>
            <p className="mt-3 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-[#FDF8F3] p-4 font-mono text-xs leading-relaxed text-[#4A3830]">
              {recipe.raw_transcript || "–"}
            </p>
          </Card>
        </div>
      )}

      <Card className="mt-6">
        <h2 className="flex items-center gap-2 font-bold text-[#231915]">
          <Clapperboard className="h-4 w-4 text-[#5B3A82]" />
          AI step videos (Amazon Nova Reel)
        </h2>
        <p className="mt-1 text-sm text-[#6B564B]">
          Each &ldquo;Show me this step&rdquo; click sends the prompt below to Nova Reel, which renders a 6-second MP4 into S3 (about
          $0.48 each). In mock mode no video is rendered.
        </p>
        {clipEntries.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-[#FAF6FD] p-4 text-sm text-[#5E4E6B]">
            No step videos requested yet. Open the Recipe page and click &ldquo;Show me this step&rdquo;.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#EFE3D7] text-[11px] font-bold uppercase tracking-wider text-[#7B6256]">
                  <th className="py-2 pr-3">Step</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Prompt sent to Nova Reel</th>
                  <th className="py-2">Output</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6EDE4] align-top">
                {clipEntries.map(([key, c]) => (
                  <tr key={key}>
                    <td className="py-3 pr-3 font-mono text-xs">{key.endsWith(":0") ? `${key.slice(0, -2)}: full recipe (multi-shot)` : key}</td>
                    <td className="py-3 pr-3 text-xs font-semibold">
                      {c.error ? <span className="text-red-700">error: {c.error}</span> : `${c.job?.status} (${c.job?.mode})`}
                      {c.job?.message && <p className="mt-1 font-normal text-[#6B564B]">{c.job.message}</p>}
                    </td>
                    <td className="py-3 pr-3 text-xs italic text-[#4A3830]">{c.job?.prompt}</td>
                    <td className="py-3 font-mono text-[11px] text-[#6B564B]">
                      {c.job?.s3_uri ?? "–"}
                      {c.job?.job_id && <p className="mt-1 break-all text-[10px] text-[#A08A7E]">{c.job.job_id}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <AwsConnectionModal isOpen={showSetup} onClose={() => setShowSetup(false)} awsStatus={shown} />
    </>
  );
};
