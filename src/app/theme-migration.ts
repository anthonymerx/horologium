import { storageKey } from '../kit/settings.js';

/** The two-way theme button stored its choice under this key before the kit's Settings. */
const OLD_KEY = 'horologium-theme';

/** Carry a choice made with the old button into the kit's settings once, then forget the old key. */
export function migrateThemeChoice(): void {
  try {
    const old = localStorage.getItem(OLD_KEY);
    const key = storageKey('horologium');
    if ((old === 'light' || old === 'dark') && localStorage.getItem(key) === null) {
      localStorage.setItem(key, JSON.stringify({ theme: old }));
    }
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* storage unavailable: nothing to carry over */
  }
}
