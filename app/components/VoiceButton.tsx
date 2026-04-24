"use client";

import { useState } from "react";

type Props = {
  onTranscript: (text: string) => void;
  disabled?: boolean;
  lang?: string;
};

/**
 * A lightweight voice input button using the browser SpeechRecognition API.
 * Lets the user say "Do diligence on Anthropic" and the result is dispatched
 * to the onTranscript callback.
 *
 * We keep this as a zero-dependency fallback. When NEXT_PUBLIC_VAPI_PUBLIC_KEY
 * is configured, the parent can upgrade to a full Vapi Web call.
 */
export default function VoiceButton({ onTranscript, disabled, lang }: Props) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function start() {
    if (typeof window === "undefined") return;
    const Ctor =
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).SpeechRecognition ||
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).webkitSpeechRecognition;
    if (!Ctor) {
      setError("Voice input needs Chrome/Edge or a Vapi key.");
      return;
    }
    const rec = new Ctor();
    rec.lang = lang ?? "en-US";
    rec.continuous = false;
    rec.interimResults = false;

    rec.onresult = (e: unknown) => {
      const ev = e as { results: { [i: number]: { [j: number]: { transcript: string } } }; resultIndex: number };
      const transcript = ev.results[0][0].transcript;
      onTranscript(transcript);
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    setError(null);
    setListening(true);
    rec.start();
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        disabled={disabled}
        onClick={start}
        className={`relative size-14 rounded-full grid place-items-center transition-all shadow-xl ${
          listening
            ? "bg-rose-500 shadow-rose-500/40"
            : "bg-indigo-500 hover:bg-indigo-400 shadow-indigo-500/30"
        } disabled:opacity-40 disabled:cursor-not-allowed`}
        title="Hold to speak"
      >
        {listening && (
          <span className="absolute inset-0 rounded-full bg-rose-500/40 animate-ping" />
        )}
        <svg
          className="size-6 text-white relative"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z"
          />
        </svg>
      </button>
      <span className="text-[10px] text-neutral-500">
        {listening ? "listening…" : "tap to speak"}
      </span>
      {error && <span className="text-[10px] text-rose-400">{error}</span>}
    </div>
  );
}
