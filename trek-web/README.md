# Trek web port

A work-in-progress TypeScript port of Debian bsdgames Trek 2.17-35, with a Vue interface.
Node.js 24 and npm are required for development.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Run `npm test` for engine tests and `npm run build`
for a production build. Game state currently lives in the browser and resets on reload.

Implemented: mission setup, sector display, short-range and long-range scans, and
status reports. Use the buttons or enter `srscan [yes|no]`, `lrscan`, `status`,
or `?` in the command field. Commands accept the original abbreviations.

This is not yet a playable or complete port: movement, combat, enemy attacks,
events, docking, damage, scoring, saving, and other original commands are not
implemented. In particular, starting a mission does not perform the original
initial enemy attack.

The original C sources and documentation are in `../debian-source/bsdgames-2.17/trek/`.
The code derived from Trek is subject to [LICENSE.trek](./public/LICENSE.trek).
