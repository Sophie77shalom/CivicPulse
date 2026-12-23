import type {
  FieldErrors,
  ImpactData,
  ImpactStats,
  Report,
  ReportAction,
  SubmitResult,
  TrackResult,
  TriageResult,
  VerifyResult,
} from "@/lib/domain/types";
import { dateKey, parseDateKey } from "@/lib/domain/follow-up";
import { sortForBoard } from "@/lib/domain/priority";
import { minutesBetween } from "@/lib/domain/time";
import { countVerifications, toReportView } from "@/lib/domain/types";
import {
  fieldErrorsFromZod,
  reportActionSchema,
  reportInputSchema,
  verifySchema,
} from "@/lib/domain/validation";
import { findCategory, findZone } from "@/lib/theme";
import type { Theme } from "@/lib/theme/schema";
import { rulesTriage, type TriageInput } from "@/lib/triage/rules";
import type { TriageRunner } from "@/lib/triage";
import type { ReportRepository } from "./repository";

export class ReportError extends Error {
  constructor(
    message: string,
    readonly status: number = 400,
    readonly fieldErrors?: FieldErrors,
  ) {
    super(message);
    this.name = "ReportError";
  }
}

const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeRef(random: () => number = Math.random): string {
  let suffix = "";
  for (let index = 0; index < 5; index += 1) {
    suffix += REF_ALPHABET[Math.floor(random() * REF_ALPHABET.length)];
  }
  return `CP-${suffix}`;
}

