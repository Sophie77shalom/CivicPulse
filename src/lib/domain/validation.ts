import { z } from "zod";
import {
  REPORT_CHANNELS,
  REPORT_LANGUAGES,
  URGENCIES,
  VERIFICATION_VERDICTS,
} from "./constants";

const trimmed = (min: number, max: number, message: string) =>
  z
    .string()
    .transform((value) => value.trim())
    .pipe(z.string().min(min, message).max(max, message));

const optionalTrimmed = (max: number) =>
  z
    .string()
    .nullish()
    .transform((value) => {
      const clean = (value ?? "").trim();
      return clean.length ? clean : null;
    })
    .pipe(z.string().max(max, `Keep this under ${max} characters.`).nullable());

const photoDataUrl = z
  .string()
  .max(400_000, "Photo is too large. Try a smaller image.")
  .regex(/^data:image\/[a-z0-9.+-]+;base64,/i, "Photo must be an image.")
  .nullish()
  .transform((value) => value ?? null);

export const reportInputSchema = z.object({
  categoryId: trimmed(1, 40, "Choose a category."),
  zoneId: trimmed(1, 40, "Choose a zone."),
  landmark: optionalTrimmed(100),
  text: trimmed(10, 280, "Add 10–280 characters so coordinators know what is wrong."),
  photoDataUrl,
  reporterId: optionalTrimmed(100),
  channel: z.enum(REPORT_CHANNELS).default("web"),
  language: z.enum(REPORT_LANGUAGES).default("en"),
});

export type ReportInputParsed = z.infer<typeof reportInputSchema>;

export const reportActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("claim"),
    actor: trimmed(1, 60, "Add your name before claiming."),
  }),
  z.object({
    type: z.literal("assign"),
    actor: optionalTrimmed(60),
    assignee: trimmed(1, 60, "Choose a team member."),
  }),
  z.object({
    type: z.literal("set_follow_up"),
    actor: optionalTrimmed(60),
    followUpOn: z.preprocess(
      (value) => (value === "" || value === undefined ? null : value),
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.")
        .nullable(),
    ),
  }),
  z.object({
    type: z.literal("resolve"),
    actor: optionalTrimmed(60),
    note: trimmed(10, 500, "Add a resolution note of 10–500 characters."),
    afterPhotoDataUrl: photoDataUrl,
  }),
  z.object({
    type: z.literal("reopen"),
    actor: optionalTrimmed(60),
  }),
  z.object({
    type: z.literal("update"),
    actor: optionalTrimmed(60),
    note: trimmed(10, 280, "Add a public update of 10–280 characters."),
  }),
  z.object({
    type: z.literal("set_urgency"),
    actor: optionalTrimmed(60),
    urgency: z.enum(URGENCIES),
    reason: trimmed(10, 280, "Explain the priority change in 10–280 characters."),
  }),
]);

export type ReportActionParsed = z.infer<typeof reportActionSchema>;

export const verifySchema = z.object({
  verdict: z.enum(VERIFICATION_VERDICTS),
  token: trimmed(8, 100, "A verifier token is required."),
});

export type VerifyParsed = z.infer<typeof verifySchema>;

export function fieldErrorsFromZod(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0]?.toString();
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}
