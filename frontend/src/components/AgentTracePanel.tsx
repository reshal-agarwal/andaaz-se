import React from "react";
import { Activity, CheckCircle2, Cpu, ScanEye } from "lucide-react";
import type { AgentTraceEvent } from "../types";

interface Props {
  trace: AgentTraceEvent[];
  mode: "mock" | "aws-live";
  videoS3Uri?: string | null;
  detectedObjects?: string[];
  awsServicesUsed?: string[];
}

export const AgentTracePanel: React.FC<Props> = ({
  trace,
  mode,
  videoS3Uri,
  detectedObjects = [],
  awsServicesUsed = [],
}) => {
  return (
    <section className="rounded-3xl border border-[#E8D8C8] bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#B83B1D]" />
          <h3 className="text-sm font-bold text-[#231915]">
            Strands Agents &amp; AWS Pipeline Trace
          </h3>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            mode === "aws-live"
              ? "bg-emerald-100 text-emerald-800"
              : "bg-amber-100 text-amber-900"
          }`}
        >
          {mode === "aws-live" ? "Live AWS Execution" : "Demo / Local Mode"}
        </span>
      </div>

      {awsServicesUsed.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {awsServicesUsed.map((svc) => (
            <span
              key={svc}
              className="rounded-md bg-[#FFF0E5] px-2 py-0.5 text-[10px] font-semibold text-[#B83B1D]"
            >
              {svc}
            </span>
          ))}
        </div>
      )}

      {detectedObjects.length > 0 && (
        <div className="mt-3 rounded-2xl border border-[#F2E7DC] bg-[#FDF8F3] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#231915]">
            <ScanEye className="h-3.5 w-3.5 text-[#2E6F40]" />
            Amazon Rekognition Detected Visual Objects
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {detectedObjects.map((obj) => (
              <span
                key={obj}
                className="rounded-full border border-[#DFCBB9] bg-white px-2 py-0.5 text-[10px] font-medium text-[#5B463B]"
              >
                {obj}
              </span>
            ))}
          </div>
        </div>
      )}

      {videoS3Uri && (
        <p className="mt-2 truncate rounded-xl bg-[#FDF8F3] px-3 py-1.5 font-mono text-[11px] text-[#6B564B]">
          S3 Source: {videoS3Uri}
        </p>
      )}

      <div className="mt-3 space-y-2.5">
        {trace.map((item) => (
          <div
            key={item.step}
            className="flex items-start justify-between gap-3 rounded-2xl border border-[#F2E7DC] bg-[#FDF8F3] p-3"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2E6F40]" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#231915]">{item.step}</span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-[#B83B1D]">
                    <Cpu className="h-3 w-3" />
                    {item.service}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#5B463B]">{item.summary}</p>
              </div>
            </div>
            <span className="shrink-0 font-mono text-[11px] text-[#7B6256]">{item.duration_ms}ms</span>
          </div>
        ))}
      </div>
    </section>
  );
};
