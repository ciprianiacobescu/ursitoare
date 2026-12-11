export function pythonStringConstant(source: string, name: string): string | null {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const definition = new RegExp(`^${escaped}\\s*=\\s*"""`, "gm");
  const matches = [...source.matchAll(definition)];
  if (matches.length !== 1) return null;
  const match = matches[0];
  if (match === undefined) return null;
  const start = (match.index ?? 0) + match[0].length;
  const end = source.indexOf('"""', start);
  if (end === -1) return null;
  return source.slice(start, end);
}
