import { createContext, type ReactNode, use, useEffect, useMemo, useState } from 'react';

import { onboardingStorage } from './token-storage';

type OnboardingState = { loading: boolean; done: boolean; finish(): void };

const OnboardingContext = createContext<OnboardingState | null>(null);

/** Remembers whether the first-run welcome (voice download, microphone) has been finished. */
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState(false);

  useEffect(() => {
    onboardingStorage
      .get()
      .then((value) => setDone(value === '1'))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo<OnboardingState>(
    () => ({
      loading,
      done,
      finish: () => {
        setDone(true);
        void onboardingStorage.set('1').catch(() => undefined);
      },
    }),
    [loading, done],
  );
  return <OnboardingContext value={value}>{children}</OnboardingContext>;
}

export function useOnboarding(): OnboardingState {
  const value = use(OnboardingContext);
  if (!value) throw new Error('useOnboarding must be used inside <OnboardingProvider>.');
  return value;
}
