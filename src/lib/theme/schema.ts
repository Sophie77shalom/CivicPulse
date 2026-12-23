import { z } from "zod";
import { REPORT_CHANNELS, REPORT_LANGUAGES, URGENCIES } from "@/lib/domain/constants";

const slug = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens.");

export const categorySchema = z.object({
  id: slug,
  label: z.string().min(1).max(40),
  icon: z.string().min(1).max(30),
  description: z.string().min(1).max(120),
  keywords: z.array(z.string().min(2).max(40)).min(1).max(24),
});

export const zoneSchema = z.object({
  id: slug,
  label: z.string().min(1).max(60),
  hint: z.string().min(1).max(120),
  keywords: z.array(z.string().min(2).max(40)).min(1).max(24),
});

export const teamMemberSchema = z.object({
  name: z.string().min(1).max(60),
  role: z.string().min(1).max(40),
});

const urgencyDefinitionSchema = z.object({
  label: z.string().min(1).max(20),
  description: z.string().min(1).max(160),
  responseTarget: z.string().min(1).max(40),
  responseMinutes: z.number().int().min(5).max(20_160),
});

const appInfoSchema = z.object({
  name: z.string().min(1).max(40),
  tagline: z.string().min(1).max(120),
  subtitle: z.string().min(1).max(80),
  heroTitle: z.string().min(1).max(80),
  heroBody: z.string().min(1).max(400),
  reportExamples: z.array(z.string().min(8).max(160)).min(1).max(5),
  reportExamplesSw: z.array(z.string().min(8).max(160)).min(1).max(5).default([]),
  impactTitle: z.string().min(1).max(80),
  impactSubtitle: z.string().min(1).max(160),
  locale: z.string().min(2).max(20),
});

const rulesSchema = z.object({
  criticalKeywords: z.array(z.string().min(2).max(40)).min(1),
  highKeywords: z.array(z.string().min(2).max(40)).min(1),
  lowKeywords: z.array(z.string().min(2).max(40)).min(1),
  duplicateThreshold: z.number().min(0.2).max(0.95),
});

const aiSchema = z.object({
  persona: z.string().min(10).max(600),
  normalizationGuide: z.string().min(10).max(400),
  urgencyGuide: z.string().min(10).max(600),
  dedupeGuide: z.string().min(10).max(400),
  maxCandidates: z.number().int().min(1).max(30),
});

export const seedReportSchema = z.object({
  ref: z.string().regex(/^[A-Z]{2}-\d{3,6}$/, "Seed refs look like CP-1234."),
  minutesAgo: z.number().int().positive(),
  rawText: z.string().min(10).max(280),
  title: z.string().min(6).max(120),
  categoryId: slug,
  zoneId: slug,
  landmark: z.string().max(100).default(""),
  urgency: z.enum(URGENCIES),
  rationale: z.string().min(10).max(240),
  status: z.enum(["open", "in_progress", "resolved"]),
  channel: z.enum(REPORT_CHANNELS).default("web"),
  language: z.enum(REPORT_LANGUAGES).default("en"),
  reportCount: z.number().int().min(1).max(50),
  fixedVerifications: z.number().int().min(0).max(20).default(0),
  stillVerifications: z.number().int().min(0).max(20).default(0),
  assignee: z.string().max(60).optional(),
  followUpInDays: z.number().int().min(-30).max(90).optional(),
  firstResponseMinutes: z.number().int().positive().optional(),
  resolvedMinutes: z.number().int().positive().optional(),
  resolutionNote: z.string().min(10).max(400).optional(),
});

