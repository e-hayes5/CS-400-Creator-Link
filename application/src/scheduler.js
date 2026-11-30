'use strict';

/**
 * KreaterLink collab scheduler.
 *
 * Each creator sets a weekly availability in their own time zone, e.g.
 *   { day: 'Mon', start: '19:00', end: '23:00' }
 * The scheduler converts every creator's availability into real UTC
 * time ranges for a chosen week, intersects them, removes anything
 * already booked, and returns the shared windows long enough for a collab,
 * shown in each creator's local time.
 */

const { assertTimeZone, zonedToUtc, formatLocal } = require('./timezone');

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MINUTE = 60000;

/** "19:30" -> 1170 minutes after midnight. */
function parseTime(text) {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(text).trim());
  if (!match) throw new Error(`Invalid time "${text}" (use HH:MM, 24-hour)`);
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Validates a "YYYY-MM-DD" date that falls on a Monday. */
function parseWeekStart(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text));
  if (!match) throw new Error(`Invalid weekStart "${text}" (use YYYY-MM-DD)`);
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error(`Invalid weekStart "${text}"`);
  }
  if (date.getUTCDay() !== 1) throw new Error('weekStart must be a Monday');
  return { year, month, day };
}

/** Returns the Monday (YYYY-MM-DD) of the week containing `date`. */
function mondayOf(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const shift = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - shift);
  return d.toISOString().slice(0, 10);
}

/** Sorts ranges and merges any that touch or overlap. */
function mergeRanges(ranges) {
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const merged = [];
  for (const r of sorted) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) {
      last.end = Math.max(last.end, r.end);
    } else {
      merged.push({ start: r.start, end: r.end });
    }
  }
  return merged;
}

/**
 * Converts a creator's weekly availability into UTC ranges for one week.
 * A slot whose end is earlier than its start runs past midnight
 * (e.g. 22:00-02:00).
 */
function availabilityToUtc(creator, weekStart) {
  assertTimeZone(creator.timeZone);
  const { year, month, day } = parseWeekStart(weekStart);
  const ranges = (creator.availability || []).map((slot) => {
    const dayIndex = DAYS.indexOf(slot.day);
    if (dayIndex === -1) throw new Error(`Invalid day "${slot.day}" (use ${DAYS.join(', ')})`);
    const startMin = parseTime(slot.start);
    let endMin = parseTime(slot.end);
    if (endMin === startMin) throw new Error('A slot cannot start and end at the same time');
    if (endMin < startMin) endMin += 24 * 60; // overnight slot
    return {
      start: zonedToUtc(year, month, day + dayIndex, startMin, creator.timeZone),
      end: zonedToUtc(year, month, day + dayIndex, endMin, creator.timeZone),
    };
  });
  return mergeRanges(ranges);
}

/** Intersects two sorted, merged range lists. */
function intersect(a, b) {
  const out = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const start = Math.max(a[i].start, b[j].start);
    const end = Math.min(a[i].end, b[j].end);
    if (start < end) out.push({ start, end });
    if (a[i].end < b[j].end) i += 1;
    else j += 1;
  }
  return out;
}

/** Removes booked ranges from a list of free ranges. */
function subtract(free, busy) {
  const blocks = mergeRanges(busy);
  const out = [];
  for (const range of free) {
    let cursor = range.start;
    for (const block of blocks) {
      if (block.end <= cursor || block.start >= range.end) continue;
      if (block.start > cursor) out.push({ start: cursor, end: block.start });
      cursor = Math.max(cursor, block.end);
    }
    if (cursor < range.end) out.push({ start: cursor, end: range.end });
  }
  return out;
}

/**
 * Finds the windows when every creator is free for at least `minMinutes`.
 * @param {Array} creators two or more creators ({ id, name, timeZone, availability })
 * @param {object} options { weekStart: 'YYYY-MM-DD' (a Monday), minMinutes, booked: [{start,end}] }
 */
function findCollabWindows(creators, { weekStart, minMinutes = 60, booked = [] } = {}) {
  if (!Array.isArray(creators) || creators.length < 2) {
    throw new Error('Pick at least two creators');
  }
  if (!Number.isFinite(minMinutes) || minMinutes <= 0) {
    throw new Error('minMinutes must be a positive number');
  }
  let shared = availabilityToUtc(creators[0], weekStart);
  for (const creator of creators.slice(1)) {
    shared = intersect(shared, availabilityToUtc(creator, weekStart));
  }
  shared = subtract(shared, booked);

  return shared
    .filter((r) => r.end - r.start >= minMinutes * MINUTE)
    .map((r) => ({
      startUtc: new Date(r.start).toISOString(),
      endUtc: new Date(r.end).toISOString(),
      minutes: Math.round((r.end - r.start) / MINUTE),
      localTimes: creators.map((c) => ({
        creatorId: c.id,
        name: c.name,
        timeZone: c.timeZone,
        start: formatLocal(r.start, c.timeZone),
        end: formatLocal(r.end, c.timeZone),
      })),
    }));
}

module.exports = {
  DAYS,
  parseTime,
  parseWeekStart,
  mondayOf,
  mergeRanges,
  availabilityToUtc,
  intersect,
  subtract,
  findCollabWindows,
};
