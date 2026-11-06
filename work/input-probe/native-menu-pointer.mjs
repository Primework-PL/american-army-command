// Browser menus use canvas coordinates; captured gameplay keeps DirectInput deltas.
// Resolve reflected properties instead of assuming offsets in a particular DLL.
export function syncNativeMenuPointer(session, controller, message) {
 if (message.locked !== false || !controller || !Number.isFinite(message.x) || !Number.isFinite(message.y)) return false;
 try {
  if (!/GUIController$/.test(session.objectClass(controller) || '')) return false;
  const old = session.readObject(controller, ['ActivePage', 'MouseX', 'MouseY']);
  if (!old.ActivePage || !Number.isFinite(old.MouseX) || !Number.isFinite(old.MouseY)) return false;
  if (!session.writeProperty(controller, 'MouseX', message.x)?.ok) return false;
  if (!session.writeProperty(controller, 'MouseY', message.y)?.ok) {
   session.writeProperty(controller, 'MouseX', old.MouseX);
   return false;
  }
  return true;
 } catch { return false; }
}
