'use strict';

/**
 * In-memory data store for the prototype. A production build would swap
 * this for the database layer described in the architecture documents;
 * the routes only talk to these functions, so that swap stays contained.
 */

const { findCollabWindows, mondayOf } = require('./scheduler');

const seedCreators = [
  {
    id: 'maya',
    name: 'Maya',
    platform: 'Twitch',
    timeZone: 'America/New_York',
    availability: [
      { day: 'Mon', start: '19:00', end: '23:00' },
      { day: 'Wed', start: '19:00', end: '23:00' },
      { day: 'Sat', start: '12:00', end: '18:00' },
    ],
  },
  {
    id: 'marcus',
    name: 'Marcus',
    platform: 'YouTube',
    timeZone: 'America/Chicago',
    availability: [
      { day: 'Mon', start: '20:00', end: '23:30' },
      { day: 'Thu', start: '18:00', end: '22:00' },
      { day: 'Sat', start: '10:00', end: '14:00' },
    ],
  },
  {
    id: 'derek',
    name: 'Derek',
    platform: 'Twitch',
    timeZone: 'America/Los_Angeles',
    availability: [
      { day: 'Mon', start: '16:00', end: '21:00' },
      { day: 'Wed', start: '22:00', end: '02:00' },
      { day: 'Sat', start: '09:00', end: '13:00' },
    ],
  },
  {
    id: 'rebecca',
    name: 'Rebecca',
    platform: 'TikTok',
    timeZone: 'Europe/London',
    availability: [
      { day: 'Tue', start: '07:00', end: '10:00' },
      { day: 'Sat', start: '17:00', end: '22:00' },
      { day: 'Sun', start: '15:00', end: '20:00' },
    ],
  },
];

function createStore(creators = seedCreators) {
  const creatorMap = new Map(creators.map((c) => [c.id, structuredClone(c)]));
  const collabs = [];
  let nextId = 1;

  function getCreator(id) {
    const creator = creatorMap.get(id);
    if (!creator) {
      const err = new Error(`Creator "${id}" not found`);
      err.status = 404;
      throw err;
    }
    return creator;
  }

  function bookingsFor(ids) {
    return collabs
      .filter((c) => c.creatorIds.some((id) => ids.includes(id)))
      .map((c) => ({ start: Date.parse(c.startUtc), end: Date.parse(c.endUtc) }));
  }

  return {
    listCreators() {
      return [...creatorMap.values()];
    },

    getCreator,

    setAvailability(id, availability) {
      const creator = getCreator(id);
      const previous = creator.availability;
      creator.availability = availability;
      try {
        // Validate by converting one week; throws on bad input.
        findCollabWindows([creator, creator], { weekStart: '2026-11-30', minMinutes: 1 });
      } catch (err) {
        creator.availability = previous;
        err.status = 400;
        throw err;
      }
      return creator;
    },

    findWindows(ids, options) {
      const creators = ids.map(getCreator);
      return findCollabWindows(creators, { ...options, booked: bookingsFor(ids) });
    },

    listCollabs() {
      return [...collabs];
    },

    /** Books a collab only if the whole time range is free for every creator. */
    bookCollab({ creatorIds, title, startUtc, endUtc, weekStart }) {
      const start = Date.parse(startUtc);
      const end = Date.parse(endUtc);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
        const err = new Error('startUtc and endUtc must be valid times, with end after start');
        err.status = 400;
        throw err;
      }
      if (!Array.isArray(creatorIds)) {
        const err = new Error('creatorIds must be a list of creator ids');
        err.status = 400;
        throw err;
      }
      const minutes = Math.round((end - start) / 60000);
      const week = weekStart || mondayOf(new Date(start));
      const windows = this.findWindows(creatorIds, { weekStart: week, minMinutes: minutes });
      const fits = windows.some((w) => Date.parse(w.startUtc) <= start && Date.parse(w.endUtc) >= end);
      if (!fits) {
        const err = new Error('That time is no longer free for everyone in the collab');
        err.status = 409;
        throw err;
      }
      const collab = {
        id: nextId++,
        title: title || 'Untitled collab',
        creatorIds,
        startUtc: new Date(start).toISOString(),
        endUtc: new Date(end).toISOString(),
        createdAt: new Date().toISOString(),
      };
      collabs.push(collab);
      return collab;
    },
  };
}

module.exports = { createStore, seedCreators };
