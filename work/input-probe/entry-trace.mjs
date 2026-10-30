// Fixed diagnostic history without shifting 31 entries on every guest call.
export function createEntryTrace() {
  const entries = new Uint32Array(32);
  let cursor = 0, size = 0;
  return {
    record(address) {
      entries[cursor] = address;
      cursor = (cursor + 1) & 31;
      if (size < 32) size++;
    },
    snapshot() {
      const start = (cursor - size + 32) & 31;
      return Array.from({length:size}, (_, i) => entries[(start + i) & 31]);
    }
  };
}
