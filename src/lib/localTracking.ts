// Local (per-device) tracking used by the student dashboard.
// Recently viewed hostels and contacted landlords are kept in localStorage
// so nothing hits the database and privacy stays on-device.

const VIEWED_KEY = "unistay:recentlyViewed";
const CONTACTED_KEY = "unistay:contactedLandlords";
const MAX = 20;

export type ViewedItem = {
  id: string;
  title: string;
  photo?: string | null;
  campus?: string | null;
  rent?: number | null;
  billing_period?: string | null;
  viewedAt: string;
};

export type ContactedItem = {
  hostelId: string;
  hostelTitle: string;
  landlordId: string;
  contactedAt: string;
};

const read = <T>(key: string): T[] => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? (arr as T[]) : [];
  } catch { return []; }
};

const write = <T>(key: string, list: T[]) => {
  try { localStorage.setItem(key, JSON.stringify(list.slice(0, MAX))); } catch { /* ignore quota */ }
};

export const getRecentlyViewed = () => read<ViewedItem>(VIEWED_KEY);

export const pushRecentlyViewed = (item: Omit<ViewedItem, "viewedAt">) => {
  const list = getRecentlyViewed().filter(i => i.id !== item.id);
  list.unshift({ ...item, viewedAt: new Date().toISOString() });
  write(VIEWED_KEY, list);
};

export const clearRecentlyViewed = () => { try { localStorage.removeItem(VIEWED_KEY); } catch { /* */ } };

export const getContactedLandlords = () => read<ContactedItem>(CONTACTED_KEY);

export const pushContactedLandlord = (item: Omit<ContactedItem, "contactedAt">) => {
  const list = getContactedLandlords().filter(i => i.hostelId !== item.hostelId);
  list.unshift({ ...item, contactedAt: new Date().toISOString() });
  write(CONTACTED_KEY, list);
};

export const hasContactedForHostel = (hostelId: string) =>
  getContactedLandlords().some(c => c.hostelId === hostelId);

export const clearContactedLandlords = () => { try { localStorage.removeItem(CONTACTED_KEY); } catch { /* */ } };

/** Forgets one house everywhere on this device (it was deleted or is no longer listed). */
export const forgetHostel = (hostelId: string) => {
  write(VIEWED_KEY, getRecentlyViewed().filter((i) => i.id !== hostelId));
  write(CONTACTED_KEY, getContactedLandlords().filter((i) => i.hostelId !== hostelId));
};

/**
 * Drops saved houses that no longer exist. `checked` is every id that was looked up and
 * `existing` the ones the database still has; anything checked but missing is removed.
 */
export const pruneMissingHostels = (checked: string[], existing: Set<string>) => {
  for (const id of checked) if (!existing.has(id)) forgetHostel(id);
};
