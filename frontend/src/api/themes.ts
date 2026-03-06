import { apiFetch } from "./client";
import type { ResearchTheme, ThemeDetail } from "../types";

export function getThemes(): Promise<ResearchTheme[]> {
  return apiFetch<ResearchTheme[]>("/themes");
}

export function getThemeDetail(themeId: string): Promise<ThemeDetail> {
  return apiFetch<ThemeDetail>(`/themes/${themeId}`);
}
