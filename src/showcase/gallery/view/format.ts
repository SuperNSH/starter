export function slug(title: string): string {
  return title.trim().toLowerCase().split(/\s+/).join("-");
}

export function shortHex(value: string): string {
  return value.length === 9 && value.endsWith("ff") ? value.slice(0, 7) : value;
}

export function matches(query: string, title: string, words: string): boolean {
  const haystack = `${title} ${words}`.toLowerCase();
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== "")
    .every((word) => haystack.includes(word));
}