export function normalizeRef(value: string): string | null {
  const clean = value.trim().toUpperCase().replace(/^#/, "");
  if (!clean) return null;
  const prefixed = /^[A-Z0-9]{3,6}$/.test(clean) ? `CP-${clean}` : clean;
  return /^CP-[A-Z0-9]{3,6}$/.test(prefixed) ? prefixed : null;
}

function createMutex() {
  let tail: Promise<unknown> = Promise.resolve();
  return function withLock<T>(operation: () => Promise<T>): Promise<T> {
    const run = tail.then(operation, operation);
    tail = run.catch(() => undefined);
    return run;
  };
}

export type ReportServiceDeps = {
  repository: ReportRepository;
  theme: Theme;
  triage: TriageRunner;
  now?: () => Date;
  newId?: () => string;
  newRef?: () => string;
};

export function createReportService(deps: ReportServiceDeps) {
  const { repository, theme, triage } = deps;
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const newRef = deps.newRef ?? (() => makeRef());
  const withLock = createMutex();

  function uniqueRef(existing: readonly Report[]): string {
    const used = new Set(existing.map((report) => report.ref));
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = newRef();
      if (!used.has(candidate)) return candidate;
    }
    return newRef();
  }

  async function list(): Promise<Report[]> {
    return sortForBoard(await repository.list());
  }

  async function submit(rawInput: unknown): Promise<SubmitResult> {
    const parsed = reportInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new ReportError(
        "Please fix the highlighted fields.",
        422,
        fieldErrorsFromZod(parsed.error),
      );
    }

    const input = parsed.data;
    if (!findCategory(input.categoryId)) {
      throw new ReportError("That category is not available in this workspace.", 422, {
        categoryId: "Choose one of the workspace categories.",
      });
    }
    if (!findZone(input.zoneId)) {
      throw new ReportError("That zone is not available in this workspace.", 422, {
        zoneId: "Choose one of the workspace zones.",
      });
    }

    const triageInput: TriageInput = {
      text: input.text,
      categoryId: input.categoryId,
      zoneId: input.zoneId,
      landmark: input.landmark,
    };

    const existing = await repository.list();
    const savedAt = now();
    const baseline = rulesTriage(theme, triageInput);
    const id = newId();
    const ref = uniqueRef(existing);

    const draft: Report = {
      id,
      ref,
      createdAt: savedAt.toISOString(),
      updatedAt: savedAt.toISOString(),
      rawText: input.text,
      title: baseline.title,
      categoryId: input.categoryId,
      zoneId: input.zoneId,
      landmark: input.landmark,
      channel: input.channel,
      language: input.language,
      photoDataUrl: input.photoDataUrl,
      afterPhotoDataUrl: null,
      urgency: baseline.urgency,
      urgencyRationale: baseline.rationale,
      triageSource: "rules",
      triagePending: true,
      status: "open",
      reportCount: 1,
      reporterId: input.reporterId,
      assignee: null,
      resolutionNote: null,
      followUpOn: null,
      firstResponseAt: null,
      resolvedAt: null,
      duplicateOf: null,
      verifications: [],
      communityVerifiedAt: null,
      lastStillAt: null,
      timeline: [
        {
          at: savedAt.toISOString(),
          type: "submitted",
          note: "Saved before AI triage so the report is never lost",
        },
      ],
    };

    // Durable first, intelligent second: the ticket exists before the model runs.
    await repository.create(draft);

    let outcome: TriageResult;
    try {
      outcome = await triage(triageInput, existing);
    } catch (error) {
      console.warn(
        `[civicpulse] Triage runner threw (${error instanceof Error ? error.message : error}); keeping rule-based triage.`,
      );
      outcome = baseline;
    }

    return withLock(async () => {
      const all = await repository.list();
      const fresh = all.find((report) => report.id === id);
      if (!fresh) throw new ReportError("The report could not be reloaded after saving.", 500);

      const finalAt = now().toISOString();
      const target = outcome.duplicateOf
        ? all.find(
            (report) =>
              report.id === outcome.duplicateOf &&
              (report.status === "open" || report.status === "in_progress"),
          )
        : undefined;

      if (target) {
        const updatedTarget: Report = {
          ...target,
          reportCount: target.reportCount + 1,
          updatedAt: finalAt,
          timeline: [
            ...target.timeline,
            {
              at: finalAt,
              type: "duplicate_reported",
              note: `${ref} matched this open ticket`,
            },
          ],
        };
        const merged: Report = {
          ...fresh,
          status: "merged",
          duplicateOf: target.id,
          triagePending: false,
          title: target.title,
          urgency: target.urgency,
          urgencyRationale: target.urgencyRationale,
          updatedAt: finalAt,
          timeline: [
            ...fresh.timeline,
            {
              at: finalAt,
              type: "triaged",
              note: `Merged into ${target.ref} after duplicate check`,
            },
          ],
        };
        await repository.replace(updatedTarget);
        await repository.replace(merged);
        return {
          report: updatedTarget,
          merged: true,
          outcome: {
            ...outcome,
            title: target.title,
            urgency: target.urgency,
            rationale: target.urgencyRationale,
            duplicateOf: target.id,
          },
        };
      }

      const finalized: Report = {
        ...fresh,
        title: outcome.title,
        urgency: outcome.urgency,
        urgencyRationale: outcome.rationale,
        triageSource: outcome.source,
        triagePending: false,
        updatedAt: finalAt,
        timeline: [
          ...fresh.timeline,
          {
            at: finalAt,
            type: "triaged",
            note: `${outcome.source === "ai" ? "AI" : "Rule-based"} triage: ${outcome.urgency}`,
          },
        ],
      };
      await repository.replace(finalized);
      return {
        report: finalized,
        merged: false,
        outcome: { ...outcome, duplicateOf: null },
      };
    });
  }

  async function act(id: string, rawAction: unknown): Promise<Report> {
    const parsed = reportActionSchema.safeParse(rawAction);
    if (!parsed.success) {
      throw new ReportError(
        "Check the action details.",
        422,
        fieldErrorsFromZod(parsed.error),
      );
    }
    const action = parsed.data;

    return withLock(async () => {
      const report = await repository.getById(id);
      if (!report) throw new ReportError("That report was not found.", 404);
      if (report.status === "merged") {
        throw new ReportError("This report was merged into another ticket.", 409);
      }

      const at = now().toISOString();
      let next: Report;

      if (action.type === "claim") {
        if (report.status !== "open") {
          throw new ReportError("Only open tickets can be claimed.", 409);
        }
        next = {
          ...report,
          status: "in_progress",
          assignee: action.actor,
          firstResponseAt: report.firstResponseAt ?? at,
          updatedAt: at,
          timeline: [
            ...report.timeline,
            { at, type: "claimed", actor: action.actor, note: "Claimed and moved to in progress" },
          ],
        };
      } else if (action.type === "resolve") {
        if (report.status === "resolved") {
          throw new ReportError("This ticket is already resolved.", 409);
        }
        const actor = action.actor ?? report.assignee ?? undefined;
        next = {
          ...report,
          status: "resolved",
          assignee: report.assignee ?? actor ?? null,
          resolutionNote: action.note,
          afterPhotoDataUrl: action.afterPhotoDataUrl ?? null,
          followUpOn: null,
          firstResponseAt: report.firstResponseAt ?? at,
          resolvedAt: at,
          updatedAt: at,
          timeline: [
            ...report.timeline,
            { at, type: "resolved", actor, note: action.note },
          ],
        };
      } else if (action.type === "reopen") {
        if (report.status !== "resolved") {
          throw new ReportError("Only resolved tickets can be reopened.", 409);
        }
        next = {
          ...report,
          status: "open",
          resolvedAt: null,
          resolutionNote: null,
          afterPhotoDataUrl: null,
          updatedAt: at,
          timeline: [
            ...report.timeline,
            { at, type: "reopened", actor: action.actor ?? undefined },
          ],
        };
      } else if (action.type === "update") {
        const actor = action.actor ?? undefined;
        next = {
          ...report,
          firstResponseAt: report.firstResponseAt ?? at,
          updatedAt: at,
          timeline: [
            ...report.timeline,
            { at, type: "update", actor, note: action.note },
          ],
        };
      } else if (action.type === "set_urgency") {
        if (report.status === "resolved") {
          throw new ReportError("Reopen this ticket before changing its priority.", 409);
        }
        if (report.urgency === action.urgency) {
          throw new ReportError(
            `This ticket is already ${theme.urgency[action.urgency].label.toLowerCase()} priority.`,
            409,
          );
        }
        const actor = action.actor ?? undefined;
        next = {
          ...report,
          urgency: action.urgency,
          urgencyRationale: `Manual priority: ${action.reason}`,
          firstResponseAt: report.firstResponseAt ?? at,
          updatedAt: at,
          timeline: [
            ...report.timeline,
            {
              at,
              type: "urgency_changed",
              actor,
              note: `Priority ${theme.urgency[report.urgency].label} → ${theme.urgency[action.urgency].label}: ${action.reason}`,
            },
          ],
        };
      } else if (action.type === "assign") {
        if (report.status === "resolved") {
          throw new ReportError("Reopen this ticket before assigning it.", 409);
        }
        if (!theme.team.some((member) => member.name === action.assignee)) {
          throw new ReportError("Pick someone from the workspace roster.", 422, {
            assignee: "Choose a team member.",
          });
        }
        if (report.assignee === action.assignee) {
          throw new ReportError(
            `This ticket is already assigned to ${action.assignee}.`,
            409,
          );
        }
        const previous = report.assignee;
        const actor = action.actor ?? undefined;
        next = {
          ...report,
          status: report.status === "open" ? "in_progress" : report.status,
          assignee: action.assignee,
          firstResponseAt: report.firstResponseAt ?? at,
          updatedAt: at,
          timeline: [
            ...report.timeline,
            {
              at,
              type: "assigned",
              actor,
              note: previous
                ? `Reassigned from ${previous} to ${action.assignee}`
                : `Assigned to ${action.assignee}`,
            },
          ],
        };
      } else {
        if (report.status === "resolved") {
          throw new ReportError("Reopen this ticket before scheduling a follow-up.", 409);
        }
        if (action.followUpOn) {
          if (!parseDateKey(action.followUpOn)) {
            throw new ReportError("Check the follow-up date.", 422, {
              followUpOn: "Choose a valid date.",
            });
          }
          if (action.followUpOn < dateKey(now())) {
            throw new ReportError("Pick today or a later date for the follow-up.", 422, {
              followUpOn: "Pick today or a later date.",
            });
          }
        }
        if ((report.followUpOn ?? null) === action.followUpOn) {
          throw new ReportError(
            action.followUpOn
              ? `Follow-up is already set for ${action.followUpOn}.`
              : "This ticket has no follow-up to clear.",
            409,
          );
        }
        const actor = action.actor ?? undefined;
        next = {
          ...report,
          followUpOn: action.followUpOn,
          updatedAt: at,
          timeline: [
            ...report.timeline,
            {
              at,
              type: action.followUpOn ? "follow_up_set" : "follow_up_cleared",
              actor,
              note: action.followUpOn
                ? `Follow-up scheduled for ${action.followUpOn}`
                : "Follow-up cleared",
            },
          ],
        };
      }

      await repository.replace(next);
      return next;
    });
  }

  async function verify(id: string, rawInput: unknown): Promise<VerifyResult> {
    const parsed = verifySchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new ReportError(
        "Check the verification details.",
        422,
        fieldErrorsFromZod(parsed.error),
      );
    }
    const { verdict, token } = parsed.data;

    return withLock(async () => {
      const report = await repository.getById(id);
      if (!report) throw new ReportError("That report was not found.", 404);
      if (report.status === "merged") {
        throw new ReportError("This report was merged into another ticket.", 409);
      }
      if (report.status === "resolved") {
        throw new ReportError("This ticket is already resolved.", 409);
      }

      const existing = report.verifications ?? [];
      const previous = existing.find((item) => item.token === token);
      if (previous?.verdict === verdict) {
        return {
          report,
          ...countVerifications({ verifications: existing }),
          changed: false,
          flagged: false,
        };
      }

      const at = now().toISOString();
      const verifications = previous
        ? existing.map((item) => (item.token === token ? { ...item, verdict, at } : item))
        : [...existing, { token, verdict, at }];
      const counts = countVerifications({ verifications });
      const flagged = verdict === "fixed" && counts.fixedCount >= 3 && !report.communityVerifiedAt;

      const next: Report = {
        ...report,
        verifications,
        updatedAt: at,
        lastStillAt: verdict === "still" ? at : report.lastStillAt ?? null,
        communityVerifiedAt:
          report.communityVerifiedAt ??
          (counts.fixedCount >= 3 ? at : null),
        timeline: [
          ...report.timeline,
          {
            at,
            type: verdict === "fixed" ? "verified_fixed" : "verified_still",
            note:
              verdict === "fixed"
                ? `${counts.fixedCount} neighbors confirmed the fix`
                : `${counts.stillCount} neighbors say it is still happening`,
          },
        ],
      };

      await repository.replace(next);
      return { report: next, ...counts, changed: true, flagged };
    });
  }

  async function track(rawRef: string): Promise<TrackResult | null> {
    const ref = normalizeRef(rawRef);
    if (!ref) return null;

    const all = await repository.list();
    const found = all.find((report) => report.ref.toUpperCase() === ref);
    if (!found) return null;

    const report =
      found.status === "merged" && found.duplicateOf
        ? all.find((item) => item.id === found.duplicateOf) ?? found
        : found;

    const mergedCopies = all
      .filter((item) => item.duplicateOf === report.id)
      .sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );
    const mergedFromRefs = mergedCopies.map((item) => item.ref).sort();

    const mergedSummary = mergedCopies.length
      ? {
          count: mergedCopies.length,
          channels: Array.from(new Set(mergedCopies.map((item) => item.channel))).sort(),
          languages: Array.from(new Set(mergedCopies.map((item) => item.language))).sort(),
          firstAt: mergedCopies[0].createdAt,
          lastAt: mergedCopies[mergedCopies.length - 1].createdAt,
        }
      : null;

    return { report, requestedRef: found.ref, mergedFromRefs, mergedSummary };
  }

  async function impact(): Promise<ImpactData> {
    const visible = (await repository.list()).filter((report) => report.status !== "merged");
    const resolved = visible.filter((report) => report.status === "resolved");

    const firstResponses = visible
      .filter((report) => report.firstResponseAt)
      .map((report) => minutesBetween(report.createdAt, report.firstResponseAt as string));
    const resolutionTimes = resolved
      .filter((report) => report.resolvedAt)
      .map((report) => minutesBetween(report.createdAt, report.resolvedAt as string));

    const average = (values: number[]): number | null =>
      values.length
        ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
        : null;

    const stats: ImpactStats = {
      totalReports: visible.length,
      neighborsReporting: visible.reduce((sum, report) => sum + report.reportCount, 0),
      open: visible.filter((report) => report.status === "open").length,
      inProgress: visible.filter((report) => report.status === "in_progress").length,
      resolved: resolved.length,
      criticalOpen: visible.filter(
        (report) => report.status !== "resolved" && report.urgency === "critical",
      ).length,
      avgFirstResponseMinutes: average(firstResponses),
      avgResolutionMinutes: average(resolutionTimes),
      resolutionRate: visible.length
        ? Math.round((resolved.length / visible.length) * 100)
        : 0,
      byCategory: theme.categories.map((category) => {
        const inCategory = visible.filter((report) => report.categoryId === category.id);
        return {
          categoryId: category.id,
          label: category.label,
          total: inCategory.length,
          resolved: inCategory.filter((report) => report.status === "resolved").length,
        };
      }),
    };

    const recent = resolved
      .slice()
      .sort(
        (a, b) =>
          new Date(b.resolvedAt ?? b.updatedAt).getTime() -
          new Date(a.resolvedAt ?? a.updatedAt).getTime(),
      )
      .map(toReportView);

    return { stats, resolved: recent };
  }

  return {
    list,
    get: (id: string) => repository.getById(id),
    submit,
    act,
    verify,
    impact,
    track,
  };
}

export type ReportService = ReturnType<typeof createReportService>;
export type { ReportAction };
