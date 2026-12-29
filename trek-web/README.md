# Trek web port

A work-in-progress TypeScript port of Debian bsdgames Trek 2.17-35, with a Vue interface.
Node.js 24 and npm are required for development.

Optionally enter a whole-number mission seed from 0 to 4294967295. Identical
seeds, settings, and commands produce identical outcomes; the random state is
preserved in browser saves and exported files. The engine exposes the same
feature through `startSeededMission(length, skill, seed, openingAttack)`.
Gameplay fixes can change outcomes when replaying a seed across versions.
Generate seed fills in a random seed for the next mission without changing the
current mission.
New seeded saves also retain the original seed and opening-attack choice.
Version 18 seeded saves continue their random stream but cannot recover the
original seed; version 19 saves do not retain the opening-attack choice.
The ship status panel and `status` command show these settings, and loading a
seeded save restores the available settings in the new-mission form.
The status panel also shows the current mission's length, skill, and initial
Klingon power; changing setup options only affects a future mission.
Use Replay this mission to restart a seeded mission with its original settings;
the button asks before discarding progress and is unavailable if an older save
does not contain all the required settings.
The web generator does not reproduce the original C library's random sequence.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Run `npm test` for engine tests and `npm run build`
for a production build. Use Save mission and Load saved mission to store one
mission in browser-local storage; unsaved progress is lost on reload. Saving and
loading require confirmation before replacing an existing mission.
Cancelled save, load, delete, and import actions report that the existing data was kept.
Delete saved mission removes that browser-local save after confirmation without
affecting the current mission or exported files.
Export mission downloads a JSON backup; Import mission restores a compatible
backup after validation and confirmation. Mission files are limited to 1 MB.
If another file is selected while an import is reading, only the latest selection
is imported. Starting, replaying, or loading a mission cancels a pending import.
The `dump` command also starts a JSON export in the browser; it does not write
the original Trek save format.
Imports reject Klingon power values inconsistent with the mission difficulty.
They also reject energy above the current ship's capacity.
Starting stardates must match the original mission generator's 2000–3900 range
in increments of 100.
Inhabited systems and queued system-loss reports must use recognized names;
inhabited systems cannot appear twice.
Supernova quadrants cannot retain inhabited systems or black holes.
Queued system-loss reports must refer to a destroyed system in a supernova quadrant.
Destroyed-system counts must be consistent with the number still inhabited.
Starbase destruction counts must fit the maximum for the chosen skill level.
Remaining and destroyed stars cannot exceed the galaxy's initial maximum.
Life-support reserves cannot exceed the capacity for the mission's skill.
Promotion notices must match the mission's skill level.
Active missions reject event or repair dates earlier than the current stardate;
events exactly at the boundary remain pending.
An active starbase attack must refer to a surviving starbase.
Raised shields are rejected if their controls are damaged.
Starting a new mission also asks for confirmation before discarding the current one.
Select "Allow an opening Klingon attack" for the original opening retaliation
when the starting quadrant contains Klingons; it is off by default.
The opening briefing lists the Klingon count and starting power and the known
starbase locations before the first scan.

