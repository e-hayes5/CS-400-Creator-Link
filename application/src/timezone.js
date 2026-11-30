'use strict';

/**
 * Time zone helpers built on the Intl API (no external libraries).
 * They convert between a creator's local wall-clock time and UTC,
 * accounting for daylight saving time.
 */

const formatterCache = new Map();

function getFormatter(timeZone) {
  if (!formatterCache.has(timeZone)) {
    formatterCache.set(
      timeZone,
      new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
  }
  return formatterCache.get(timeZone);
}

/** Throws if the time zone name is not a valid IANA zone. */
function assertTimeZone(timeZone) {
  try {
    getFormatter(timeZone);
  } catch (err) {
    throw new Error(`Unknown time zone: ${timeZone}`);
  }
}

/** Returns the zone's offset from UTC, in milliseconds, at the given instant. */
function offsetAt(timeZone, epochMs) {
  const parts = {};
  for (const p of getFormatter(timeZone).formatToParts(new Date(epochMs))) {
    parts[p.type] = p.value;
  }
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );
  return asUtc - Math.floor(epochMs / 1000) * 1000;
}

/**
 * Converts a local date + time in a zone to a UTC epoch (ms).
 * @param {number} year
 * @param {number} month 1-12
 * @param {number} day
 * @param {number} minutesOfDay minutes after local midnight (may exceed 1440)
 * @param {string} timeZone IANA zone, e.g. "America/New_York"
 */
function zonedToUtc(year, month, day, minutesOfDay, timeZone) {
  const naive = Date.UTC(year, month - 1, day) + minutesOfDay * 60000;
  let guess = naive - offsetAt(timeZone, naive);
  // Second pass corrects guesses that land on the other side of a DST change.
  guess = naive - offsetAt(timeZone, guess);
  return guess;
}

/** Formats a UTC instant as local time for a zone, e.g. "Mon, Dec 7, 8:00 PM". */
function formatLocal(epochMs, timeZone) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(epochMs));
}

module.exports = { assertTimeZone, offsetAt, zonedToUtc, formatLocal };
