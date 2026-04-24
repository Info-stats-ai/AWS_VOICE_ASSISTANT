"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  publicKey: string | null;
  assistantId: string | null;
  onTranscript: (text: string) => void;
};

/**
 * Upgraded voice interface powered by Vapi.
 * Only renders a button if NEXT_PUBLIC_VAPI_PUBLIC_KEY is set.
 * Uses Vapi's web SDK for real phone-like voice conversations with an
 * assistant configured in the Vapi dashboard.
 */
export default function VapiCall({ publicKey, assistantId, onTranscript }: Props) {
  const [inCall, setInCall] = useState(false);
  const [status, setStatus] = useState<string>("idle");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const vapiRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      try {
        vapiRef.current?.stop?.();
      } catch {
        // noop
      }
    };
  }, []);

  async function start() {
    if (!publicKey) return;
    try {
      const mod = await import("@vapi-ai/web");
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const Vapi = (mod as any).default ?? (mod as any).Vapi;
      const client = new Vapi(publicKey);
      vapiRef.current = client;

      client.on("call-start", () => {
        setInCall(true);
        setStatus("connected");
      });
      client.on("call-end", () => {
        setInCall(false);
        setStatus("idle");
      });
      client.on("speech-start", () => setStatus("speaking"));
      client.on("speech-end", () => setStatus("listening"));
      client.on(
        "message",
        (m: {
          type?: string;
          role?: string;
          transcript?: string;
        }) => {
          if (m.type === "transcript" && m.role === "user" && m.transcript) {
            onTranscript(m.transcript);
          }
        },
      );
      client.on("error", () => setStatus("error"));

      if (assistantId) {
        await client.start(assistantId);
      } else {
        // No assistant id configured — bail quickly
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  }

  async function stop() {
    try {
      vapiRef.current?.stop?.();
    } catch {
      // ignore
    }
    setInCall(false);
    setStatus("idle");
  }

  if (!publicKey) return null;

  return (
    <button
      onClick={inCall ? stop : start}
      className={`text-[11px] px-3 py-1.5 rounded-lg border transition-colors ${
        inCall
          ? "bg-rose-500/20 border-rose-500/40 text-rose-200"
          : "bg-indigo-500/15 border-indigo-500/30 text-indigo-200 hover:bg-indigo-500/25"
      }`}
      title={assistantId ? "Vapi call" : "Vapi assistant id missing"}
    >
      {inCall ? `End call · ${status}` : "Vapi call"}
    </button>
  );
}
