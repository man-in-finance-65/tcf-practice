// Keeps one exercise ready ahead of time, so "Next" (and the next visit) doesn't
// wait for Claude to write it.

/**
 * `level()` returns the learner's current level; `generate(level)` resolves to an
 * exercise. The finished exercise is also kept in localStorage: it has been paid
 * for, so a page reload shouldn't throw it away.
 */
export function createPreparer({ storageKey, level, generate }) {
  let slot = restore(storageKey); // { level, promise } or null

  return {
    /**
     * Returns the prepared exercise, joining a request already under way or
     * starting one if there is none for the current level. Safe to call repeatedly.
     */
    prepare() {
      if (slot?.level === level()) return slot.promise;
      const mine = { level: level() };
      slot = mine;
      localStorage.removeItem(storageKey);
      mine.promise = generate(mine.level).then((data) => {
        // Skipped if the level changed meanwhile and a newer request took over.
        if (slot === mine) save(storageKey, { level: mine.level, data });
        return data;
      }, (err) => {
        if (slot === mine) slot = null; // so the next prepare() tries again
        throw err;
      });
      return mine.promise;
    },

    /** Same, without waiting. A failure is retried when the exercise is needed. */
    prepareInBackground() {
      this.prepare().catch((err) => console.warn('Preparing the next exercise failed:', err));
    },

    /** Call once the prepared exercise is on screen, so it isn't served twice. */
    consume() {
      slot = null;
      localStorage.removeItem(storageKey);
    },
  };
}

function restore(storageKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return saved?.data ? { level: saved.level, promise: Promise.resolve(saved.data) } : null;
  } catch {
    return null; // unreadable entry: just generate a new one
  }
}

function save(storageKey, value) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(value));
  } catch (err) {
    console.warn('Could not store the prepared exercise:', err); // still held in memory
  }
}
