"use client";

import { Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { speechSupported, speakText } from "@/lib/client/speech";

export function ListenButton({
  text,
  label = "Read this card aloud",
}: {
  text: string;
  label?: string;
}) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(speechSupported());
  }, []);

  if (!ready) return null;

  return (
    <button
      type="button"
      onClick={() => speakText(text)}
      className="icon-btn"
      aria-label={label}
      title={label}
    >
      <Volume2 aria-hidden="true" className="h-5 w-5" />
    </button>
  );
}
