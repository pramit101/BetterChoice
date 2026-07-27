// Tiny pub/sub so settings can tell the home screen to re-fetch the health plan.
type Listener = () => void;
const listeners = new Set<Listener>();

export const planEvents = {
  onPlanUpdated(fn: Listener): () => void {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  },
  emitPlanUpdated() {
    listeners.forEach((fn) => fn());
  },
};
