// Quick-add time parsing: "14:00", "2pm", "2:30 pm", "at 9am". Bare numbers are never times.

const TIME_RE = /(^|\s)(?:(?:at|@)\s*)?(\d{1,2})(?::(\d{2}))?\s*([ap])?(\.?m\.?)?(?=$|[\s,;!?])/gi;

export function isValidTime(t: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

export function parseQuickAdd(input: string): { title: string; time: string | null } {
  const raw = input.trim();
  for (const m of raw.matchAll(TIME_RE)) {
    const [whole, lead, hStr, mStr, ap, mSuffix] = m;
    if (ap && !mSuffix) continue; // "2p" is not a time
    if (!mStr && !ap) continue; // bare number
    let h = Number(hStr);
    const min = mStr ? Number(mStr) : 0;
    if (min > 59) continue;
    if (ap) {
      if (h < 1 || h > 12) continue;
      h = (h % 12) + (ap.toLowerCase() === 'p' ? 12 : 0);
    } else if (h > 23) continue;
    const title = (raw.slice(0, m.index) + lead + raw.slice(m.index + whole.length)).replace(/\s+/g, ' ').trim();
    if (!title) break; // a lone time is kept as the title
    return { title, time: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` };
  }
  return { title: raw, time: null };
}
