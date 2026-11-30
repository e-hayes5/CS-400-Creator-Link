'use strict';

const { findCollabWindows, availabilityToUtc, subtract } = require('../src/scheduler');
const { seedCreators } = require('../src/store');

const byId = (id) => seedCreators.find((c) => c.id === id);
const WEEK = '2026-12-07'; // a Monday with no daylight-saving change

describe('findCollabWindows', () => {
  test('finds shared times for creators in different time zones', () => {
    // Maya is in New York, Derek in Los Angeles (3 hours behind).
    const windows = findCollabWindows([byId('maya'), byId('derek')], { weekStart: WEEK, minMinutes: 60 });

    expect(windows.map((w) => [w.startUtc, w.endUtc])).toEqual([
      // Monday 7-11 PM for Maya = Monday 4-8 PM for Derek
      ['2026-12-08T00:00:00.000Z', '2026-12-08T04:00:00.000Z'],
      // Saturday noon-4 PM for Maya = Saturday 9 AM-1 PM for Derek
      ['2026-12-12T17:00:00.000Z', '2026-12-12T21:00:00.000Z'],
    ]);
    expect(windows[0].localTimes[0].start).toBe('Mon, Dec 7, 7:00 PM');
    expect(windows[0].localTimes[1].start).toBe('Mon, Dec 7, 4:00 PM');
  });

  test('drops windows shorter than the minimum collab length', () => {
    // Maya and Marcus share 2 hours Monday and 3 hours Saturday.
    const all = findCollabWindows([byId('maya'), byId('marcus')], { weekStart: WEEK, minMinutes: 60 });
    const long = findCollabWindows([byId('maya'), byId('marcus')], { weekStart: WEEK, minMinutes: 150 });

    expect(all.map((w) => w.minutes)).toEqual([120, 180]);
    expect(long.map((w) => w.minutes)).toEqual([180]);
  });

  test('leaves out time that is already booked', () => {
    const booked = [{ start: Date.parse('2026-12-08T00:00:00Z'), end: Date.parse('2026-12-08T01:00:00Z') }];
    const windows = findCollabWindows([byId('maya'), byId('derek')], { weekStart: WEEK, minMinutes: 60, booked });

    expect(windows[0].startUtc).toBe('2026-12-08T01:00:00.000Z');
    expect(windows[0].minutes).toBe(180);
  });

  test('rejects bad input', () => {
    expect(() => findCollabWindows([byId('maya')], { weekStart: WEEK })).toThrow('at least two');
    expect(() => findCollabWindows([byId('maya'), byId('derek')], { weekStart: '2026-12-08' })).toThrow('Monday');
    const lost = { ...byId('maya'), timeZone: 'Mars/Olympus_Mons' };
    expect(() => findCollabWindows([lost, byId('derek')], { weekStart: WEEK })).toThrow('Unknown time zone');
  });
});

describe('availabilityToUtc', () => {
  test('handles slots that run past midnight', () => {
    // Derek: Wednesday 10 PM - 2 AM Los Angeles time (UTC-8 in December).
    const ranges = availabilityToUtc(byId('derek'), WEEK);
    expect(ranges).toContainEqual({
      start: Date.parse('2026-12-10T06:00:00Z'),
      end: Date.parse('2026-12-10T10:00:00Z'),
    });
  });

  test('follows daylight saving time', () => {
    // Week of Oct 26 2026: New York is still on EDT (UTC-4) until Nov 1.
    const october = availabilityToUtc(byId('maya'), '2026-10-26');
    const december = availabilityToUtc(byId('maya'), WEEK);
    expect(new Date(october[0].start).toISOString()).toBe('2026-10-26T23:00:00.000Z');
    expect(new Date(december[0].start).toISOString()).toBe('2026-12-08T00:00:00.000Z');
  });
});

describe('subtract', () => {
  test('splits a free range around a booking', () => {
    expect(subtract([{ start: 0, end: 100 }], [{ start: 40, end: 60 }])).toEqual([
      { start: 0, end: 40 },
      { start: 60, end: 100 },
    ]);
  });
});
