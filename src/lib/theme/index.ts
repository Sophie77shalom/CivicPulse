import rawConfig from "@/config/themeConfig.json";
import { parseTheme, type Category, type Theme, type Zone } from "./schema";

export const theme: Theme = parseTheme(rawConfig);

export function findCategory(id: string): Category | undefined {
  return theme.categories.find((category) => category.id === id);
}

export function findZone(id: string): Zone | undefined {
  return theme.zones.find((zone) => zone.id === id);
}

export function categoryLabel(id: string): string {
  return findCategory(id)?.label ?? id;
}

export function zoneLabel(id: string): string {
  return findZone(id)?.label ?? id;
}

export type { Category, Theme, Zone };
