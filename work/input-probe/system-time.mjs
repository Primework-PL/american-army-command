// SYSTEMTIME: eight little-endian WORDs, local timezone supplied by host Date.
// https://learn.microsoft.com/en-us/windows/win32/api/minwinbase/ns-minwinbase-systemtime
export function writeLocalSystemTime(view, pointer, unixMs) {
  if (!Number.isInteger(pointer) || pointer <= 0 || pointer + 16 > view.byteLength)
    throw new RangeError('SYSTEMTIME destination outside memory');
  if (!Number.isFinite(unixMs)) throw new RangeError('Invalid system clock');
  const date = new Date(unixMs);
  const fields = [date.getFullYear(), date.getMonth() + 1, date.getDay(),
    date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()];
  if (fields.some(x => !Number.isInteger(x)) || fields[0] < 1601 || fields[0] > 30827)
    throw new RangeError('System clock outside Windows range');
  fields.forEach((x, i) => view.setUint16(pointer + 2 * i, x, true));
  return fields;
}
