export function parseRecentSelections(stored: string | null): string[] {
  const parsed: unknown = stored === null ? [] : JSON.parse(stored);
  if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string")) {
    throw new Error("Invalid recent selections");
  }
  return [...new Set(parsed.filter(Boolean))];
}

export function rememberSelection(recent: string[], value: string): string[] {
  return value ? [value, ...recent.filter((item) => item !== value)] : recent;
}

export function sortByRecentSelection(options: string[], recent: string[]): string[] {
  const ranks = new Map(recent.map((value, index) => [value, index]));
  return [...options].sort((a, b) => {
    const rankA = ranks.get(a) ?? Infinity;
    const rankB = ranks.get(b) ?? Infinity;
    return rankA === rankB ? a.localeCompare(b) : rankA - rankB;
  });
}
