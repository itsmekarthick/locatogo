export function containsLiteralRegex(value: string): string {
  const pattern = value.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
  return `"${pattern.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}
