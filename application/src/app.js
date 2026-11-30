'use strict';

const path = require('path');
const express = require('express');
const { createStore } = require('./store');
const { mondayOf } = require('./scheduler');

function createApp(store = createStore()) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

  app.get('/api/creators', (req, res) => res.json(store.listCreators()));

  app.put('/api/creators/:id/availability', (req, res) => {
    res.json(store.setAvailability(req.params.id, req.body.availability || []));
  });

  // GET /api/windows?creators=maya,derek&minMinutes=60&weekStart=2026-11-30
  app.get('/api/windows', (req, res) => {
    const ids = String(req.query.creators || '').split(',').filter(Boolean);
    const weekStart = req.query.weekStart || mondayOf(new Date());
    const minMinutes = Number(req.query.minMinutes || 60);
    res.json({ weekStart, minMinutes, windows: store.findWindows(ids, { weekStart, minMinutes }) });
  });

  app.get('/api/collabs', (req, res) => res.json(store.listCollabs()));

  app.post('/api/collabs', (req, res) => {
    res.status(201).json(store.bookCollab(req.body || {}));
  });

  // Errors from the scheduler/store become JSON responses.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    res.status(err.status || 400).json({ error: err.message });
  });

  return app;
}

module.exports = { createApp };
