export function applyLibraryDelta(items, {updated,inserted,removedIds}) {
  if (!updated.length && !inserted.length && !removedIds.length) return items;
  const replaced = new Map(updated.map(item => [item.id,item]));
  const removed = new Set([...removedIds,...inserted.map(item => item.id)]);
  return [...inserted,...items.filter(item => !removed.has(item.id)).map(item => replaced.get(item.id) ?? item)];
}
