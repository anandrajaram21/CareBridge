import * as SecureStore from 'expo-secure-store';

function item(key: string) {
  return {
    get: () => SecureStore.getItemAsync(key),
    set: (value: string) => SecureStore.setItemAsync(key, value),
    clear: () => SecureStore.deleteItemAsync(key),
  };
}

/** The session token, in the iOS Keychain. */
export const tokenStorage = item('carebridge.session');
/** Set once the first-run welcome has been finished. */
export const onboardingStorage = item('carebridge.onboarded');
