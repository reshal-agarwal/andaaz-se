import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  analyzeCookingVideo,
  extractVideoKeyframes,
  fetchAwsStatus,
  fetchDemoRecipe,
  fetchSavedRecipeById,
  fetchSavedRecipes,
  requestPresignedUpload,
  shareRecipeSns,
  translateRecipe,
  uploadVideoToPresignedUrl,
} from "./api";
import { navigate } from "./router";
import type { AgentTraceEvent, AwsStatus, ClipJob, NarrationResponse, RecipeResult, SavedRecipeSummary } from "./types";

export const DEMO_RECIPE_ID = "demo-dadi-gajar-halwa";

export type ClipState = { job?: ClipJob; error?: string; starting?: boolean };

interface AppState {
  awsStatus: AwsStatus | null;
  isLive: boolean;
  backendReachable: boolean;
  recipe: RecipeResult | null;
  savedRecipes: SavedRecipeSummary[];
  activeStep: number;
  setActiveStep: (n: number) => void;
  analyzing: boolean;
  /** Pipeline stages streamed from the backend while a recipe is being made. */
  liveTrace: AgentTraceEvent[];
  translating: boolean;
  /** Language the recipe is currently shown in (Amazon Translate code, "en" = original). */
  language: string;
  error: string | null;
  clearError: () => void;
  notice: string | null;
  clearNotice: () => void;
  uploadedVideoUrl: string | null;
  capturedFrames: string[];
  /** AI step clips keyed by `${recipe_id}:${step_number}`; the Developer page lists their prompts. */
  clips: Record<string, ClipState>;
  setClip: (recipeId: string, stepNumber: number, next: ClipState) => void;
  /** Whole-recipe narration MP3s keyed by `${recipe_id}:${voice language}`. */
  narrations: Record<string, NarrationResponse>;
  setNarration: (key: string, n: NarrationResponse) => void;
  loadDemo: () => Promise<void>;
  analyzeVideo: (file: File, dishHint: string) => Promise<void>;
  analyzeTranscript: (transcript: string, dishHint: string) => Promise<void>;
  translate: (langCode: string) => Promise<void>;
  share: () => Promise<void>;
  openSaved: (recipeId: string) => Promise<void>;
  refreshVault: () => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

export const useApp = (): AppState => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside <AppProvider>");
  return v;
};

