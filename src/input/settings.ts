export interface InputSettings {
  sensitivity: number;
  invertHorizontal: boolean;
  invertVertical: boolean;
  soundOn: boolean;
  motionEnabled: boolean;
}

export const DEFAULT_SETTINGS: InputSettings = {
  sensitivity: 1,
  invertHorizontal: false,
  invertVertical: false,
  soundOn: true,
  motionEnabled: true,
};

const KEY = 'itd.settings.v1';

export function loadSettings(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): InputSettings {
  try {
    const raw = storage?.getItem(KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<InputSettings>) };
  } catch {
    /* ignore corrupt / unavailable storage */
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(s: InputSettings, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void {
  try {
    storage?.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode etc. */
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}