export const themeSchema = z
  .object({
    version: z.literal(1),
    app: appInfoSchema,
    zones: z.array(zoneSchema).min(2).max(12),
    categories: z.array(categorySchema).min(2).max(8),
    team: z.array(teamMemberSchema).min(1).max(12),
    urgency: z.object({
      critical: urgencyDefinitionSchema,
      high: urgencyDefinitionSchema,
      medium: urgencyDefinitionSchema,
      low: urgencyDefinitionSchema,
    }),
    rules: rulesSchema,
    ai: aiSchema,
    seed: z.array(seedReportSchema).min(1).max(30),
  })
  .superRefine((theme, ctx) => {
    const checkUnique = (values: string[], path: string, label: string) => {
      const seen = new Set<string>();
      values.forEach((value, index) => {
        if (seen.has(value)) {
          ctx.addIssue({
            code: "custom",
            path: [path, index, "id"],
            message: `Duplicate ${label} id "${value}".`,
          });
        }
        seen.add(value);
      });
    };

    checkUnique(
      theme.categories.map((category) => category.id),
      "categories",
      "category",
    );
    checkUnique(
      theme.zones.map((zone) => zone.id),
      "zones",
      "zone",
    );

    const teamNames = new Set<string>();
    theme.team.forEach((member, index) => {
      if (teamNames.has(member.name)) {
        ctx.addIssue({
          code: "custom",
          path: ["team", index, "name"],
          message: `Duplicate team member "${member.name}".`,
        });
      }
      teamNames.add(member.name);
    });

    const categoryIds = new Set(theme.categories.map((category) => category.id));
    const zoneIds = new Set(theme.zones.map((zone) => zone.id));
    const refs = new Set<string>();

    theme.seed.forEach((seed, index) => {
      const path = ["seed", index];
      if (!categoryIds.has(seed.categoryId)) {
        ctx.addIssue({
          code: "custom",
          path: [...path, "categoryId"],
          message: `Unknown category "${seed.categoryId}".`,
        });
      }
      if (!zoneIds.has(seed.zoneId)) {
        ctx.addIssue({
          code: "custom",
          path: [...path, "zoneId"],
          message: `Unknown zone "${seed.zoneId}".`,
        });
      }
      if (seed.assignee && !teamNames.has(seed.assignee)) {
        ctx.addIssue({
          code: "custom",
          path: [...path, "assignee"],
          message: `Unknown assignee "${seed.assignee}".`,
        });
      }
      if (refs.has(seed.ref)) {
        ctx.addIssue({ code: "custom", path: [...path, "ref"], message: "Duplicate seed ref." });
      }
      refs.add(seed.ref);

      if (seed.firstResponseMinutes && seed.firstResponseMinutes >= seed.minutesAgo) {
        ctx.addIssue({
          code: "custom",
          path: [...path, "firstResponseMinutes"],
          message: "First response must happen before now.",
        });
      }
      if (seed.status === "in_progress") {
        if (!seed.assignee) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "assignee"],
            message: "In-progress seed reports need an assignee.",
          });
        }
        if (!seed.firstResponseMinutes) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "firstResponseMinutes"],
            message: "In-progress seed reports need a first response time.",
          });
        }
      }
      if (seed.status === "resolved") {
        if (seed.followUpInDays !== undefined) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "followUpInDays"],
            message: "Resolved seeds cannot carry a follow-up.",
          });
        }
        if (!seed.resolvedMinutes || !seed.resolutionNote) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "resolutionNote"],
            message: "Resolved seed reports need a resolution note and time.",
          });
        } else if (seed.resolvedMinutes >= seed.minutesAgo) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "resolvedMinutes"],
            message: "Resolution must happen before now.",
          });
        } else if (
          seed.firstResponseMinutes &&
          seed.firstResponseMinutes > seed.resolvedMinutes
        ) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "resolvedMinutes"],
            message: "Resolution cannot happen before the first response.",
          });
        }
      }
    });
  });

export type Theme = z.infer<typeof themeSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Zone = z.infer<typeof zoneSchema>;
export type TeamMember = z.infer<typeof teamMemberSchema>;
export type AppInfo = z.infer<typeof appInfoSchema>;
export type SeedReport = z.infer<typeof seedReportSchema>;
export type UrgencyDefinition = z.infer<typeof urgencyDefinitionSchema>;

export function parseTheme(raw: unknown): Theme {
  return themeSchema.parse(raw);
}
