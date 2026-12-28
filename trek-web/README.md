# Trek web port

A work-in-progress TypeScript port of Debian bsdgames Trek 2.17-35, with a Vue interface.
Node.js 24 and npm are required for development.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Run `npm test` for engine tests and `npm run build`
for a production build. Game state currently lives in the browser and resets on reload.

Implemented: mission setup, sector display, scans and galaxy chart, computer course
and Klingon trajectory calculations, status reports,
shield control, starbase docking, initial warp and impulse navigation,
automatic and manual phasers, and single torpedoes. Use
the controls or enter `srscan [yes|no]`, `lrscan`, `status`, `computer chart`,
`computer trajectory`, `computer course qx,qy/sx,sy` (or `computer course /sx,sy` for the current quadrant),
`shield up|down`, `dock`, `undock`, `warp factor`, `move course distance`,
`impulse course distance`, `phasers automatic units`,
`phasers manual units course spread [units course spread ...]`, `torpedo course [no]`, or `?`
in the command field. Commands accept the original
abbreviations. Courses are degrees (0 north, 90 east); distances are in quadrants.
Manual phasers accept one to six banks, each with a positive integer energy
allocation, integer course, and spread from 0 to 1.

This is not yet a complete port: enemy attacks, torpedo bursts, events,
damage and repairs, scoring, saving, and other original commands are not implemented.
Enemy power is tracked within a quadrant and, as in the original, resets on re-entry.
Destroying all Klingons ends the mission, but no score is calculated yet.
Commands do not trigger enemy attacks or events, and docking does not yet
reschedule repairs or deliver radio messages. Torpedo misfires and collisions with
stars, inhabited systems, or starbases are rejected without firing until their
effects are implemented. Travel above warp 6, crossing
the galactic barrier, entering supernova quadrants, warning confirmations, and
mission-ending resource depletion are explicitly rejected until their related
systems are implemented.

The original C sources and documentation are in `../debian-source/bsdgames-2.17/trek/`.
The code derived from Trek is subject to [LICENSE.trek](./public/LICENSE.trek).
