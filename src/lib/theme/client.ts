import rawConfig from "@/config/themeConfig.json";
import type { Category, TeamMember, Theme, Zone } from "./schema";

/** Client-safe slice of the theme: no zod, no seed data, no AI prompt text. */
export type PublicTheme = Pick<Theme, "app" | "zones" | "categories" | "team" | "urgency">;

export const theme: PublicTheme = {
  app: rawConfig.app,
  zones: rawConfig.zones,
  categories: rawConfig.categories,
  team: rawConfig.team,
  urgency: rawConfig.urgency,
};

export const categories: Category[] = theme.categories;
export const zones: Zone[] = theme.zones;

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
