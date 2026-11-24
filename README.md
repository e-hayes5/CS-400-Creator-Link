# KreaterLink: Collab Scheduler Prototype

KreaterLink helps content creators find each other, vet each other and schedule collabs in one place.

This prototype covers the feature our interviews raised most: **scheduling a collab between creators in different time zones.** Each creator sets their weekly availability in their own local time. KreaterLink:

1. turns each creator's availability into real times for the chosen week, including daylight saving changes and slots that run past midnight
2. finds the windows when **every** selected creator is free, for any number of creators
3. hides windows shorter than the collab length you need
4. shows each window in **every creator's own local time**
5. books the collab, and blocks anyone from being double-booked

The sample creators are our personas: Maya (New York), Marcus (Chicago), Derek (Los Angeles) and Rebecca (London).

**You only need Docker.** Nothing else has to be installed on your machine.

---

## Run the application

From the root of the repository:

```bash
cd application
docker build -t kreaterlink-app .
docker run --rm -p 3000:3000 kreaterlink-app
```

Open **http://localhost:3000** in your browser. Press `Ctrl+C` in the terminal to stop it.

| Page | What it is |
| --- | --- |
| http://localhost:3000 | the **working collab scheduler** (the prototype's feature) |
| http://localhost:3000/mockup.html | a **clickable prototype** of the full KreaterLink mobile app, built from our design screens |

### Clickable app prototype

The prototype starts on the phone's home screen. Tap the KreaterLink icon and follow the app:

**Home screen → Log in → Discover → Search results → Availability → Chat → Checkout → Creator dashboard**, plus the Activity and Feed screens.

- Every clickable button is highlighted by default. Untick **Show clickable areas** to hide the highlights; tapping an empty part of the screen then flashes them briefly.
- On the **Availability** screen, tapping the calendar or the weekly schedule opens the live scheduler. That's where the real feature runs.
- **Back**, **Restart** and the screen list on the left make it easy to jump around during a presentation.

### Try this demo

1. Check **Maya** and **Derek**, leave the length at 60 minutes and click **Find shared times**. You'll see Monday evening and Saturday, with each creator's local time side by side (Maya at 7 PM is Derek at 4 PM).
2. Type a title such as "Duo ranked night" and click **Book**. The booking shows up under *Booked collabs*, and that hour disappears from the open windows.
3. Now check **Maya** and **Marcus**. Maya's booked hour is no longer offered, because she's busy with Derek.
4. Check **Maya** and **Rebecca**. Their only overlap is Saturday afternoon in New York, Saturday evening in London.
5. Set the length to 240 minutes to see shorter windows filtered out.

---

## Run the unit tests

The tests run in their own container, built from `Dockerfile.test`, which includes Jest:

```bash
cd application
docker build -f Dockerfile.test -t kreaterlink-test .
docker run --rm kreaterlink-test
```

You should see **10 passing tests** in two files:

| File | What it checks |
| --- | --- |
| `tests/scheduler.test.js` | shared times across time zones, the minimum-length filter, skipping booked time, rejecting bad input, overnight slots, and daylight saving time |
| `tests/booking.test.js` | booking a collab, refusing to double-book a creator, refusing times outside someone's availability |

### Docker Compose (optional)

These do the same thing in one command each:

```bash
cd application
docker compose up --build app                       # run the app on port 3000
docker compose --profile test run --rm --build test   # run the unit tests
```

---

## API

The web page uses these endpoints. You can also call them directly while the app is running.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | health check |
| GET | `/api/creators` | list creators and their weekly availability |
| PUT | `/api/creators/:id/availability` | replace a creator's availability, e.g. `{"availability":[{"day":"Mon","start":"19:00","end":"23:00"}]}` |
| GET | `/api/windows?creators=maya,derek&minMinutes=60&weekStart=2026-12-07` | shared free windows (`weekStart` must be a Monday) |
| GET | `/api/collabs` | list booked collabs |
| POST | `/api/collabs` | book a collab: `{"creatorIds":["maya","derek"],"title":"...","startUtc":"...","endUtc":"...","weekStart":"2026-12-07"}` |

Example:

```bash
curl "http://localhost:3000/api/windows?creators=maya,derek&weekStart=2026-12-07"
```

---

## Project structure

```
application/
├── Dockerfile            # production container (runtime dependencies only)
├── Dockerfile.test       # unit-test container (adds Jest)
├── docker-compose.yml
├── package.json
├── public/
│   ├── index.html        # working collab scheduler
│   ├── mockup.html       # clickable app prototype
│   └── screens/          # app screen designs (WebP)
├── src/
│   ├── server.js         # starts the server on port 3000
│   ├── app.js            # Express routes
│   ├── store.js          # in-memory creators and bookings (stands in for the database)
│   ├── scheduler.js      # finds shared windows: the core feature
│   └── timezone.js       # local time <-> UTC, with daylight saving
└── tests/
    ├── scheduler.test.js
    └── booking.test.js
```

The scheduler uses only Node's built-in `Intl` API for time zones, so it has no date-library dependency. Data is held in memory and resets when the container restarts; the architecture documents describe the database the full product would use.

---

## Team workflow

**Commit messages are our activity journal.** After each work session, commit with this format:

```
MM/DD/YY – Name – What you did – hours spent
```

For example: `11/25/26 – Liz – Added double-booking check to the scheduler – 2 hours`

**Branches and pull requests**

1. Pull the latest `main`: `git checkout main && git pull`
2. Create your own branch: `git checkout -b yourname/short-feature-name`
3. Commit on your branch using the journal format above, then push: `git push -u origin yourname/short-feature-name`
4. Open a **Pull Request** on GitHub into `main`. A teammate reviews it before it's merged.
5. Track bugs and tasks as GitHub **Issues**, and link them from the pull request (e.g. "Fixes #3").
