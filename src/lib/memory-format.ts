import { Memory } from "@/lib/mock-data";

const KNOWN_TYPES: Memory["type"][] = ["fact", "event", "preference", "contact", "note"];

export function categoryToType(category?: string | null): Memory["type"] {
  return KNOWN_TYPES.includes(category as Memory["type"]) ? (category as Memory["type"]) : "note";
}

export function truncateTitle(text: string, max = 42): string {
  const firstLine = text.split("\n")[0];
  return firstLine.length > max ? firstLine.slice(0, max - 2) + "…" : firstLine;
}
