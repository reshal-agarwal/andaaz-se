import { useCallback, useEffect, useRef, useState } from "react";
import { speakStepPolly } from "./api";

export type VoiceLang = "en-IN" | "hi-IN";

/**
 * Reads text aloud with Amazon Polly (voice "Kajal", neural Hindi or Indian English).
 * When Polly isn't connected (sample mode) it falls back to the browser's own voice.
 * `speak` resolves when the audio has finished, so callers can play steps one after another.
 */
export function useSpeaker() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const runId = useRef(0);
  const [speaking, setSpeaking] = useState(false);

  const stop = useCallback(() => {
    runId.current += 1;
    audioRef.current?.pause();
    audioRef.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  useEffect(() => stop, [stop]);

  const speakOnce = useCallback(async (text: string, lang: VoiceLang, rate: number, id: number): Promise<void> => {
    try {
      const res = await speakStepPolly(text, lang);
      if (id !== runId.current) return;
      if (res.audio_base64) {
        const audio = new Audio(`data:${res.content_type};base64,${res.audio_base64}`);
        audio.playbackRate = rate;
        audioRef.current = audio;
        await new Promise<void>((resolve) => {
          audio.onended = () => resolve();
          audio.onerror = () => resolve();
          audio.onpause = () => resolve();
          void audio.play().catch(() => resolve());
        });
        return;
      }
    } catch {
      // Fall through to the browser voice.
    }
    if (id !== runId.current || !("speechSynthesis" in window)) return;
    await new Promise<void>((resolve) => {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.rate = rate;
      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    });
  }, []);

  /** Speak one or more texts in order. Calling stop() (or speak again) cancels the rest. */
  const speak = useCallback(
    async (texts: string[], lang: VoiceLang, rate = 1, onItem?: (index: number) => void): Promise<void> => {
      stop();
      const id = runId.current;
      setSpeaking(true);
      for (let i = 0; i < texts.length; i++) {
        if (id !== runId.current) return;
        onItem?.(i);
        await speakOnce(texts[i], lang, rate, id);
      }
      if (id === runId.current) setSpeaking(false);
    },
    [speakOnce, stop]
  );

  return { speak, stop, speaking };
}
