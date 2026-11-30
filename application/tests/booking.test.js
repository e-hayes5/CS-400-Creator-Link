'use strict';

const { createStore } = require('../src/store');

const WEEK = '2026-12-07';

describe('booking a collab', () => {
  test('books a free time and removes it from everyone\'s open windows', () => {
    const store = createStore();
    const collab = store.bookCollab({
      creatorIds: ['maya', 'derek'],
      title: 'Duo ranked night',
      startUtc: '2026-12-08T00:00:00Z',
      endUtc: '2026-12-08T02:00:00Z',
      weekStart: WEEK,
    });

    expect(collab.id).toBe(1);
    expect(store.listCollabs()).toHaveLength(1);

    const windows = store.findWindows(['maya', 'derek'], { weekStart: WEEK, minMinutes: 60 });
    expect(windows[0].startUtc).toBe('2026-12-08T02:00:00.000Z');
  });

  test('refuses to double-book a creator', () => {
    const store = createStore();
    store.bookCollab({
      creatorIds: ['maya', 'derek'],
      startUtc: '2026-12-08T00:00:00Z',
      endUtc: '2026-12-08T02:00:00Z',
      weekStart: WEEK,
    });

    // Right after Maya's booking ends she is free again for Marcus...
    expect(() =>
      store.bookCollab({
        creatorIds: ['maya', 'marcus'],
        startUtc: '2026-12-08T02:00:00Z',
        endUtc: '2026-12-08T03:00:00Z',
        weekStart: WEEK,
      })
    ).not.toThrow();
    // ...but a second collab that overlaps her first booking is refused.
    expect(() =>
      store.bookCollab({
        creatorIds: ['maya', 'derek'],
        startUtc: '2026-12-08T01:00:00Z',
        endUtc: '2026-12-08T02:30:00Z',
        weekStart: WEEK,
      })
    ).toThrow('no longer free');
  });

  test('refuses a time outside anyone\'s availability', () => {
    const store = createStore();
    expect(() =>
      store.bookCollab({
        creatorIds: ['maya', 'rebecca'],
        startUtc: '2026-12-08T15:00:00Z',
        endUtc: '2026-12-08T16:00:00Z',
        weekStart: WEEK,
      })
    ).toThrow('no longer free');
  });
});
