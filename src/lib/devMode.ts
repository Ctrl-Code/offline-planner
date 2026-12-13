// Hidden dev mode: 9 quick taps on "Today" toggle it. Future dev-only features should hook in here.
import { useRef, useState } from 'react';

/** Shown in Settings in dev mode. Raised by hand, only on request, to check that a change reached the browser. */
export const TEST_VERSION = 1;

const KEY = 'planner-dev';

/** Returns a tap registrar: true when the nth tap within windowMs lands (then the count resets). */
export function tapCounter(n = 9, windowMs = 3000) {
  let taps: number[] = [];
  return (now: number) => {
    taps = [...taps.filter((t) => now - t < windowMs), now];
    if (taps.length < n) return false;
    taps = [];
    return true;
  };
}

export function loadDevMode(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function saveDevMode(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // storage unavailable: flag lasts for this session only
  }
}

export function useDevMode(notify?: (text: string) => void): [boolean, () => void] {
  const [on, setOn] = useState(loadDevMode);
  const tap = useRef(tapCounter());
  const registerTodayTap = () => {
    if (!tap.current(Date.now())) return;
    const next = !on;
    saveDevMode(next);
    setOn(next);
    notify?.(next ? 'Dev mode on' : 'Dev mode off');
  };
  return [on, registerTodayTap];
}
