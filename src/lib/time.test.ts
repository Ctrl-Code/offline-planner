import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from './time';

describe('parseQuickAdd', () => {
  it.each([
    ['Standup 14:00', 'Standup', '14:00'],
    ['Call mom 2pm', 'Call mom', '14:00'],
    ['Lunch at 2:30pm with Sam', 'Lunch with Sam', '14:30'],
    ['gym 7 am', 'gym', '07:00'],
    ['midnight snack 12am', 'midnight snack', '00:00'],
    ['noon walk 12pm', 'noon walk', '12:00'],
    ['run 6:15 a.m.', 'run', '06:15'],
    ['09:05 review', 'review', '09:05'],
  ])('%s', (input, title, time) => {
    expect(parseQuickAdd(input)).toEqual({ title, time });
  });

  it.each(['buy 2 eggs', 'read 10 pages', 'room 25:00 booking', '13pm thing', 'cat 2 apples', 'flight 2p'])(
    'no time in %s',
    (input) => {
      expect(parseQuickAdd(input).time).toBeNull();
    },
  );

  it('keeps a lone time as the title', () => {
    expect(parseQuickAdd('2pm')).toEqual({ title: '2pm', time: null });
  });
});
