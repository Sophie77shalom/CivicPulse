"use client";

import {
  Check,
  ChevronDown,
  LoaderCircle,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { ReportResult, type ReporterOutcome } from "@/components/reporter/report-result";
import { PhotoField } from "@/components/reporter/photo-field";
import { QueueStatus } from "@/components/reporter/queue-status";
import { useOfflineQueue } from "@/hooks/use-offline-queue";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { autoSpeak } from "@/lib/client/speech";
import type { CompressedPhoto } from "@/lib/client/image-compression";
import { getReporterId } from "@/lib/client/reporter-id";
import { categories, findZone, theme, zones } from "@/lib/theme/client";
import type { ReportView, TriageResult } from "@/lib/domain/types";
import { cx, scrollIntoViewSoft } from "@/lib/utils";

type FieldErrors = Record<string, string>;

type SuccessPayload = {
  report: ReportView;
  merged: boolean;
  outcome: TriageResult;
};

const FIELD_IDS: Record<string, string> = {
  categoryId: "category-group",
  zoneId: "zone",
  landmark: "landmark",
  text: "report-text",
};

function focusField(field: string) {
  const element = document.getElementById(FIELD_IDS[field] ?? field);
  element?.scrollIntoView({ block: "center", behavior: "smooth" });
  element?.focus({ preventScroll: true });
}

export function ReporterForm() {
  const [categoryId, setCategoryId] = useState("");
  const [zoneId, setZoneId] = useState(zones[0]?.id ?? "");
  const [landmark, setLandmark] = useState("");
  const [text, setText] = useState("");
  const [language, setLanguage] = useState<"en" | "sw">("en");
  const [photo, setPhoto] = useState<CompressedPhoto | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ReporterOutcome | null>(null);

  const resultRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const online = useOnlineStatus();
  const queue = useOfflineQueue();
  const speech = useSpeechRecognition((transcript) => {
    setText((previous) => `${previous}${previous ? " " : ""}${transcript}`.slice(0, 280));
    setErrors((previous) => ({ ...previous, text: "" }));
  }, language);

  useEffect(() => {
    if (!result) return;
    const frame = requestAnimationFrame(() => scrollIntoViewSoft(resultRef.current));
    return () => cancelAnimationFrame(frame);
  }, [result]);

  useEffect(() => {
    if (queue.notice?.tone !== "success" || queue.pending > 0) return;
    setResult((previous) =>
      previous?.kind === "offline" && !previous.synced ? { ...previous, synced: true } : previous,
    );
  }, [queue.notice, queue.pending]);

  const selectedZone = findZone(zoneId);

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (!categoryId) next.categoryId = "Pick the type of issue so it reaches the right team.";
    if (!zoneId) next.zoneId = "Choose the zone where this is happening.";
    const clean = text.trim();
    if (clean.length < 10) {
      next.text = "Add at least 10 characters so coordinators know what is wrong.";
    } else if (clean.length > 280) {
      next.text = "Keep it under 280 characters.";
    }
    if (landmark.trim().length > 100) {
      next.landmark = "Keep the landmark under 100 characters.";
    }
    return next;
  }

  function resetForm() {
    setCategoryId("");
    setLandmark("");
    setText("");
    setPhoto(null);
    setPhotoError(null);
    setErrors({});
    setFormError(null);
  }

  function queueReport(payload: Parameters<typeof queue.enqueue>[0]) {
    const count = queue.enqueue(payload);
    setResult({ kind: "offline", count, synced: false });
    resetForm();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);
    const found = validate();
    if (Object.keys(found).length > 0) {
      setErrors(found);
      focusField(Object.keys(found)[0]);
      return;
    }
    setErrors({});

    const payload = {
      categoryId,
      zoneId,
      landmark: landmark.trim() || null,
      text: text.trim(),
      language,
      photoDataUrl: photo?.dataUrl ?? null,
      reporterId: getReporterId(),
    };

    if (!online) {
      queueReport(payload);
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(9000),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string; fieldErrors?: FieldErrors }
          | null;
        if (response.status === 422 && data?.fieldErrors) {
          setErrors(data.fieldErrors);
          setFormError(data.error ?? "Check the highlighted fields.");
          const firstField = Object.keys(data.fieldErrors)[0];
          if (firstField) focusField(firstField);
        } else {
          setFormError(data?.error ?? "Your report did not send. Please try again.");
        }
        return;
      }

      const data = (await response.json()) as SuccessPayload;
      setResult({ kind: "success", report: data.report, merged: data.merged, outcome: data.outcome });
      resetForm();
      autoSpeak(
        `${data.report.title}. ${theme.urgency[data.report.urgency].label} urgency. ${data.outcome.rationale}`,
      );
    } catch {
      queueReport(payload);
    } finally {
      setSubmitting(false);
    }
  }

  const descriptionError = errors.text;

  return (
    <div className="space-y-4">
      {result && (
        <div ref={resultRef}>
          <ReportResult
            outcome={result}
            syncing={queue.syncing}
            onDismiss={() => setResult(null)}
            onAnother={() => setResult(null)}
            onSync={() => void queue.flush()}
          />
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="border-b border-line bg-surface/60 px-4 py-3 sm:px-6">
          <QueueStatus
            online={online}
            pending={queue.pending}
            syncing={queue.syncing}
            notice={queue.notice}
            onSync={() => void queue.flush()}
            onDismiss={queue.dismissNotice}
          />
          {online && queue.pending === 0 && !queue.notice && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-ok" aria-hidden="true" />
              Online · your report saves the moment you hit send
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} noValidate aria-busy={submitting} className="p-4 sm:p-6">
          <fieldset
            id="category-group"
            tabIndex={-1}
            className="scroll-mt-24"
            aria-describedby={errors.categoryId ? "category-error" : undefined}
          >
            <legend className="label">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-ink text-xs font-bold text-paper">
                1
              </span>
              What kind of issue?
            </legend>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {categories.map((category, index) => {
                const selected = categoryId === category.id;
                return (
                  <label
                    key={category.id}
                    className={cx(
                      "category-option relative flex min-h-[76px] cursor-pointer items-start gap-2 rounded-xl border p-3 transition-colors",
                      selected
                        ? "border-brand bg-brand-soft/70 ring-2 ring-brand/25"
                        : "border-line bg-raise hover:border-brand/40 hover:bg-surface",
                      index === categories.length - 1 && categories.length % 2 === 1
                        ? "col-span-2 sm:col-span-1"
                        : "",
                    )}
                  >
                    <input
                      type="radio"
                      name="category"
                      value={category.id}
                      checked={selected}
                      onChange={() => {
                        setCategoryId(category.id);
                        setErrors((previous) => ({ ...previous, categoryId: "" }));
                      }}
                      className="sr-only"
                    />
                    <span
                      className={cx(
                        "mt-0.5 grid h-8 w-8 flex-none place-items-center rounded-lg",
                        selected ? "bg-brand text-on-brand" : "bg-brand-soft text-brand",
                      )}
                    >
                      <CategoryIcon name={category.icon} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold leading-tight">
                        {category.label}
                      </span>
                      <span className="mt-0.5 hidden text-[11px] leading-snug text-muted sm:block">
                        {category.description}
                      </span>
                    </span>
                    {selected && (
                      <Check
                        aria-hidden="true"
                        className="absolute right-2 top-2 h-4 w-4 text-brand"
                      />
                    )}
                  </label>
                );
              })}
            </div>
            {errors.categoryId && (
              <p id="category-error" role="alert" className="field-error">
                {errors.categoryId}
              </p>
            )}
          </fieldset>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="zone" className="label">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-ink text-xs font-bold text-paper">
                  2
                </span>
                Where is it?
              </label>
              <div className="relative mt-2">
                <select
                  id="zone"
                  value={zoneId}
                  onChange={(event) => {
                    setZoneId(event.target.value);
                    setErrors((previous) => ({ ...previous, zoneId: "" }));
                  }}
                  className="input scroll-mt-24 appearance-none pr-10"
                  aria-invalid={Boolean(errors.zoneId)}
                  aria-describedby={errors.zoneId ? "zone-error" : undefined}
                >
                  {zones.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                />
              </div>
              {selectedZone && <p className="hint mt-1">{selectedZone.hint}</p>}
              {errors.zoneId && (
                <p id="zone-error" role="alert" className="field-error">
                  {errors.zoneId}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="landmark" className="label">
                Landmark <span className="font-normal text-muted">(optional)</span>
              </label>
              <input
                id="landmark"
                type="text"
                value={landmark}
                maxLength={100}
                onChange={(event) => {
                  setLandmark(event.target.value);
                  setErrors((previous) => ({ ...previous, landmark: "" }));
                }}
                className="input mt-2 scroll-mt-24"
                placeholder="e.g. beside the north bus shelter"
                aria-invalid={Boolean(errors.landmark)}
              />
              <p className="hint mt-1">Helps coordinators find it without calling you.</p>
              {errors.landmark && (
                <p role="alert" className="field-error">
                  {errors.landmark}
                </p>
              )}
            </div>
          </div>

          <div className="mt-5">
            <div className="flex items-end justify-between gap-2">
              <label htmlFor="report-text" className="label">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-ink text-xs font-bold text-paper">
                  3
                </span>
                What&apos;s happening?
              </label>
              <span
                className={cx(
                  "tnum text-xs font-medium",
                  text.length > 260 ? "text-warn" : "text-muted",
                )}
                aria-hidden="true"
              >
                {text.length}/280
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-muted">Speak or type in</span>
              <div
                role="group"
                aria-label="Report language"
                className="flex rounded-full border border-line bg-raise p-0.5"
              >
                {(
                  [
                    { id: "en", label: "English" },
                    { id: "sw", label: "Kiswahili" },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={language === option.id}
                    onClick={() => setLanguage(option.id)}
                    className={cx(
                      "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                      language === option.id
                        ? "bg-ink text-paper"
                        : "text-muted hover:text-ink",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-muted">Your original words are kept.</span>
            </div>
            <div className="relative mt-2">
              <textarea
                id="report-text"
                ref={textRef}
                value={text}
                onChange={(event) => {
                  setText(event.target.value.slice(0, 280));
                  setErrors((previous) => ({ ...previous, text: "" }));
                }}
                rows={4}
                maxLength={280}
                className="input scroll-mt-24"
                placeholder={
                  language === "sw"
                    ? "mf. Waya ya umeme inaning'inia juu ya kituo, watu wanapita chini."
                    : "e.g. Live wire hanging over the shelter, people are walking underneath."
                }
                aria-invalid={Boolean(descriptionError)}
                aria-describedby={`text-count${descriptionError ? " text-error" : ""}`}
              />
            </div>
            {speech.supported && (
              <button
                type="button"
                onClick={speech.toggle}
                aria-pressed={speech.listening}
                className={cx(
                  "btn mt-2 w-full",
                  speech.listening ? "btn-primary" : "btn-ghost",
                )}
              >
                {speech.listening ? (
                  <MicOff aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <Mic aria-hidden="true" className="h-4 w-4" />
                )}
                {speech.listening
                  ? "Listening… tap to stop"
                  : language === "sw"
                    ? "Speak in Kiswahili"
                    : "Speak in English"}
              </button>
            )}
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              <p id="text-count" className="hint">
                {speech.supported
                  ? language === "sw"
                    ? "Browsers that support Kiswahili dictation transcribe locally. You can also type."
                    : "Type or use the mic. Your browser transcribes locally."
                  : "Plain text works. You can add a photo below."}
              </p>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-muted">Try:</span>
              {(language === "sw" && theme.app.reportExamplesSw.length > 0
                ? theme.app.reportExamplesSw
                : theme.app.reportExamples
              ).map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    setText(example.slice(0, 280));
                    setErrors((previous) => ({ ...previous, text: "" }));
                    textRef.current?.focus();
                  }}
                  className="rounded-full border border-line bg-raise px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:border-brand/40 hover:text-ink"
                >
                  {example}
                </button>
              ))}
            </div>
            {descriptionError && (
              <p id="text-error" role="alert" className="field-error">
                <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 flex-none" />
                {descriptionError}
              </p>
            )}
          </div>

          <div className="mt-5">
            <div className="mb-2 flex items-center gap-2">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-ink text-xs font-bold text-paper">
                4
              </span>
              <span className="text-sm font-semibold">Add a photo</span>
            </div>
            <PhotoField
              value={photo}
              onChange={(next) => {
                setPhoto(next);
                setPhotoError(null);
              }}
              error={photoError}
              onError={setPhotoError}
            />
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-danger/40 bg-danger-soft p-3 text-sm text-danger"
            >
              <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 flex-none" />
              <span>{formError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn btn-primary mt-5 w-full text-base"
          >
            {submitting ? (
              <LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin" />
            ) : (
              <Send aria-hidden="true" className="h-5 w-5" />
            )}
            {submitting ? "Saving and triaging…" : "Send report"}
          </button>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
            Saved before AI triage · no account · works offline
          </p>
        </form>
      </div>
    </div>
  );
}
