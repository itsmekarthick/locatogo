export type VirtualRange = { start: number; end: number };

export function getVirtualRange(
  offsets: readonly number[],
  viewportStart: number,
  viewportHeight: number,
  overscan: number,
): VirtualRange {
  const count = offsets.length - 1;
  if (count <= 0) return { start: 0, end: 0 };

  const from = Math.max(0, viewportStart - overscan);
  const to = Math.max(from, viewportStart + viewportHeight + overscan);

  let low = 0;
  let high = count;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (offsets[middle + 1] <= from) low = middle + 1;
    else high = middle;
  }
  const start = Math.min(low, count - 1);

  low = start;
  high = count;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (offsets[middle] < to) low = middle + 1;
    else high = middle;
  }

  return { start, end: Math.max(start + 1, low) };
}