Implemented: mission setup, sector display, short-range, long-range and visual scans, galaxy chart, computer course
and Klingon trajectory calculations, travel-cost and phaser-effectiveness estimates, status and score reports,
shield and cloak control, starbase docking and rescue calls, resting and resource regeneration, initial warp and impulse navigation,
automatic and manual phasers, single torpedoes and bursts, torpedo tube damage and repairs, surrender requests, and defeat from time or energy depletion. Use
the controls or enter `srscan [yes|no]`, `lrscan`, `visual direction [raise]`, `status`, `damages`, `computer chart`,
`computer trajectory`, `computer score`, `computer course qx,qy/sx,sy` (or `computer course /sx,sy` for the current quadrant),
`computer move qx,qy/sx,sy [yes|no] [raise]` (or `computer move /sx,sy [yes|no] [raise]`),
`computer pheff range`, `computer warpcost distance [warp-factor]`, `computer impcost distance`, `computer distresslist`,
`capture [raise]`, `help`, `abandon`, `terminate yes|no`, `destruct yes|no`, `shield up|down`, `cloak up|down`, `dock`, `undock`, `rest duration [yes|no] [stop] [raise]`, `warp factor`, `move|ram course distance [yes|no] [raise]`,
`impulse course distance [yes|no] [raise]`, `phasers automatic units`,
`phasers manual units course spread [units course spread ...]`, `torpedo course [no|burst-angle] [raise]`, or `?`
in the command field. Commands accept the original
abbreviations. Use the up and down arrow keys in the command field to recall
commands from the current mission; navigating back down restores an unfinished
draft. Other controls leave the command field unchanged. History is cleared when
starting or loading a mission. Clear history removes recalled commands after
confirmation without clearing the current input or log.
Export command log downloads the currently displayed transcript as text; it is
not a save file, and loading a mission starts a new transcript with its status
and, for ended missions, the outcome and final score.
Clear command log removes the displayed transcript after confirmation without
changing the mission or command history.
The log follows new output unless you scroll up; use Jump to latest to resume
following it. The log can also be focused and scrolled with the keyboard.
Multiple computer requests can be separated by semicolons, for example
`computer score; chart`; processing stops if the mission ends.
Courses are degrees (0 north, 90 east); distances are in quadrants.
Use **Use current position** to fill the navigation target with the ship's
current coordinates without moving it.
Select a galaxy-chart quadrant to fill the target quadrant without changing
the target sector or moving the ship. Use arrow keys to navigate the chart,
Home and End for the first or last quadrant in a row, and Ctrl+Home or
Ctrl+End for the corners; then Enter or Space to select a quadrant.
The chart also lists reported starbases in other quadrants with **Set target**
buttons. Like the chart, these reports may be out of date.
The list orders them by quadrant distance, with coordinates breaking ties.
Known distress calls also offer **Set target**, which selects their quadrant
without changing the target sector or moving the ship.
Target selection is announced; editing the coordinates clears that feedback.
Select a sector in the short-range scan to target that sector in the current
quadrant. The scan uses the same keyboard controls as the galaxy chart;
selecting a destination does not move the ship.
On narrow screens the maps scroll horizontally; keyboard focus follows the
selected grid cell as you navigate.
After editing valid target coordinates, tabbing back to the chart starts at that
quadrant; the sector map likewise follows targets in the current quadrant.
**Set manual helm** copies the computer's course and distance for the target
into the manual travel controls without moving. It requires the computer (or a
starbase computer while docked) and leaves the controls unchanged if the target
is the current position. Rounded courses or obstacles may prevent exact arrival.
Manual phasers accept one to six banks, each with a positive integer energy
allocation, integer course, and spread from 0 to 1.
When computer trajectories are available, **Aim bank at Klingon** fills that
bank's course without firing or changing its energy and spread.
The aiming buttons show the computed course and distance in quadrants.
In the original phaser calculation, spread 0 ignores course entirely, and a
course does not guarantee which Klingon will be hit.
When the computer and short-range scanners are available, **Aim at Klingon**
fills the torpedo course using the computer trajectory without firing; a shot
can still deviate from that course. Starbase equipment can substitute while docked.
Automatic phaser targeting requires a working computer; manual fire remains available.
Phaser hit reports omit target coordinates when short-range scanners are damaged.
The original computer's phaser-effectiveness estimate is separate from the
implemented phaser damage calculation. Warp-cost estimates include the original
0.05-quadrant safety allowance and use the current warp factor if omitted or nonpositive.
Travel estimates and status reports display very small positive durations as less
than 0.01 stardates; small negative final balances display as greater than -0.01.
Navigation warns when estimated energy or time use reaches 85% of what remains.
Use `yes` (or the navigation checkbox) to confirm both warnings, or `no` to cancel.
The checkbox resets after each travel attempt.
For navigation, append `raise` to request shields on entry into a
Klingon-occupied quadrant. This requires working computer, short-range scanners,
and shield control. Raising costs 40 energy; the arrival attack gets partial
shield protection, and warp travel is charged with shields up.
If a required device is damaged, the action reports why shields could not rise.
The same choice applies if a tractor beam interrupts travel; append `raise` to
rest, visual scan, or capture commands to make this choice if they are interrupted.
The choice also applies to an emergency escape triggered by the action.
Shields raised earlier in the same travel action still provide partial
protection during the emergency arrival attack.
Append `raise` to a torpedo command to request shields during emergency escape
from a supernova caused by that shot. The weapons panel offers the same
one-shot choice for single torpedoes and bursts.
If the beam interrupts a space warp, shields raised there also affect the
subsequent warp energy charge; ordinary travel time and regeneration are still
applied after the interruption.
The rest controls offer a matching checkbox, which clears after each attempt.
The visual scan and surrender controls also offer one-shot checkboxes.
The navigation panel offers the same option and clears it after each travel
attempt, just like the risk confirmation checkbox.
Computer-directed moves use the same warp checks and obstacle handling as manual
travel. A rounded course or an obstacle may prevent arrival at the exact target.
Energy and shields regenerate on timed actions at a rate determined by skill.
Cloaking consumes 1,000 energy per stardate before regeneration and prevents
weapon fire and surrender requests. Docking lowers the cloak. It currently
protects against enemy attacks after time has passed; raising it does not
provide immediate protection. Status shows "engaging" until it is effective.
Regeneration happens before the energy-depletion check; time depletion still ends
the mission first. Resting warns when it would use 70% or more of the remaining
time; add `yes` or use the confirmation checkbox to proceed.
Rest durations and travel distances too small to advance the current stardate
are rejected.
Visual scans report the three adjacent sectors in the selected direction and
take 0.05 stardates; `?` denotes a position outside the quadrant.

