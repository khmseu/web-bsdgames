# Trek web port

A work-in-progress TypeScript port of Debian bsdgames Trek 2.17-35, with a Vue interface.
Node.js 24 and npm are required for development.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Run `npm test` for engine tests and `npm run build`
for a production build. Game state currently lives in the browser and resets on reload.

Implemented: mission setup, sector display, scans and galaxy chart, status reports,
shield control, starbase docking, initial warp and impulse navigation, and
automatic phasers. Use
the controls or enter `srscan [yes|no]`, `lrscan`, `status`, `computer chart`,
`shield up|down`, `dock`, `undock`, `warp factor`, `move course distance`,
`impulse course distance`, `phasers automatic units`, or `?` in the command field. Commands accept the original
abbreviations. Courses are degrees (0 north, 90 east); distances are in quadrants.

This is not yet a complete port: enemy attacks, manual phasers, torpedoes, events,
damage and repairs, scoring, saving, and other original commands are not implemented.
Enemy power is tracked within a quadrant and, as in the original, resets on re-entry.
Destroying all Klingons ends the mission, but no score is calculated yet.
Commands do not trigger enemy attacks or events, and docking does not yet
reschedule repairs or deliver radio messages. Travel above warp 6, crossing
the galactic barrier, entering supernova quadrants, warning confirmations, and
mission-ending resource depletion are explicitly rejected until their related
systems are implemented.

The original C sources and documentation are in `../debian-source/bsdgames-2.17/trek/`.
The code derived from Trek is subject to [LICENSE.trek](./public/LICENSE.trek).
