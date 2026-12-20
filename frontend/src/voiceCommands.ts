import { useEffect, useRef, useState } from "react";

export type VoiceCommand = "next" | "previous" | "repeat" | "howMuch" | "readyWhen" | "stop";

// Hinglish and English phrasings a cook might say with messy hands.
// JS \b is ASCII-only, so Devanagari alternatives sit outside the word-boundary group.
const COMMANDS: [VoiceCommand, RegExp][] = [
  ["next", /\b(?:next|aage|agla|aagey)\b|आगे|अगला/i],
  ["previous", /\b(?:back|previous|peeche|pichla)\b|पीछे|पिछला/i],
  ["howMuch", /\b(?:how much|kitna|kitni|quantity)\b|कितना|कितनी/i],
  ["readyWhen", /\b(?:ready|kab tak|when|done)\b|कब तक/i],
  ["repeat", /\b(?:repeat|again|dobara|phir se)\b|फिर से|दोबारा/i],
  ["stop", /\b(?:stop|ruko|bas)\b|रुको|बस/i],
];

export function matchCommand(transcript: string): VoiceCommand | null {
  for (const [cmd, re] of COMMANDS) if (re.test(transcript)) return cmd;
  return null;
}

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
};

const RecognitionCtor = (): (new () => Recognition) | undefined =>
  (window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition })
    .SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition;

export const voiceCommandsSupported = () => typeof window !== "undefined" && !!RecognitionCtor();

/**
 * Listen continuously for spoken commands while `enabled`. `muted` (e.g. while the app is
 * reading aloud) ignores what is heard so the app doesn't react to its own voice.
 */
export function useVoiceCommands(enabled: boolean, muted: boolean, onCommand: (cmd: VoiceCommand) => void) {
  const [heard, setHeard] = useState("");
  const [error, setError] = useState<string | null>(null);
  const handler = useRef(onCommand);
  const mutedRef = useRef(muted);
  handler.current = onCommand;
  mutedRef.current = muted;

  useEffect(() => {
    const Ctor = RecognitionCtor();
    if (!enabled || !Ctor) return;
    let active = true;
    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      const text = e.results[e.results.length - 1][0].transcript.trim();
      if (mutedRef.current) return;
      setHeard(text);
      const cmd = matchCommand(text);
      if (cmd) handler.current(cmd);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") {
        active = false;
        setError("Microphone permission was denied.");
      }
    };
    rec.onend = () => {
      if (active) rec.start(); // browsers stop after silence; keep listening
    };
    setError(null);
    rec.start();
    return () => {
      active = false;
      rec.stop();
    };
  }, [enabled]);

  return { heard, error };
}
