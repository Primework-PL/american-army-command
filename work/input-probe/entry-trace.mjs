// Fixed diagnostic history without shifting 31 entries on every guest call.
export function createEntryTrace(capacity = 32) {
  if (capacity & (capacity - 1)) throw new Error('Entry trace capacity must be a power of two');
  const mask = capacity - 1;
  const entries = new Uint32Array(capacity);
  let cursor = 0, size = 0;
  return {
    record(address) {
      entries[cursor] = address;
      cursor = (cursor + 1) & mask;
      if (size < capacity) size++;
    },
    snapshot() {
      const start = (cursor - size + capacity) & mask;
      return Array.from({length:size}, (_, i) => entries[(start + i) & mask]);
    }
  };
}