This is not yet a complete port: some event and communication details differ
from the original. Browser saves are separate from the original Trek save
format. Victory can award a
promotion when the original score and collateral-damage requirements are met;
the promotion stays visible in the victory notice.
Calling for help selects a nearest starbase (ties use starbase list order), attempts
rematerialization up to three times, and docks on success. Each call costs 100
points and disqualifies promotion; failure to rematerialize ends the mission.
Abandoning the Enterprise in flight requires a working shuttlecraft. The crew
survives only if there is an inhabited system in the quadrant and the transporter
works. If the crew is lost, final status shows zero crew; a replacement ship
receives a new crew. An exchange requires a surviving starbase and at least 20 delivered
captives per skill level; otherwise the captain is captured and the mission ends.
An exchange supplies the Fairie Queene at a randomly selected starbase, with
3,000 energy, 1,250 shields and six torpedoes. It has no cloak or shuttlecraft,
cannot be abandoned, and disqualifies promotion. Scans show it as `Q`, as in Trek;
saved sector maps retain the internal `E` ship marker for compatibility.
The damage report identifies its unavailable equipment even when nothing is
damaged.
Receiving the replacement ship also incurs the original 200-point score penalty.
The button asks for confirmation; entering `abandon` executes it immediately.
Ship status shows shuttle and transporter condition and the exchange threshold.
Use `terminate yes` to end a mission without destroying the ship; `terminate no`
cancels. The End mission button also asks for confirmation. The ended mission
and its score can still be saved or exported; controls for commands unavailable
after a mission ends are disabled until a new mission starts.
Self-destruct requires confirmation rather than the original password and
applies the original blast, casualty, and score rules.
Enemy power is tracked within a quadrant and, as in the original, resets on re-entry.
After each shot, a Klingon's remaining power is rounded down to whole units.
Scores cover the mechanics implemented so far and are shown on victory or defeat.
The mission score panel updates as the game progresses and is unavailable while
the computer is damaged, unless docked at a starbase. Once a mission ends, its
final score remains visible even if the computer is damaged. The Score button and
`computer score` command can also show that final score. The starbase computer
provides computer commands, the galaxy chart, and distress calls while docked.
Status and damage reports remain available after a mission ends.
Docked short and long scans, as well as computer trajectories, can similarly use
starbase scanners.
When docked, the starbase also enables torpedo fire despite damaged ship tubes;
a burst stops after its first shot while the ship's tubes remain damaged.
Commands report when they use starbase equipment in place of a damaged device.
The dashboard also lists available starbase substitutes while docked.
The ship status panel and text reports show the current ship, crew, casualties,
and delivered captives, including after an exchange.
The panel shows energy, shield, and torpedo reserves alongside the current
ship's capacities, and also shows crew and available brig space against their
capacities.
Text status also shows exact shield units alongside the percentage.
Surrender requests choose a local Klingon at random and take 0.05 stardates unless
the last Klingon surrenders. Reports distinguish crew available for capture from
captives taken, who are limited by brig space and score only after delivery.
Visual scans, surrender requests, shield and cloak changes, weapons fire, travel,
undocking, and rest can trigger Klingon attacks. Klingons can move before and
after attacking, including escaping to adjacent quadrants. During a long rest,
attacks occur every half stardate and at the end. Enemies can also fire as the
ship leaves a quadrant, including enemies that arrive while the ship is resting.
The periodic event clock continues while cloaked, although a working cloak
prevents those attacks. Events and repairs scheduled exactly at a periodic
attack boundary are processed before that attack.
Retaliation for raising shields or firing phasers occurs before the low-energy
defeat check, unless a final phaser hit wins the mission.
After visual scans, surrender requests, rests, and travel, time depletion takes
priority; surviving enemies retaliate before exhausted life support or energy
ends the mission. Exhausted life support takes priority over crew casualties
when both are detected after the attack.
If time expires during an action, the mission ends at the first scheduled event
at or after the deadline, before that event takes effect; if no event intervenes,
it ends at the action's scheduled end.
Crew loss during a periodic rest attack is checked when the rest ends.
Supernovas also occur at randomly scheduled stardates during timed actions.
They can destroy starbases and Klingons without affecting the captain's score;
the subspace radio reports distant supernovas when operational.
Long-range tractor beams can interrupt a timed action and pull an undocked ship
into a quadrant containing Klingons. Docking protects the ship from the beam;
travel may be shortened before a scheduled encounter. An undocked rest also
ends near the scheduled beam, even if it selects the ship's current quadrant.
An imminent beam can also shorten an emergency override, potentially preventing
escape from a supernova.
Entering an occupied quadrant by travel or tractor beam announces condition RED.
Klingons can attack and destroy starbases sharing their quadrant; the radio
reports attacks when operational, and the computer distress list shows known
attacks. Hidden attack and remote base-loss reports are delivered when the radio
is repaired or the ship docks. Add `stop` to a rest command or select the
corresponding checkbox to stop when a new starbase or inhabited-system distress
call arrives, or radio repairs reveal an active call. The distress panel shows known calls and
can log them through the computer; it is unavailable while the computer is damaged.
Inhabited systems can also come under attack and lose contact if Klingons remain;
known system calls appear in the computer distress list and dashboard. Hidden calls are
delivered on docking or radio repair; distress cancellations caused by remote
supernovas are also queued while the radio is damaged. Occupied systems can produce additional
Klingons, reducing the time remaining for the mission.
Short-range scans identify a distressed local system even when its radio call
was not received. Clearing a quadrant of Klingons nullifies known local
starbase and inhabited-system distress calls after the action, including when
the last Klingon escapes during a departure attack or docking reveals an old
call after the attackers have left. Changing defenses or firing weapons also
clears an already-resolved known local call.
Device repair schedules progress on timed actions and take half as long while docked.
The damage-control panel shows repair estimates both in flight and while docked.
Extreme warp incidents can damage all devices; ordinary high-warp mishaps and
torpedo misfires can damage warp engines and torpedo tubes respectively.
Damaged scanners, phasers, impulse engines, shield and cloak controls, computer,
and subspace radio are unavailable until repaired. Damaged life support consumes
reserves while undocked; repairs or docking replenish them. Navigation damage
causes course errors; repair in flight requires recalibration at a starbase.
Ship status distinguishes a damaged cloak from its current up/down setting.
Navigation status also reports when starbase calibration is still required.
Text status includes warp-engine and torpedo-tube repair states.
Other device effects and some docked radio messages are not implemented. Torpedoes can destroy starbases and
inhabited systems, with score penalties; destroying the base while docked undocks
the ship. A damaged radio prevents starbase destruction from updating the chart.
As in the original, an escaping Klingon can push an outdated chart entry into
the special supernova or known-base range; a new scan corrects the entry.
Torpedo misfires increase course deviation and may damage the tubes,
stopping a burst after the affected shot. A torpedo striking an isolated star can
cause a nova, possibly leaving a black hole and incurring a score penalty. An
adjacent nova can damage or destroy the Enterprise and destroy Klingons,
starbases, and inhabited systems, and may trigger neighboring stars. An adjacent
supernova destroys the ship immediately. A distant supernova wins the mission
if it destroys all remaining Klingons; otherwise emergency override attempts
to escape, including after a chain reaction. A supernova or damaged tubes stop
a torpedo burst before emergency escape. Bursts use three torpedoes and an angle from 1 to 15 degrees,
or fall back to a single shot when fewer than three torpedoes remain.
Setting warp above factor 6 warns of engine damage and a shortened trip. Above warp 9,
time portals, hull implosion, and extensive device damage can occur. The Debian
source's negative-portal branch overwrites its snapshot rather than restoring
it, so this port likewise reports the portal without rewinding the galaxy.
After a positive portal, events passed by the jump are processed at their
scheduled dates before normal travel time completes.
Crossing the galactic barrier causes a
space warp to a random quadrant and delays repairs, unless the computer is
damaged, in which case the ship is destroyed. Entering a supernova quadrant
triggers an emergency warp attempt; damaged engines or failure to escape can
destroy the ship. Klingons in the destination quadrant can attack immediately.
The `ram` command collides with objects rather than stopping; a damaged computer
also prevents automatic collision avoidance. Colliding with a base or a
non-final Klingon causes casualties and device damage. Collisions with stars
are fatal, while black holes cause a space warp.

The original C sources and documentation are in `../debian-source/bsdgames-2.17/trek/`.
The code derived from Trek is subject to [LICENSE.trek](./public/LICENSE.trek).
