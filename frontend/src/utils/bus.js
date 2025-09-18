// frontend/src/utils/bus.js

// Factory: returns a fresh event bus (on/off/emit)
export function createBus() {
  const listeners = new Map();
  return {
    on(evt, fn) {
      if (!listeners.has(evt)) listeners.set(evt, new Set());
      listeners.get(evt).add(fn);
      return () => this.off(evt, fn);
    },
    off(evt, fn) {
      const set = listeners.get(evt);
      if (set) set.delete(fn);
    },
    emit(evt, payload) {
      const set = listeners.get(evt);
      if (set) for (const fn of set) fn(payload);
    },
  };
}

// Singleton bus for app-wide pub/sub
export const bus = createBus();
