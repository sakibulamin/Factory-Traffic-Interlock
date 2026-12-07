// A lightweight per-junction actor serializes all state-changing work in this process.
// For multiple backend replicas, replace this with a database transaction + row lock/advisory lock.
const pendingWork = new Map<string, Promise<unknown>>();
export function runForJunction<T>(junctionId: string, work: () => Promise<T>): Promise<T> {
  const previous = pendingWork.get(junctionId) ?? Promise.resolve();
  const current = previous.catch(() => undefined).then(work);
  pendingWork.set(junctionId, current);
  return current.finally(() => { if (pendingWork.get(junctionId) === current) pendingWork.delete(junctionId); });
}
