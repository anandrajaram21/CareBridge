// expo-secure-store has no web implementation; the web build keeps these in localStorage.
function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function item(key: string) {
  return {
    get: async () => storage()?.getItem(key) ?? null,
    set: async (value: string) => storage()?.setItem(key, value),
    clear: async () => storage()?.removeItem(key),
  };
}

export const tokenStorage = item('carebridge.session');
export const onboardingStorage = item('carebridge.onboarded');
