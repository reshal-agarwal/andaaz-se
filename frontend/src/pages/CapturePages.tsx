import React, { useRef, useState } from "react";
import { FileVideo, Sparkles, Upload } from "lucide-react";
import { useApp } from "../AppState";
import { Card, PageHeader } from "../components/Layout";
import { LiveRecorder } from "../components/LiveRecorder";
import { AnalyzingScreen, DishNameField, ErrorBanner, PrimaryButton, SecondaryButton } from "./shared";

const MAX_UPLOAD_MB = 500;

export const RecordPage: React.FC = () => {
  const { analyzing, analyzeVideo } = useApp();
  const [dish, setDish] = useState("Gajar ka Halwa");

  return (
    <>
      <PageHeader
        eyebrow="Step 1 of 2"
        title="Record Dadi cooking"
        description="Use your laptop or phone camera. Film her hands and the pan while she talks, then we'll make the recipe."
      />
      <ErrorBanner />
      {analyzing ? (
        <AnalyzingScreen fromVideo />
      ) : (
        <Card className="space-y-6">
          <DishNameField value={dish} onChange={setDish} />
          <LiveRecorder isLoading={analyzing} onRecordingReady={(file) => void analyzeVideo(file, dish)} />
        </Card>
      )}
    </>
  );
};

function formatSize(bytes: number): string {
  return bytes > 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

export const UploadPage: React.FC = () => {
  const { analyzing, analyzeVideo } = useApp();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dish, setDish] = useState("Gajar ka Halwa");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const pick = (f: File | undefined) => {
    setFileError(null);
    if (!f) return;
    if (!f.type.startsWith("video/")) {
      setFileError("That isn't a video file. Choose an .mp4, .mov or .webm video.");
      return;
    }
    if (f.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setFileError(`That video is over ${MAX_UPLOAD_MB} MB. Trim it to the cooking part and try again.`);
      return;
    }
    setFile(f);
  };

  return (
    <>
      <PageHeader
        eyebrow="Step 1 of 2"
        title="Upload a cooking video"
        description="A phone video works best. 1 to 3 minutes of Dadi cooking and talking is plenty."
      />
      <ErrorBanner />
      {analyzing ? (
        <AnalyzingScreen fromVideo />
      ) : (
        <Card className="space-y-6">
          <DishNameField value={dish} onChange={setDish} />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pick(e.dataTransfer.files?.[0]);
            }}
            className={`flex flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-12 text-center transition ${
              dragging ? "border-[#B83B1D] bg-[#FFF0E5]" : "border-[#DFCBB9] bg-[#FDF8F3]"
            }`}
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#B83B1D] shadow-sm">
              {file ? <FileVideo className="h-6 w-6" /> : <Upload className="h-6 w-6" />}
            </span>
            {file ? (
              <>
                <p className="mt-4 font-bold text-[#231915]">{file.name}</p>
                <p className="text-sm text-[#6B564B]">{formatSize(file.size)}</p>
              </>
            ) : (
              <>
                <p className="mt-4 font-bold text-[#231915]">Drag your video here</p>
                <p className="text-sm text-[#6B564B]">or choose it from your computer (.mp4, .mov, .webm)</p>
              </>
            )}
            <input
              ref={inputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => pick(e.target.files?.[0])}
            />
            <SecondaryButton onClick={() => inputRef.current?.click()} className="mt-5 px-4 py-2.5">
              {file ? "Choose a different video" : "Choose video"}
            </SecondaryButton>
          </div>

          {fileError && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {fileError}
            </p>
          )}

          <div className="flex justify-end">
            <PrimaryButton disabled={!file} onClick={() => file && void analyzeVideo(file, dish)}>
              <Sparkles className="h-4 w-4" />
              Make the recipe
            </PrimaryButton>
          </div>
        </Card>
      )}
    </>
  );
};

const SAMPLE_COMMENTARY =
  "Kadhai garam karo aur thoda sa ghee daal do.\nAb laal gajar tez aanch par bhoono jab tak paani sookh na jaaye.\nAb andaaz se doodh daalo bas itna ki gajar doob jaye.\nEk chutki elaichi aur swad anusar cheeni daal ke ghee chhodne tak pakao.";

export const CommentaryPage: React.FC = () => {
  const { analyzing, analyzeTranscript } = useApp();
  const [dish, setDish] = useState("Gajar ka Halwa");
  const [text, setText] = useState(SAMPLE_COMMENTARY);

  return (
    <>
      <PageHeader
        eyebrow="Step 1 of 2"
        title="Type what Dadi says"
        description="No video? Write her instructions the way she says them, in Hindi, English or both. One line per step works best."
      />
      <ErrorBanner />
      {analyzing ? (
        <AnalyzingScreen fromVideo={false} />
      ) : (
        <Card className="space-y-6">
          <DishNameField value={dish} onChange={setDish} />
          <label className="block">
            <span className="text-sm font-semibold text-[#231915]">Her words</span>
            <textarea
              rows={8}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Kadhai garam karo aur thoda sa ghee daal do…"
              className="mt-1.5 w-full rounded-2xl border border-[#DFCBB9] bg-[#FDF8F3] p-4 text-sm leading-relaxed text-[#231915] focus:border-[#B83B1D] focus:outline-none focus:ring-2 focus:ring-[#B83B1D]/15"
            />
          </label>
          <p className="text-xs text-[#8A7064]">
            Without a video we can only go by her words, so measurements are estimates. A video gives better results.
          </p>
          <div className="flex justify-end">
            <PrimaryButton disabled={!text.trim()} onClick={() => void analyzeTranscript(text, dish)}>
              <Sparkles className="h-4 w-4" />
              Make the recipe
            </PrimaryButton>
          </div>
        </Card>
      )}
    </>
  );
};