const message = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [awsStatus, setAwsStatus] = useState<AwsStatus | null>(null);
  const [backendReachable, setBackendReachable] = useState(true);
  const [recipe, setRecipe] = useState<RecipeResult | null>(null);
  const [originalRecipe, setOriginalRecipe] = useState<RecipeResult | null>(null);
  const [savedRecipes, setSavedRecipes] = useState<SavedRecipeSummary[]>([]);
  const [activeStep, setActiveStep] = useState(1);
  const [analyzing, setAnalyzing] = useState(false);
  const [liveTrace, setLiveTrace] = useState<AgentTraceEvent[]>([]);
  // A "running" marker is replaced in place by the finished event for the same step.
  const pushTrace = useCallback((ev: AgentTraceEvent) => {
    setLiveTrace((prev) => {
      const i = prev.findIndex((p) => p.step === ev.step);
      return i === -1 ? [...prev, ev] : prev.map((p, j) => (j === i ? ev : p));
    });
  }, []);
  const [translating, setTranslating] = useState(false);
  const [language, setLanguage] = useState("en");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null);
  const [capturedFrames, setCapturedFrames] = useState<string[]>([]);
  const [clips, setClips] = useState<Record<string, ClipState>>({});
  const [narrations, setNarrations] = useState<Record<string, NarrationResponse>>({});
  const setNarration = useCallback((key: string, n: NarrationResponse) => {
    setNarrations((prev) => ({ ...prev, [key]: n }));
  }, []);

  const showRecipe = useCallback((r: RecipeResult) => {
    setRecipe(r);
    setOriginalRecipe(r);
    setLanguage("en");
    setActiveStep(1);
  }, []);

  const refreshVault = useCallback(async () => {
    try {
      setSavedRecipes(await fetchSavedRecipes());
    } catch {
      // Vault is optional; the rest of the app still works.
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const [status, demo] = await Promise.all([fetchAwsStatus(), fetchDemoRecipe()]);
        setAwsStatus(status);
        showRecipe(demo);
        setBackendReachable(true);
      } catch {
        setBackendReachable(false);
      }
      await refreshVault();
    })();
  }, [refreshVault, showRecipe]);

  useEffect(() => {
    return () => {
      if (uploadedVideoUrl) URL.revokeObjectURL(uploadedVideoUrl);
    };
  }, [uploadedVideoUrl]);

  const loadDemo = useCallback(async () => {
    setError(null);
    try {
      showRecipe(await fetchDemoRecipe());
      setUploadedVideoUrl(null);
      setCapturedFrames([]);
      navigate("/recipe");
    } catch (err) {
      setError(message(err, "Couldn't load the sample recipe."));
    }
  }, [showRecipe]);

  const analyzeVideo = useCallback(
    async (file: File, dishHint: string) => {
      setError(null);
      setNotice(null);
      setAnalyzing(true);
      setLiveTrace([]);
      setUploadedVideoUrl(URL.createObjectURL(file));
      try {
        const frames = await extractVideoKeyframes(file, 6);
        setCapturedFrames(frames);
        const uploadInfo = await requestPresignedUpload(file.name, file.type || "video/mp4");
        if (!uploadInfo.mock_mode && uploadInfo.upload_url) {
          await uploadVideoToPresignedUrl(uploadInfo.upload_url, file);
        }
        const result = await analyzeCookingVideo({
          dish_hint: dishHint,
          video_s3_uri: uploadInfo.s3_uri,
          captured_frames_base64: frames,
          use_demo: uploadInfo.mock_mode,
        }, pushTrace);
        showRecipe(result);
        await refreshVault();
        navigate("/recipe");
      } catch (err) {
        setError(message(err, "We couldn't turn this video into a recipe. Please try again."));
      } finally {
        setAnalyzing(false);
      }
    },
    [refreshVault, showRecipe, pushTrace]
  );

  const analyzeTranscript = useCallback(
    async (transcript: string, dishHint: string) => {
      setError(null);
      setNotice(null);
      setAnalyzing(true);
      setLiveTrace([]);
      setUploadedVideoUrl(null);
      setCapturedFrames([]);
      try {
        const result = await analyzeCookingVideo({
          dish_hint: dishHint,
          custom_transcript: transcript,
          use_demo: false,
        }, pushTrace);
        showRecipe(result);
        await refreshVault();
        navigate("/recipe");
      } catch (err) {
        setError(message(err, "We couldn't read that commentary. Please try again."));
      } finally {
        setAnalyzing(false);
      }
    },
    [refreshVault, showRecipe, pushTrace]
  );

  const translate = useCallback(
    async (langCode: string) => {
      if (!originalRecipe) return;
      if (langCode === "en") {
        setRecipe(originalRecipe);
        setLanguage("en");
        return;
      }
      setTranslating(true);
      try {
        setRecipe(await translateRecipe(originalRecipe, langCode));
        setLanguage(langCode);
      } catch (err) {
        setError(message(err, "Translation failed."));
      } finally {
        setTranslating(false);
      }
    },
    [originalRecipe]
  );

  const share = useCallback(async () => {
    if (!recipe) return;
    setNotice(null);
    try {
      const res = await shareRecipeSns(recipe);
      setNotice(
        res.mode === "aws-live"
          ? "Recipe sent to your family's email list."
          : "Sharing is ready. Emails go out once the app is connected to AWS."
      );
    } catch (err) {
      setError(message(err, "Sharing failed."));
    }
  }, [recipe]);

  const openSaved = useCallback(
    async (recipeId: string) => {
      setError(null);
      try {
        showRecipe(await fetchSavedRecipeById(recipeId));
        setUploadedVideoUrl(null);
        setCapturedFrames([]);
        navigate("/recipe");
      } catch (err) {
        setError(message(err, "Couldn't open that saved recipe."));
      }
    },
    [showRecipe]
  );

  const setClip = useCallback((recipeId: string, stepNumber: number, next: ClipState) => {
    setClips((prev) => ({ ...prev, [`${recipeId}:${stepNumber}`]: next }));
  }, []);

  const value = useMemo<AppState>(
    () => ({
      awsStatus,
      isLive: awsStatus?.mode === "aws-live",
      backendReachable,
      recipe,
      savedRecipes,
      activeStep,
      setActiveStep,
      analyzing,
      liveTrace,
      translating,
      language,
      error,
      clearError: () => setError(null),
      notice,
      clearNotice: () => setNotice(null),
      uploadedVideoUrl,
      capturedFrames,
      clips,
      setClip,
      narrations,
      setNarration,
      loadDemo,
      analyzeVideo,
      analyzeTranscript,
      translate,
      share,
      openSaved,
      refreshVault,
    }),
    [
      awsStatus,
      backendReachable,
      recipe,
      savedRecipes,
      activeStep,
      analyzing,
      liveTrace,
      translating,
      language,
      error,
      notice,
      uploadedVideoUrl,
      capturedFrames,
      clips,
      setClip,
      narrations,
      setNarration,
      loadDemo,
      analyzeVideo,
      analyzeTranscript,
      translate,
      share,
      openSaved,
      refreshVault,
    ]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};
