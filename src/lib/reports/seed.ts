import { addDays } from "@/lib/domain/follow-up";
import type { Report, TimelineEvent, Verification } from "@/lib/domain/types";
import type { Theme } from "@/lib/theme/schema";

const MINUTE = 60_000;

export function buildSeedReports(theme: Theme, now: Date = new Date()): Report[] {
  return theme.seed.map((seed) => {
    const createdAt = new Date(now.getTime() - seed.minutesAgo * MINUTE);
    const triagedAt = new Date(createdAt.getTime() + MINUTE);
    const firstResponseAt = seed.firstResponseMinutes
      ? new Date(createdAt.getTime() + seed.firstResponseMinutes * MINUTE)
      : null;
    const resolvedAt = seed.resolvedMinutes
      ? new Date(createdAt.getTime() + seed.resolvedMinutes * MINUTE)
      : null;
    const followUpOn =
      seed.followUpInDays !== undefined ? addDays(now, seed.followUpInDays) : null;

    const verifications: Verification[] = [
      ...Array.from({ length: seed.stillVerifications }, (_, index) => ({
        token: `seed-${seed.ref}-still-${index + 1}`,
        verdict: "still" as const,
        at: new Date(createdAt.getTime() + (120 + index * 60) * MINUTE).toISOString(),
      })),
      ...Array.from({ length: seed.fixedVerifications }, (_, index) => ({
        token: `seed-${seed.ref}-fixed-${index + 1}`,
        verdict: "fixed" as const,
        at: new Date(
          (resolvedAt ?? createdAt).getTime() + (60 + index * 60) * MINUTE,
        ).toISOString(),
      })),
    ];
    const stillVerifications = verifications.filter((item) => item.verdict === "still");
    const fixedVerifications = verifications.filter((item) => item.verdict === "fixed");
    const lastStillAt =
      stillVerifications.length > 0
        ? stillVerifications[stillVerifications.length - 1].at
        : null;
    const communityVerifiedAt =
      fixedVerifications.length >= 3 ? fixedVerifications[2].at : null;

    const timeline: TimelineEvent[] = [
      { at: createdAt.toISOString(), type: "submitted" },
      { at: triagedAt.toISOString(), type: "triaged", note: "AI triage" },
    ];
    for (const verification of verifications) {
      timeline.push({
        at: verification.at,
        type: verification.verdict === "fixed" ? "verified_fixed" : "verified_still",
        note:
          verification.verdict === "fixed"
            ? "A neighbor confirmed the fix"
            : "A neighbor said it is still happening",
      });
    }
    if (seed.reportCount > 1) {
      timeline.push({
        at: new Date(createdAt.getTime() + 6 * MINUTE).toISOString(),
        type: "duplicate_reported",
        note: `${seed.reportCount - 1} neighbors reported the same issue`,
      });
    }
    if (firstResponseAt && seed.assignee) {
      timeline.push({ at: firstResponseAt.toISOString(), type: "claimed", actor: seed.assignee });
    }
    if (followUpOn) {
      timeline.push({
        at: new Date(triagedAt.getTime() + MINUTE).toISOString(),
        type: "follow_up_set",
        note: `Follow-up scheduled for ${followUpOn}`,
      });
    }
    if (resolvedAt && seed.resolutionNote) {
      timeline.push({
        at: resolvedAt.toISOString(),
        type: "resolved",
        actor: seed.assignee,
        note: seed.resolutionNote,
      });
    }
    timeline.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

    return {
      id: `seed-${seed.ref.toLowerCase()}`,
      ref: seed.ref,
      createdAt: createdAt.toISOString(),
      updatedAt: (resolvedAt ?? firstResponseAt ?? triagedAt).toISOString(),
      rawText: seed.rawText,
      title: seed.title,
      categoryId: seed.categoryId,
      zoneId: seed.zoneId,
      landmark: seed.landmark || null,
      channel: seed.channel,
      language: seed.language,
      photoDataUrl: null,
      afterPhotoDataUrl: null,
      urgency: seed.urgency,
      urgencyRationale: seed.rationale,
      triageSource: "ai",
      triagePending: false,
      status: seed.status,
      reportCount: seed.reportCount,
      reporterId: null,
      assignee: seed.assignee ?? null,
      resolutionNote: seed.resolutionNote ?? null,
      followUpOn: resolvedAt ? null : followUpOn,
      firstResponseAt: firstResponseAt?.toISOString() ?? null,
      resolvedAt: resolvedAt?.toISOString() ?? null,
      duplicateOf: null,
      verifications,
      communityVerifiedAt,
      lastStillAt,
      timeline,
    };
  });
}
