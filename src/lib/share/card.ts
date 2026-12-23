import { minutesBetween } from "@/lib/domain/time";
import type { Report } from "@/lib/domain/types";
import type { Theme } from "@/lib/theme/schema";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

const URGENCY_COLOR: Record<Report["urgency"], string> = {
  critical: "#b3261e",
  high: "#a34d0a",
  medium: "#7f5b07",
  low: "#3f6212",
};

const SERIF = "Georgia, 'Palatino Linotype', 'Book Antiqua', serif";
const SANS = "'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export function xml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function wrapText(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines: string[] = [];
  let index = 0;
  while (index < words.length && lines.length < maxLines) {
    let line = words[index];
    index += 1;
    while (index < words.length && line.length + 1 + words[index].length <= maxChars) {
      line += ` ${words[index]}`;
      index += 1;
    }
    lines.push(line);
  }
  if (index < words.length && lines.length > 0) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = `${last.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
  }
  return lines;
}

function textLines(
  lines: readonly string[],
  x: number,
  y: number,
  lineHeight: number,
  attributes: string,
): string {
  return lines
    .map(
      (line, index) =>
        `<text x="${x}" y="${y + index * lineHeight}" ${attributes}>${xml(line)}</text>`,
    )
    .join("");
}

function shortDate(value: string, locale: string): string {
  return new Date(value).toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function humanDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest ? `${hours}h ${rest}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours ? `${days}d ${remainingHours}h` : `${days}d`;
}

function photoPanel(report: Report): string {
  const source = report.afterPhotoDataUrl ?? report.photoDataUrl;
  const x = 806;
  const y = 128;
  const size = 322;

  if (!source) {
    return [
      `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="28" fill="#e0f0ea" stroke="#0c6b5e" stroke-opacity="0.25"/>`,
      `<circle cx="${x + size / 2}" cy="${y + size / 2 - 14}" r="64" fill="#0c6b5e"/>`,
      `<path d="M${x + size / 2 - 30} ${y + size / 2 - 14} l22 22 l40 -44" fill="none" stroke="#ffffff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`,
      `<text x="${x + size / 2}" y="${y + size / 2 + 92}" text-anchor="middle" font-family="${SANS}" font-size="20" font-weight="700" fill="#0c6b5e">Resolution logged</text>`,
    ].join("");
  }

  const label = report.afterPhotoDataUrl ? "After the fix" : "As reported";
  return [
    `<defs><clipPath id="proof-photo"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="28"/></clipPath></defs>`,
    `<image href="${xml(source)}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice" clip-path="url(#proof-photo)"/>`,
    `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="28" fill="none" stroke="#0c6b5e" stroke-opacity="0.3" stroke-width="2"/>`,
    `<text x="${x}" y="${y + size + 30}" font-family="${SANS}" font-size="18" font-weight="700" fill="#1e6b3d">${xml(label)}</text>`,
  ].join("");
}

export function proofCardSvg(report: Report, theme: Theme, origin: string): string {
  const category =
    theme.categories.find((item) => item.id === report.categoryId)?.label ?? report.categoryId;
  const zone = theme.zones.find((item) => item.id === report.zoneId)?.label ?? report.zoneId;
  const urgency = theme.urgency[report.urgency].label;
  const accent = URGENCY_COLOR[report.urgency];
  const resolvedAt = report.resolvedAt ?? report.updatedAt;
  const duration = report.resolvedAt
    ? humanDuration(minutesBetween(report.createdAt, report.resolvedAt))
    : "—";
  const titleLines = wrapText(report.title, 26, 2);
  const noteLines = wrapText(
    report.resolutionNote ?? "Resolution logged without a note.",
    52,
    3,
  );
  const trackUrl = `${origin.replace(/\/$/, "")}/track?ref=${encodeURIComponent(report.ref)}`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" role="img" aria-labelledby="card-title card-desc">
  <title id="card-title">${xml(`${report.ref} resolution proof: ${report.title}`)}</title>
  <desc id="card-desc">${xml(report.resolutionNote ?? "")}</desc>
  <rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="#f6f2e9"/>
  <rect width="${CARD_WIDTH}" height="14" fill="#0c6b5e"/>
  <g font-family="${SANS}">
    <circle cx="84" cy="82" r="26" fill="#0c6b5e"/>
    <path d="M66 82h9l5-14l8 28l6-18l4 8h8" fill="none" stroke="#ffffff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="124" y="78" font-size="25" font-weight="700" fill="#12201c">${xml(theme.app.name)}</text>
    <text x="124" y="103" font-size="16" fill="#4d5f59">${xml(theme.app.subtitle)}</text>
    <rect x="770" y="56" width="124" height="38" rx="19" fill="${accent}"/>
    <text x="832" y="81" text-anchor="middle" font-size="17" font-weight="700" fill="#ffffff">${xml(urgency.toUpperCase())}</text>
    <text x="1104" y="82" text-anchor="end" font-size="19" font-weight="700" fill="#4d5f59">${xml(report.ref)}</text>
  </g>
  <rect x="72" y="128" width="660" height="360" rx="28" fill="#fffcf5" stroke="#e2dccd"/>
  <rect x="72" y="128" width="660" height="8" rx="4" fill="#0c6b5e"/>
  <g font-family="${SANS}">
    <text x="104" y="182" font-size="16" font-weight="700" fill="#0c6b5e" letter-spacing="2">RESOLUTION PROOF</text>
    <text x="104" y="214" font-size="16" font-weight="600" fill="#4d5f59">${xml(category)} · ${xml(zone)}</text>
  </g>
  <g font-family="${SERIF}" font-size="44" font-weight="700" fill="#12201c">
    ${textLines(titleLines, 104, 272, 50, '')}
  </g>
  <rect x="104" y="368" width="596" height="8" rx="4" fill="#e2dccd"/>
  <g font-family="${SANS}">
    <text x="104" y="404" font-size="15" font-weight="700" fill="#1e6b3d" letter-spacing="1.5">WHAT CHANGED</text>
  </g>
  <g font-family="${SANS}" font-size="21" fill="#12201c">
    ${textLines(noteLines, 104, 430, 26, '')}
  </g>
  ${photoPanel(report)}
  <g font-family="${SANS}">
    <text x="72" y="552" font-size="17" font-weight="700" fill="#12201c">${xml(`${report.reportCount} ${report.reportCount === 1 ? "neighbor" : "neighbors"} reporting`)}</text>
    <text x="380" y="552" font-size="17" font-weight="700" fill="#12201c">${xml(`${duration} from report to fix`)}</text>
    <text x="790" y="552" font-size="17" font-weight="700" fill="#12201c">${xml(shortDate(resolvedAt, theme.app.locale))}</text>
    <text x="72" y="592" font-size="15" fill="#4d5f59">${xml(`Track this ticket: ${trackUrl}`)}</text>
  </g>
</svg>`;
}
