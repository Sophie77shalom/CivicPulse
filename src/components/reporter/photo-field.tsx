"use client";

import { Camera, ImagePlus, LoaderCircle, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import {
  compressImage,
  type CompressedPhoto,
} from "@/lib/client/image-compression";
import { cx, formatBytes } from "@/lib/utils";

type Props = {
  value: CompressedPhoto | null;
  onChange: (photo: CompressedPhoto | null) => void;
  error: string | null;
  onError: (message: string | null) => void;
  label?: string;
  hint?: string;
  buttonLabel?: string;
  altText?: string;
};

export function PhotoField({
  value,
  onChange,
  error,
  onError,
  label = "Photo",
  hint = "Resized on your device to under 100 KB, so it sends on a 3G connection.",
  buttonLabel = "Add a photo",
  altText = "Preview of the attached report photo",
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    onError(null);
    if (!file.type.startsWith("image/")) {
      onError("Choose an image file (JPG, PNG, or WebP).");
      return;
    }
    setBusy(true);
    try {
      const compressed = await compressImage(file);
      onChange(compressed);
    } catch {
      onError("That photo could not be processed. Try a different image.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <span className="label" id={labelId}>
        <ImagePlus aria-hidden="true" className="h-4 w-4 text-brand" />
        {label} <span className="font-normal text-muted">(optional)</span>
      </span>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-labelledby={labelId}
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />

      {value ? (
        <div className="mt-2 flex items-center gap-3 rounded-xl border border-line bg-raise p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value.dataUrl}
            alt={altText}
            className="h-16 w-16 flex-none rounded-lg border border-line object-cover"
          />
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-semibold text-ink">
              {formatBytes(value.bytes)} · {value.width}×{value.height}
            </p>
            <p className="mt-0.5 text-muted">
              {value.bytes <= 100 * 1024
                ? "Compressed for weak connections."
                : "Compressed as far as possible."}
            </p>
            <div className="mt-1 flex gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="font-semibold text-brand hover:underline"
              >
                Replace
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="icon-btn"
            aria-label="Remove photo"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="btn btn-secondary mt-2 w-full justify-start text-sm"
        >
          {busy ? (
            <LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" />
          ) : (
            <Camera aria-hidden="true" className="h-5 w-5" />
          )}
          {busy ? "Compressing photo…" : buttonLabel}
        </button>
      )}

      <p className="hint mt-1.5">{hint}</p>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
