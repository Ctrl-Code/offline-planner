import { useSyncExternalStore } from 'react';

type InstallPrompt = Event & { prompt: () => Promise<unknown> };

// Listen at module load: the event can fire before React mounts.
let deferred: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const set = (e: InstallPrompt | null) => {
  deferred = e;
  listeners.forEach((f) => f());
};
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // keep Chrome's mini-infobar away; the header button offers it instead
  set(e as InstallPrompt);
});
addEventListener('appinstalled', () => set(null));

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
// iPadOS reports itself as a Mac; touch points tell them apart.
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** "Install app": Chromium's install prompt, or Add to Home Screen steps on iOS (which has no prompt). Hidden when installed or unsupported. */
export function InstallButton() {
  const prompt = useSyncExternalStore(subscribe, () => deferred);
  if (standalone || (!prompt && !ios)) return null;
  const install = () => {
    if (!prompt) return alert('To install on iPhone or iPad: tap Share, then "Add to Home Screen".');
    set(null); // a prompt event can be used only once
    void prompt.prompt();
  };
  return (
    <button type="button" className="btn" onClick={install}>
      Install app
    </button>
  );
}
