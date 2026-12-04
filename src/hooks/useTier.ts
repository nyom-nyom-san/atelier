import { useSyncExternalStore } from 'react';

/** Live "free" / "atelier" from <html data-tier>, so anything using it reacts the moment the plan changes */
export function useTier(): 'free' | 'atelier' {
  return useSyncExternalStore(
    (notify) => {
      const observer = new MutationObserver(notify);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tier'] });
      return () => observer.disconnect();
    },
    () => (document.documentElement.getAttribute('data-tier') === 'atelier' ? 'atelier' : 'free'),
    () => 'free'
  );
}
