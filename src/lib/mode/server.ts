import { cookies } from "next/headers";
import { MODE_COOKIE, resolveMode, type AppMode } from "./index";

export async function getActiveMode(): Promise<AppMode> {
  const store = await cookies();
  return resolveMode(store.get(MODE_COOKIE)?.value);
}
