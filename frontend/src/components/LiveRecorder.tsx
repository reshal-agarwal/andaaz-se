import React, { useEffect, useRef, useState } from "react";
import { Circle, Download, RotateCcw, Square, Video } from "lucide-react";

interface Props {
  isLoading: boolean;
  onRecordingReady: (file: File) => void;
}

const MAX_RECORDING_SEC = 180;

// Amazon Transcribe and Bedrock Nova accept both MP4 and WebM. Plain "video/mp4" goes last:
// some Chromium builds put VP9 inside an MP4 box, which Transcribe may not decode.
// Safari, which can't record WebM, still falls through to it and records H.264.
const CANDIDATE_MIME_TYPES = [
  "video/mp4;codecs=avc1,mp4a",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
  "video/mp4",
];

function pickMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  return CANDIDATE_MIME_TYPES.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
}

function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

type RecorderState = "idle" | "previewing" | "recording" | "recorded";

export const LiveRecorder: React.FC<Props> = ({ isLoading, onRecordingReady }) => {
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const [state, setState] = useState<RecorderState>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [recordedFile, setRecordedFile] = useState<File | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const releaseCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (liveVideoRef.current) liveVideoRef.current.srcObject = null;
  };

  useEffect(() => {
    return () => {
      stopTimer();
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      releaseCamera();
    };
  }, []);

  // Attach the camera stream once the live <video> element is on screen.
  useEffect(() => {
    const el = liveVideoRef.current;
    if ((state === "previewing" || state === "recording") && el && streamRef.current) {
      if (el.srcObject !== streamRef.current) el.srcObject = streamRef.current;
      void el.play().catch(() => undefined);
    }
  }, [state]);

  useEffect(() => {
    return () => {
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const openCamera = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || !pickMimeType()) {
      setError("This browser can't record video. Open the app in Chrome or Safari, or upload a phone video instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "environment" },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;
      setState("previewing");
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      setError(
        name === "NotAllowedError"
          ? "Camera or microphone permission was blocked. Allow both in the browser's address bar and try again."
          : name === "NotFoundError"
            ? "No camera or microphone found on this device."
            : "Couldn't open the camera. Try Chrome or Safari, or upload a phone video instead."
      );
    }
  };

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream) return;
    const mimeType = pickMimeType();
    chunksRef.current = [];
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_500_000 });
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      stopTimer();
      const baseType = (recorder.mimeType || mimeType).split(";")[0] || "video/webm";
      const ext = baseType === "video/mp4" ? "mp4" : "webm";
      const blob = new Blob(chunksRef.current, { type: baseType });
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      const file = new File([blob], `dadi-recording-${stamp}.${ext}`, { type: baseType });
      setRecordedFile(file);
      setRecordedUrl(URL.createObjectURL(blob));
      setState("recorded");
      releaseCamera();
    };

    recorder.start(1000);
    setElapsed(0);
    setState("recording");
    timerRef.current = window.setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 1;
        if (next >= MAX_RECORDING_SEC && recorderRef.current?.state === "recording") {
          recorderRef.current.stop();
        }
        return next;
      });
    }, 1000);
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  };

  const recordAgain = () => {
    setRecordedFile(null);
    setRecordedUrl(null);
    setElapsed(0);
    setState("idle");
    void openCamera();
  };

  return (
    <div>
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="relative overflow-hidden rounded-2xl bg-[#231915]">
            {state === "recorded" && recordedUrl ? (
              <video src={recordedUrl} controls playsInline className="aspect-video w-full object-cover" />
            ) : (
              <video
                ref={liveVideoRef}
                muted
                playsInline
                className={`aspect-video w-full object-cover ${state === "idle" ? "opacity-0" : ""}`}
              />
            )}
            {state === "idle" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center text-[#F8EFE6]">
                <Video className="h-8 w-8" />
                <p className="text-sm font-semibold">Camera is off</p>
              </div>
            )}
            {state === "recording" && (
              <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                REC {formatClock(elapsed)} / {formatClock(MAX_RECORDING_SEC)}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 lg:col-span-5">
          <div>
            <p className="text-sm font-semibold text-[#231915]">Tips for a good recording</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[#6B564B]">
              <li>Point the camera at the kadhai and her hands, not her face.</li>
              <li>Ask her to talk the way she normally does: &ldquo;thoda sa ghee&rdquo; is perfect.</li>
              <li>Keep it under 3 minutes. Recording stops on its own at 3:00.</li>
            </ul>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
              {error}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            {state === "idle" && (
              <button
                type="button"
                onClick={() => void openCamera()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4BDAA] bg-white px-4 py-2 text-xs font-semibold text-[#231915] hover:bg-[#F8EFE6]"
              >
                <Video className="h-3.5 w-3.5" />
                Turn On Camera
              </button>
            )}
            {state === "previewing" && (
              <button
                type="button"
                onClick={startRecording}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                <Circle className="h-3.5 w-3.5 fill-current" />
                Start Recording
              </button>
            )}
            {state === "recording" && (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#231915] px-4 py-2 text-xs font-semibold text-white hover:bg-black"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop
              </button>
            )}
            {state === "recorded" && recordedFile && recordedUrl && (
              <>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => onRecordingReady(recordedFile)}
                  className="cursor-pointer rounded-xl bg-[#2E6F40] px-4 py-2 text-xs font-semibold text-white hover:bg-[#245832] disabled:opacity-50"
                >
                  {isLoading ? "Working…" : "Make the recipe"}
                </button>
                <a
                  href={recordedUrl}
                  download={recordedFile.name}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4BDAA] bg-white px-3 py-2 text-xs font-semibold text-[#231915] hover:bg-[#F8EFE6]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Save Copy
                </a>
                <button
                  type="button"
                  onClick={recordAgain}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4BDAA] bg-white px-3 py-2 text-xs font-semibold text-[#231915] hover:bg-[#F8EFE6]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Record Again
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
