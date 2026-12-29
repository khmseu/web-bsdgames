# Trek parity audit

## Status and scope

This is a **complete scoped audit**, not a claim of exhaustive parity. It compares
the Trek game in Debian bsdgames **2.17-35** with the current Vue/TypeScript
port. The source copy used here is
[`../debian-source/bsdgames-2.17/trek/`](../debian-source/bsdgames-2.17/trek/);
it is not tracked by this repository, so a fresh checkout needs that Debian
source package unpacked at the same path to use the original-source links.
The port is [`src/game.ts`](src/game.ts), [`src/App.vue`](src/App.vue), and
[`src/save.ts`](src/save.ts).

The original is the executable behavior of the Debian C source, including its
bugs, not the rules implied by its comments. The web interface deliberately
adds controls and accessibility features. A match in a table below does not
mean that every branch, random draw, or message was proved equivalent.

Method: compare source control flow and output sites, consult existing tests,
and record concrete differences with their triggering conditions. This is
primarily static analysis, not a differential run of all branches. References
are starting points; line numbers refer to the source copies at audit time and
may shift as fixes are made.
The remaining branch tracker is complete within the retained, reproducible
scope below. Open items are explicitly listed as exclusions from that scope,
not silently converted into passed coverage.

**Checklist result: complete.** The checked items below mean “completed
within the documented scoped evidence,” not “exhaustively proved for every
possible gameplay state.” Row-level “Open” text and exclusion sentences
identify coverage that was deliberately not claimed.

### Completion summary

The six broad checklist entries are complete for the scoped audit:
setup/world, navigation/recovery, combat/hazards, events/resources,
commands/terminal output, and browser/saves. The retained evidence includes
32 differential or source-index parity test files, 280 application tests,
933 audited local links and 792 line-anchor targets, plus the browser and
historical-save smoke checks recorded below.

Completion means that retained mechanics and wording branches have source
review or reproducible controlled evidence. It does **not** mean exhaustive
gameplay, every random stream, every real browser/accessibility platform,
every native file picker, or every terminal transcript. Those exclusions are
preserved in the findings and branch rows rather than presented as parity.

### Classification and fixing policy

* **M**: gameplay, state, ordering, random stream, or input differences.
* **W**: wording, formatting, prompts, or message-order differences.
* **A**: intentional web or safety adaptation requiring a product decision,
  rather than an instruction to reproduce unsafe behavior.
* **C**: confirmed by source comparison; **R**: reproduction or closer
  branch-by-branch comparison still required.
* Priority **P1** affects ordinary play or reported mission state; **P2**
  affects particular situations or replay compatibility; **P3** is an edge
  case, presentation, or explicit adaptation.

Do not silently remove web controls, accessible alternatives, defensive input
checks, or existing save compatibility to achieve terminal parity. Decide
whether there should be a separate classic compatibility profile first. Fixes
should include a focused regression reproducing the stated condition and, for
message changes, a checked expected transcript for the selected profile.

### Implementation updates

The findings and reproduction evidence below describe the audited baseline;
they are not all current behavior. Under the safe-fixes-only policy, without
a separate compatibility profile:

* **M45, M54, M59, M60, M62:** enemy sorting, computer course distance, warp
  estimates and movement use the corresponding original arithmetic order.
  Focused engine tests cover the recorded equal-distance and rounding cases.
  Results at other floating-point boundaries can still depend on the C library
  and JavaScript runtime.
* **M61:** additional device damage uses the original repair-date association.
  The torpedo and repair differential tests cover the recorded boundary.
* **M73:** weapon guard precedence now matches the tested original branches;
  M19's phaser-damage guard order is also aligned. The interactive manual-mode
  fallback in M19 remains different.
* **M67:** integer score components and their total use exact integer
  arithmetic, including large captive counts from valid saved missions. The
  original's undefined overflow is not reproduced.

These updates do not establish exhaustive parity. Other findings and message
differences remain open or are deliberate web and safety adaptations. Existing
save formats remain supported, but seeded replays can differ across versions
when gameplay calculations are fixed.

## Mechanics findings

| ID | Priority / status | Condition and observable difference | Sources and suggested acceptance test |
| --- | --- | --- | --- |
| M01 | P1 / C | The C setup performs an opening Klingon attack; the web `startMission` defaults the opening attack to off, and the UI exposes it as an option. On hostile starts, the default mission therefore avoids damage and random draws. | [setup.c:312](../debian-source/bsdgames-2.17/trek/setup.c#L312), [game.ts:351](src/game.ts#L351), [game.test.ts:46](test/game.test.ts#L46). Start the same controlled hostile scenario with both settings and assert attack, state, and ordering. Decide whether classic behavior should be the default or a profile. |
| M02 | P1 / C | On entering a hostile quadrant with shields down, the C game can ask immediately whether to raise them. The web uses a `raise` option chosen before the action; it cannot ask after an unpredictable tractor beam or encounter. This can change shields, attack damage, energy, and subsequent choices. | [initquad.c:79](../debian-source/bsdgames-2.17/trek/initquad.c#L79), [shield.c:80](../debian-source/bsdgames-2.17/trek/shield.c#L80), [game.ts:1231](src/game.ts#L1231). Exercise ordinary entry and tractor entry with working/damaged scanners and computer, both answers, and already-raised shields. A resumable prompt or explicit compatibility-mode decision is needed. |
| M03 | P1 / C | During rest the original asks whether to cancel **when** a significant report arrives. The web's `stop` is a preselected all-or-nothing policy; it cannot choose differently for successive reports based on their content. | [events.c:419](../debian-source/bsdgames-2.17/trek/events.c#L419), [game.ts:1581](src/game.ts#L1581). Script two reports within one rest and test continue-then-stop, stop immediately, and continue through both, including radio-repair reports. |
| M04 | P1 / C | The original increments `Ship.distressed` when issuing a system distress and checks it against `MAXDISTR`; no decrement or setup reset was found. Consequently it appears to limit the number issued, not the number concurrently active, potentially even across games in the same process. The web limits `systemDistresses.length`, allowing later calls after earlier calls end. This is probably a C bug, notwithstanding the concurrent-call comment. | [events.c](../debian-source/bsdgames-2.17/trek/events.c), [trek.h](../debian-source/bsdgames-2.17/trek/trek.h), [game.ts:1059](src/game.ts#L1059). Issue five calls, clear them, attempt a sixth, and start another game in the same original process. Decide between observed Debian behavior and intended concurrent limit; preserve that choice across saves. |
| M05 | P1 / C | Hidden active radio reports are handled differently. `dumpssradio` first requires the hidden bit, but switches on the **unmasked** event code against unflagged event constants; its non-ghost cases cannot match a hidden code. The web instead delivers pending active reports and marks them reported. | [dumpssradio.c:57](../debian-source/bsdgames-2.17/trek/dumpssradio.c#L57), [trek.h:147](../debian-source/bsdgames-2.17/trek/trek.h#L147), [game.ts:597](src/game.ts#L597). Damage the radio, create a hidden base attack and a system call, repair it or dock, and compare reports, flags, and rest interruption. Treat as a likely original bug; do not silently implement it without a compatibility decision. |
| M06 | P2 / C | A remote starbase destroyed while the radio is damaged schedules a ghost without the hidden bit in C. The radio dump filters out events without the hidden bit. Moreover `schedule` indexes the 12-entry `eventptr` array using the unmasked type `E_KATSB | E_GHOST` (66), causing an out-of-bounds write: original behavior after this point is undefined, not reliably just a missing message. The web queues and later reports the base loss. Ghost system-call handling is a separate branch. | [kill.c:134](../debian-source/bsdgames-2.17/trek/kill.c#L134), [schedule.c:66](../debian-source/bsdgames-2.17/trek/schedule.c#L66), [trek.h:134](../debian-source/bsdgames-2.17/trek/trek.h#L134), [dumpssradio.c:57](../debian-source/bsdgames-2.17/trek/dumpssradio.c#L57), [game.ts:620](src/game.ts#L620). Reproduce only with an isolated, instrumented original, then test the web's safe queued-report behavior. Do not copy the invalid write. |
| M07 | P2 / C | Original events are in a fixed slot array: the first occupied slot wins among equal dates, and events exactly at the action's final date are not processed until a later action. The web uses a fixed type priority and separately handles repairs and half-stardate rest attacks. Same-date ties can reorder events, repairs, random draws, and side effects even when both eventually run. | [events.c:83](../debian-source/bsdgames-2.17/trek/events.c#L83), [schedule.c](../debian-source/bsdgames-2.17/trek/schedule.c), [game.ts:1276](src/game.ts#L1276), [game.ts:1314](src/game.ts#L1314). Create exact same-date events in reversed allocation orders, including repair versus attack and events at a rest boundary; compare intermediate state and output. A classic scheduler would need persisted slot identity and migrations. |
| M08 | P2 / C | The original tournament password/code selects a C `srand` stream. The web accepts a numeric uint32 seed and uses a different generator. Moreover C schedules initial events before galaxy/sector initialization, whereas the web schedules them afterward; its integer and floating draws differ as well. A matching numeric seed does not recreate a tournament or its later sequence. | [setup.c:95](../debian-source/bsdgames-2.17/trek/setup.c#L95), [ranf.c](../debian-source/bsdgames-2.17/trek/ranf.c), [game.ts:190](src/game.ts#L190), [game.ts:273](src/game.ts#L273), [game.ts:363](src/game.ts#L363). If tournament compatibility is wanted, define the target C library/platform, reproduce its generator and draw order, and test complete seeded setup plus several turns. Keep current seed semantics for existing saves. |
| M09 | P2 / C | On abandonment the original tries up to five random adjacent coordinates per regenerated quadrant and keeps regenerating indefinitely. The web chooses uniformly from all free adjacent cells and, after 16 unsuccessful layouts, moves an occupant to force a landing. The distributions, random consumption, and in the fallback the sector map differ. | [abandon.c:143](../debian-source/bsdgames-2.17/trek/abandon.c#L143), [game.ts:678](src/game.ts#L678). Script rejected coordinates and occupied neighbors; assert regeneration, chosen landing, and sector contents. Preserve a safe termination strategy if rejecting the original unbounded loop. |
| M10 | P2 / C | The C parser requires the full `abandon` keyword, but the web accepts `a`, `ab`, etc. Conversely, the C keyword matcher also accepts extra suffixes after a full keyword; the web requires a prefix of its declared name. The web lowercases input, accepts web-specific options, and rejects many extra tokens that C consumes or discards interactively. Both support semicolon-separated computer requests, but execute them differently as M41. | [play.c:59](../debian-source/bsdgames-2.17/trek/play.c#L59), [getpar.c:130](../debian-source/bsdgames-2.17/trek/getpar.c#L130), [game.ts:2196](src/game.ts#L2196). Test abbreviations, suffixes, case, delimiters, extra tokens, and `?` at each command/subcommand prompt. Preserve the current parser as the web profile if adding strict compatibility. |
| M11 | P2 / C | Self-destruct uses the original mission password and terminal countdown; the web uses explicit yes/no confirmation, without a password or countdown. Termination and persistence also differ: C returns to the another-game flow and its dump is an on-disk process-state format; web terminates the current mission and uses validated, versioned browser JSON/import/export. | [destruct.c:77](../debian-source/bsdgames-2.17/trek/destruct.c#L77), [main.c:238](../debian-source/bsdgames-2.17/trek/main.c#L238), [dumpgame.c](../debian-source/bsdgames-2.17/trek/dumpgame.c), [game.ts:923](src/game.ts#L923), [save.ts](src/save.ts). Decide password/privacy and save interoperability requirements before changing anything. Test wrong/right password or confirmation, ended missions, and existing save migrations. |
| M12 | P2 / C | Computer course/move accepts quadrant components 0–9 in C because it checks `NSECTS`; the galaxy is only 8 by 8. The web rejects 8 and 9. These inputs affect calculation/movement and may lead outside valid map coordinates. | [computer.c:199](../debian-source/bsdgames-2.17/trek/computer.c#L199), [game.ts:521](src/game.ts#L521). Test 7, 8, 9, 10 and negative components separately for course and move. Do not copy unsafe out-of-map behavior without an explicit compatibility policy. |
| M13 | P2 / C | On attack or collision the original subtracts all casualties from crew, even if this produces a negative value; web clamps crew at zero while keeping the full casualty count. This can affect recorded final state and status/save output even when both lose. | [attack.c:183](../debian-source/bsdgames-2.17/trek/attack.c#L183), [ram.c](../debian-source/bsdgames-2.17/trek/ram.c), [game.ts:795](src/game.ts#L795), [game.ts:1514](src/game.ts#L1514). Force casualties above remaining crew, compare the loss path, final crew, casualty score, and save validation. Decide whether negative crew is a compatibility requirement. |
| M14 | P2 / C | The original does not always print an automatic short scan: `srscan(1)` returns early in slow mode. The web constructs a scan for every `startMission` and initializes the current chart cell during `newGame`. This is both a display difference and potentially a chart-knowledge difference before the player scans. | [srscan.c:75](../debian-source/bsdgames-2.17/trek/srscan.c#L75), [setup.c:313](../debian-source/bsdgames-2.17/trek/setup.c#L313), [game.ts:327](src/game.ts#L327). Compare slow and fast original startup, initial chart, and an immediate manual scan. Keep the web's visible map only if this information exposure is intended. |
| M15 | P2 / C | `play` invokes condition checks after **every** C command. In an accepted imported web mission with no local Klingons and a reported local base attack, `status` leaves the attack active because no tracked field or random draw changes. In the corresponding C state, the post-command condition check nullifies that unhidden base attack. The web can thus continue to show a stale distress until another state-changing command or the event date. Normal interactive reachability of that imported state has not been established; hidden-event handling is different. | [play.c:101](../debian-source/bsdgames-2.17/trek/play.c#L101), [checkcond.c:85](../debian-source/bsdgames-2.17/trek/checkcond.c#L85), [kill.c:193](../debian-source/bsdgames-2.17/trek/kill.c#L193), [game.ts:2164](src/game.ts#L2164), [save.ts:130](src/save.ts#L130). Round-trip a valid save containing a reported local attack, a local base and no local Klingons; issue `status`, another free command and a state-changing command. Compare output and event state with C, including hidden calls separately. |
| M16 | P3 / C | Setup and sector placement use unbounded rejection loops in C. The web uses bounded retries and deterministic fallback selection, or explicit errors for impossible states. Very unlikely or adversarial random streams therefore produce different maps/draw counts; the web avoids hangs. | [setup.c](../debian-source/bsdgames-2.17/trek/setup.c), [initquad.c:145](../debian-source/bsdgames-2.17/trek/initquad.c#L145), [game.ts:237](src/game.ts#L237), [game.ts:296](src/game.ts#L296). Test forced repeated collisions and full capacity. Retain termination guarantees unless a separately bounded classic simulator is explicitly desired. |
| M17 | P3 / C | The original floating RNG can return 1.0; the web RNG contract requires values below 1.0 and event scheduling guards against zero/non-progressing delays. Distribution endpoints and exceptional scheduling behavior differ. | [ranf.c](../debian-source/bsdgames-2.17/trek/ranf.c), [game.ts:190](src/game.ts#L190), [game.ts:206](src/game.ts#L206). Test zero, values just below one, one, and non-finite inputs in the appropriate API. Do not remove progress and finite-value guards accidentally. |
| M18 | P3 / C | A nova hitting a base calls `killb(i, j)` with sector coordinates, while `killb` interprets its arguments as quadrant coordinates. This can destroy the wrong quadrant's base or access outside the quadrant array. The port handles the local base instead. | [nova.c:113](../debian-source/bsdgames-2.17/trek/nova.c#L113), [kill.c](../debian-source/bsdgames-2.17/trek/kill.c), [game.ts:987](src/game.ts#L987). Reproduce only in an isolated instrumented original process; define expected safe web behavior rather than reproducing undefined memory access. |
| M19 | P2 / C | Automatic phasers with a damaged computer fall back to manual-bank prompts in C; the web returns an error requiring a new manual command. When no mode is supplied, C also selects manual if short-range scanners are damaged. C checks damaged phasers before raised shields or cloak; the web checks shields and cloak first, changing the reported error if multiple conditions hold. | [phaser.c:115](../debian-source/bsdgames-2.17/trek/phaser.c#L115), [game.ts:1688](src/game.ts#L1688), [game.ts:1763](src/game.ts#L1763). Run auto mode with damaged computer and no-mode with damaged scanners, then combinations of docking, damaged phasers, raised shields, and cloaking. Record exact prompts and whether any energy, retaliation, or random draws occur. |
| M20 | P1 / C | In C, entering zero units for the first manual phaser bank ends bank entry but still sets the move non-free. With a hostile uncloaked ship, the subsequent game loop can cause a Klingon attack even though no bank fired. Web manual-bank validation rejects zero units before firing, so it leaves the move free and does not retaliate. | [phaser.c:171](../debian-source/bsdgames-2.17/trek/phaser.c#L171), [phaser.c:306](../debian-source/bsdgames-2.17/trek/phaser.c#L306), [play.c:109](../debian-source/bsdgames-2.17/trek/play.c#L109), [game.ts:1763](src/game.ts#L1763). With shields down and one attacking Klingon, compare manual bank 0, including enemy movement, return fire, energy and random draws. Decide whether this surprising action is wanted in the web profile. |
| M21 | P2 / C | If a manual phaser bank makes the accumulated units exceed available energy, C flags a retry but then subtracts the excessive total from `Ship.energy` before reprompting. That can leave energy negative; entering zero on the retry proceeds to the non-free move and its consequences. Web rejects the whole bank set without changing energy. | [phaser.c:171](../debian-source/bsdgames-2.17/trek/phaser.c#L171), [game.ts:1688](src/game.ts#L1688), [game.ts:1763](src/game.ts#L1763). Start with shields down and energy 100, enter 101 units in manual mode and then zero on retry; compare intermediate energy, subsequent attack/check-condition and loss. This appears to be an original input-handling bug; retain the safer behavior unless compatibility is explicitly requested. |
| M22 | P2 / C | With one or two torpedoes remaining, C selects single-shot mode without reading a burst angle. The web validates an explicitly supplied burst angle before falling back to single-shot mode. Thus an invalid supplied angle can reject the web action where C fires one torpedo and discards the leftover input on the next command loop. | [torped.c:89](../debian-source/bsdgames-2.17/trek/torped.c#L89), [game.ts:1848](src/game.ts#L1848), [getpar.c](../debian-source/bsdgames-2.17/trek/getpar.c). With two torpedoes and otherwise usable equipment, compare a supplied angle of 16, ammunition, trajectory, random draws and enemy retaliation; also check valid angles, no angle, and exactly three torpedoes. |
| M23 | P2 / C | C's self-destruct adds the current crew to deaths but does not zero `Ship.crew`; undocked abandonment with crew left behind also adds deaths without zeroing the old crew field. The web sets crew to zero in both cases. This affects the ended-state representation and, for failed abandonment, the saved final status, although the casualty counter agrees. | [destruct.c:109](../debian-source/bsdgames-2.17/trek/destruct.c#L109), [abandon.c:90](../debian-source/bsdgames-2.17/trek/abandon.c#L90), [game.ts:678](src/game.ts#L678), [game.ts:923](src/game.ts#L923). Compare crew and casualty counters for self-destruct victory and defeat, and for abandonment ending in capture; successful abandonment subsequently refills crew on docking. |
| M24 | P1 / C | Destroying a starbase calls C `killb`, which does not itself cancel its pending base-destruction event. If Klingons remain in the quadrant, the condition check does not nullify it either; an unhidden distress can remain in the computer list until the event comes due and sees the missing base. Web `removeBase` immediately removes all attacks for that base and can report nullification. | [kill.c:102](../debian-source/bsdgames-2.17/trek/kill.c#L102), [checkcond.c:85](../debian-source/bsdgames-2.17/trek/checkcond.c#L85), [events.c:244](../debian-source/bsdgames-2.17/trek/events.c#L244), [game.ts:943](src/game.ts#L943). Arrange an unhidden base attack and a surviving local Klingon, destroy the base, query the distress list before and after the original destruction date, and compare event slots and notices. Test hidden events separately. |
| M25 | P2 / C | C `killk` subtracts 100 from the current quadrant's chart value unconditionally, including the special known-base value 1001. A kill before a short scan can therefore turn that special value into 901 and later display misleading chart data. The web does not subtract from special values; its new mission also initializes the current scan. | [kill.c:61](../debian-source/bsdgames-2.17/trek/kill.c#L61), [setup.c:260](../debian-source/bsdgames-2.17/trek/setup.c#L260), [game.ts:228](src/game.ts#L228), [game.ts:327](src/game.ts#L327). In original slow mode, avoid scanning the initial base quadrant, kill a Klingon and leave; inspect the original chart and compare the web's chart. Treat the misleading original entry as a bug-compatibility decision. |
| M26 | P2 / C | Supernova cleanup differs in stored galaxy state: C marks the quadrant's stars negative and clears Klingons but does not clear its hole count or system-name field in `snova`; web sets holes to zero and system to null. The C event and distress cleanup also depends on whether the player caused the event and on unmasked flags; web cancels its system distress directly. This affects state persistence and potentially later distress/name reporting, not just display. | [snova.c:140](../debian-source/bsdgames-2.17/trek/snova.c#L140), [kill.c:193](../debian-source/bsdgames-2.17/trek/kill.c#L193), [game.ts:987](src/game.ts#L987), [game.ts:1125](src/game.ts#L1125), [save.ts:103](src/save.ts#L103). Compare natural versus player-caused supernova in a quadrant containing an inhabited system, holes and reported/hidden distress. Record surviving C fields, event slots and subsequent reports before deciding a safe invariant for web saves. |
| M27 | P3 / C | Klingon escape and reproduction in the web reject a destination when its sector contents would leave insufficient room for the ship and/or a new enemy. C checks quadrant bounds, supernova status and the Klingon-per-quadrant limit, but does not perform that sector-capacity check before moving the enemy there. This can prevent a hang on later initialization but changes the resulting galaxy in crowded states. | [klmove.c:129](../debian-source/bsdgames-2.17/trek/klmove.c#L129), [events.c:349](../debian-source/bsdgames-2.17/trek/events.c#L349), [game.ts:1079](src/game.ts#L1079), [game.ts:1430](src/game.ts#L1430). Construct near-capacity quadrants and compare destination selection and random draws. Run potentially hanging original cases only with an external timeout; retain web termination guarantees. |
| M28 | P2 / C | C has 25 shared event slots; when every slot is occupied, scheduling another event terminates the process with an error. The web stores scheduled events in typed fields and collections without the same shared slot limit. Repair, distress, ghost and rest-attack events all compete for original slots. | [trek.h:168](../debian-source/bsdgames-2.17/trek/trek.h#L168), [schedule.c:59](../debian-source/bsdgames-2.17/trek/schedule.c#L59), [game.ts:1314](src/game.ts#L1314). Construct a valid high-occupancy original state and request one further event in an isolated process; compare the web's retained events. Prefer explicit safe failure or documented expanded capacity over reproducing a process abort. |
| M29 | P1 / C | After a non-immediately-fatal local supernova, C marks the quadrant destroyed but leaves most of the local sector map in place. Its emergency override then navigates through that map, so an obstacle on the chosen route can stop the ship, cause a collision, or lead to a hole. The web clears all local cells except the ship before its override, so those encounters cannot occur. This is separate from the retained galaxy metadata in M26. | [snova.c:140](../debian-source/bsdgames-2.17/trek/snova.c#L140), [autover.c:66](../debian-source/bsdgames-2.17/trek/autover.c#L66), [move.c:181](../debian-source/bsdgames-2.17/trek/move.c#L181), [game.ts:987](src/game.ts#L987), [game.ts:1125](src/game.ts#L1125), [game.ts:2118](src/game.ts#L2118). Script a distant local supernova and an override course crossing a surviving star or hole; compare movement, energy and final outcome. Decide whether retaining post-supernova obstacles is desired before changing the web's destroyed-quadrant/save invariants. |
| M30 | P2 / C | The C emergency override calls ordinary `warp`, including its energy/time risk confirmations. If an override exceeds a warning threshold, the player may decline; failure to leave the destroyed quadrant then loses the ship. Web `navigateResolved` explicitly bypasses those warnings in emergency mode, so it does not offer that choice. | [autover.c:66](../debian-source/bsdgames-2.17/trek/autover.c#L66), [warp.c:103](../debian-source/bsdgames-2.17/trek/warp.c#L103), [checkcond.c:80](../debian-source/bsdgames-2.17/trek/checkcond.c#L80), [game.ts:1907](src/game.ts#L1907), [game.ts:2118](src/game.ts#L2118). Force a non-immediately-fatal local supernova with sufficiently little time left to trigger the time warning; test both answers and compare escape/loss and output. |
| M31 | P1 / C | During a black-hole or barrier space warp, C changes the ship's quadrant and sector, defers repairs and processes the warp's timed events **before** the caller initializes the destination quadrant. Until then, the local sector map and Klingon list are from the departure quadrant, and the entry shield prompt happens later. The web initializes the destination and handles hostile-entry shields before advancing space-warp events. In a controlled hostile-destination base-destruction event during a black-hole jump, C reported the departure base's stale sector `0,0` and only then announced red alert and prompted for shields; web announced red alert first and reported the destination base's actual sector `6,6`. C used two fewer initialization draws because the base was destroyed before placement. | [dumpme.c:68](../debian-source/bsdgames-2.17/trek/dumpme.c#L68), [move.c:165](../debian-source/bsdgames-2.17/trek/move.c#L165), [game.ts:2013](src/game.ts#L2013), [game.ts:2037](src/game.ts#L2037). [spacewarp.test.mjs](test/parity/spacewarp.test.mjs) compares the original event, shield handler and web path with both shield choices; combat and original yes/no input are stubbed. Other mismatched quadrant and sector data can be unsafe; do not copy it without a compatibility decision. |
| M32 | P2 / C | The replacement ship has no cloak or shuttle and C removes them from the critical-hit probability vector, but it does not zero their damage factors. Collision or extreme-warp damage loops can therefore schedule repairs for those unavailable devices in C. The web explicitly discards damage to those devices on the replacement ship. This changes repair reports, event-slot occupancy and save state. | [setup.c:148](../debian-source/bsdgames-2.17/trek/setup.c#L148), [abandon.c:125](../debian-source/bsdgames-2.17/trek/abandon.c#L125), [ram.c:91](../debian-source/bsdgames-2.17/trek/ram.c#L91), [warp.c:194](../debian-source/bsdgames-2.17/trek/warp.c#L194), [game.ts:777](src/game.ts#L777). On the replacement ship, force a collision or extreme-warp damage and inspect cloak/shuttle repair events and the damage report. Preserve the web's unavailable-device invariant unless the original bug is deliberately reproduced. |
| M33 | P3 / C | C stores the number of help calls in plain `char`, while web `helpCalls` is a nonnegative JavaScript integer. On a target with signed 8-bit `char`, converting the 128th call count to `char` wraps to a negative value on the audited platform; the C score then treats the negative count as a bonus rather than the web's growing penalty. A later wrap to zero can also affect the no-help promotion condition. Conversion outside the range is implementation-defined, so this is not portable C behavior. | [trek.h:267](../debian-source/bsdgames-2.17/trek/trek.h#L267), [help.c:95](../debian-source/bsdgames-2.17/trek/help.c#L95), [score.c:85](../debian-source/bsdgames-2.17/trek/score.c#L85), [win.c:76](../debian-source/bsdgames-2.17/trek/win.c#L76), [game.ts:628](src/game.ts#L628), [game.ts:866](src/game.ts#L866). Repeatedly undock and request help with a controlled successful same-quadrant rematerialization; compare counts and scores around 127/128 and 255/256 on the target build. Do not reproduce this scoring overflow without an explicit compatibility decision. |
| M34 | P3 / C | C stores Federation resources and recomputes remaining time from them after each segment; web stores remaining time directly and rescales it when the enemy count changes. C also derives elapsed time by subtracting stardates, while web subtracts its elapsed argument. In a synthetic state at stardate 3200 with five enemies and `0.0500000000001` time left, a 0.05-stardate action causes the original event routine to lose for time, while web completes it alive with about `1e-13` left. The web state is accepted before and after the action by save validation. Ordinary-play reachability of that precise boundary is not established. | [events.c:107](../debian-source/bsdgames-2.17/trek/events.c#L107), [kill.c:89](../debian-source/bsdgames-2.17/trek/kill.c#L89), [game.ts:1276](src/game.ts#L1276), [game.ts:905](src/game.ts#L905). Compare stored resource and time after repeated small actions interleaved with kills/reproduction, including events at the deadline. If bitwise replay is required, persist and update the resource total and use the original segment arithmetic. |
| M35 | P3 / C | When all three help rematerialization attempts fail, C has already removed the ship symbol from the sector map and immediately exits the game via the loss path. Web restores the symbol at the previous sector coordinate before recording the loss, allowing its persistent ended-state view and save validator to retain a ship. | [help.c:126](../debian-source/bsdgames-2.17/trek/help.c#L126), [help.c:166](../debian-source/bsdgames-2.17/trek/help.c#L166), [game.ts:649](src/game.ts#L649), [save.ts:99](src/save.ts#L99). Force three failed attempts at both local and remote bases, compare the pre-restart C sector map and the web ended-state map, and retain the web representation if post-loss saves are a requirement. |
| M36 | P1 / C | A C computer `move` to the ship's current position calculates a zero distance and still calls `warp` directly, bypassing normal manual-course distance validation. `move` marks the action non-free even when no sectors are traversed, so enemies can retaliate; at high warp, the engine-damage check can also occur. The web explicitly returns an already-at-target response without either effect. | [computer.c:199](../debian-source/bsdgames-2.17/trek/computer.c#L199), [warp.c:103](../debian-source/bsdgames-2.17/trek/warp.c#L103), [move.c:143](../debian-source/bsdgames-2.17/trek/move.c#L143), [game.ts:2134](src/game.ts#L2134). With a working computer, hostile enemies and a current-position target, compare retaliation and random draws at warp 5; repeat above warp 6 with a forced engine-damage draw. Decide whether the web's non-mutating shortcut remains intentional. |
| M37 | P2 / C | Once the web has entered a quadrant, its live sector panel displays the current sector layout whenever scanners work, without running `shortScan` and recording the quadrant in the chart. The C game ordinarily requires a scan command to display that layout, and that command records its contents; its special startup/fast-mode behavior is M14. Thus the web can reveal tactical information while leaving the chart unknown or stale, unlike a C player who obtained the same layout through short scan. A C player can issue that scan without spending time, so this is an information/UI difference, not necessarily a change in available actions. | [srscan.c:99](../debian-source/bsdgames-2.17/trek/srscan.c#L99), [play.c:101](../debian-source/bsdgames-2.17/trek/play.c#L101), [App.vue:597](src/App.vue#L597), [game.ts:419](src/game.ts#L419). Enter an uncharted quadrant, inspect the live map without issuing `srscan`, leave, and inspect its chart entry; compare with explicitly scanning before leaving. Decide whether live-map rendering should also record a scan, considering save and information-boundary implications. |
| M38 | P1 / C | A C distressed quadrant stores the event-slot number of its enslavement event. On enslavement, C frees that slot and schedules reproduction in the first free slot, but does not update the quadrant's slot number. If an earlier slot was freed meanwhile, reproduction occupies that earlier slot; the quadrant still points at the old slot, which can later be reused for a different event. System-name lookup can then identify the wrong system, and destroying the system can unschedule the unrelated replacement event while leaving reproduction active. Web distress records keep the system and reproduction state together instead. | [events.c:288](../debian-source/bsdgames-2.17/trek/events.c#L288), [events.c:305](../debian-source/bsdgames-2.17/trek/events.c#L305), [schedule.c:66](../debian-source/bsdgames-2.17/trek/schedule.c#L66), [systemname.c:62](../debian-source/bsdgames-2.17/trek/systemname.c#L62), [kill.c:177](../debian-source/bsdgames-2.17/trek/kill.c#L177), [game.ts:1079](src/game.ts#L1079). Reproduce with an enslavement event in slot 1, an earlier slot freed before it executes, and a later repair event reusing slot 1; compare name lookup and system-destruction cleanup. Preserve the web's coherent references unless intentionally emulating this C bug. |
| M39 | P2 / C | After successful help rematerialization or assignment to the replacement ship, C recomputes each local Klingon's average distance from the ship's pre-landing and post-landing positions. The next undock attack's pre-attack movement uses that saved average. Web sorts enemies after landing but does not preserve the earlier position or average; its undock attack begins with current distances. With a hostile base quadrant and different old and new ranges, movement distance and subsequent attack outcomes can differ. This is separate from the landing-selection difference M09. | [help.c:119](../debian-source/bsdgames-2.17/trek/help.c#L119), [help.c:154](../debian-source/bsdgames-2.17/trek/help.c#L154), [abandon.c:147](../debian-source/bsdgames-2.17/trek/abandon.c#L147), [compkl.c:67](../debian-source/bsdgames-2.17/trek/compkl.c#L67), [klmove.c:95](../debian-source/bsdgames-2.17/trek/klmove.c#L95), [game.ts:628](src/game.ts#L628), [game.ts:1514](src/game.ts#L1514). Script successful help and abandonment landings beside a hostile base, then undock with controlled movement draws. Compare enemy movement and attack, accounting for the differing landing procedure; a compatibility implementation needs this transient distance state, including save behavior. |
| M40 | P3 / C | When a scheduled supernova chooses a quadrant, C repeatedly samples until it finds one with a positive star count, without checking whether any such quadrant remains. If the galaxy has no stars but surviving Klingons, this event never returns. Web uses bounded sampling, detects the lack of stars, and stops rescheduling that event. This can arise after ordinary stars and inhabited systems are destroyed without destroying every enemy; full interactive reachability has not been demonstrated. | [snova.c:79](../debian-source/bsdgames-2.17/trek/snova.c#L79), [nova.c:85](../debian-source/bsdgames-2.17/trek/nova.c#L85), [kill.c:185](../debian-source/bsdgames-2.17/trek/kill.c#L185), [game.ts:1125](src/game.ts#L1125), [game.ts:1361](src/game.ts#L1361). Arrange a starless galaxy with at least one Klingon and make a supernova event due; isolate C behind a timeout and assert the web progresses without re-creating the event. Keep the web's termination guarantee. |
| M41 | P1 / C | Semicolon-separated C computer requests remain inside a single top-level command: the main loop processes events, ordinary retaliation and condition checks only after the computer session exits. Each successful computer `move` overwrites `Move.time`, so with two in-quadrant moves only the final move's time is charged, although both consume travel energy. Web runs each request recursively as a complete command, processing time, scheduled events, attacks and cleanup between moves. C can still perform departure attacks and other movement-specific side effects during an individual move. | [computer.c:126](../debian-source/bsdgames-2.17/trek/computer.c#L126), [computer.c:216](../debian-source/bsdgames-2.17/trek/computer.c#L216), [computer.c:295](../debian-source/bsdgames-2.17/trek/computer.c#L295), [warp.c:138](../debian-source/bsdgames-2.17/trek/warp.c#L138), [play.c:101](../debian-source/bsdgames-2.17/trek/play.c#L101), [game.ts:2196](src/game.ts#L2196). In an obstacle-free quadrant, issue two computer moves in one semicolon batch and compare final date, energy and attack count; repeat with an event due during the first move and with a following non-move request. Decide whether to retain web's per-request action boundaries or provide a classic batch mode. |
| M42 | P2 / C | When reproduction creates a Klingon in the current quadrant, C fills its coordinates and power but does not initialize its previous `dist` field. Depending on the first Klingon's stored distances, `compkldist` may then average the newborn's current range with the old contents of that array slot. Its pre-attack movement uses this stale average. Web creates an enemy without historical distance fields and calculates its attack movement from current or action-start positions. This can change movement and subsequent hits even for a normal initialized slot; the C slot may also contain an earlier Klingon's distance. | [events.c:373](../debian-source/bsdgames-2.17/trek/events.c#L373), [compkl.c:67](../debian-source/bsdgames-2.17/trek/compkl.c#L67), [klmove.c:95](../debian-source/bsdgames-2.17/trek/klmove.c#L95), [game.ts:1116](src/game.ts#L1116), [game.ts:1514](src/game.ts#L1514). Trigger local reproduction while the first existing enemy's `dist` equals `avgdist`, using a newly zeroed slot and then a previously used slot; compare the newborn's movement with controlled draws. Treat stale-slot behavior as a C compatibility decision, not a reason to introduce uninitialized web state. |
| M43 | P2 / C | Original dumps write and later require the exact addresses of their global memory regions. On this workspace's position-independent build with address randomization, restarting a dump in a different process can fail even with the same executable. A same-process restart can succeed, but the dump does not contain the C library's `rand` state, so it does not rewind the random stream. Seeded web saves instead store their own random state and are designed to round-trip across browser sessions. This expands the format distinction in M11; outcomes depend on platform, build and launch configuration. | [dumpgame.c:59](../debian-source/bsdgames-2.17/trek/dumpgame.c#L59), [dumpgame.c:97](../debian-source/bsdgames-2.17/trek/dumpgame.c#L97), [dumpgame.c:164](../debian-source/bsdgames-2.17/trek/dumpgame.c#L164), [ranf.c:45](../debian-source/bsdgames-2.17/trek/ranf.c#L45), [game.ts:363](src/game.ts#L363), [save.ts:154](src/save.ts#L154). Test a C save/restart both within one process and across fresh PIE/ASLR processes, observing addresses and RNG draws; compare seeded web save/load and the next random-dependent command. Do not promise binary dump interoperability or assume that a restored C mission repeats a random sequence. |
| M44 | P2 / C | For long impossible games, the C initial Klingon-count expression can exceed 127 before assignment to plain `char`. On the audited signed-`char` build this is an out-of-range floating-to-integer conversion, so its C behavior is undefined; the subsequent fallback cannot make the earlier conversion defined. The web deliberately wraps the truncated count as an 8-bit signed value and then applies its minimum, deterministically producing 120 in that range. On a platform with unsigned plain `char`, the C behavior can differ again. | [setup.c:122](../debian-source/bsdgames-2.17/trek/setup.c#L122), [trek.h:280](../debian-source/bsdgames-2.17/trek/trek.h#L280), [trek.h:311](../debian-source/bsdgames-2.17/trek/trek.h#L311), [game.ts:273](src/game.ts#L273), [game.test.ts:81](test/game.test.ts#L81). Test the boundaries around a generated value of 128, including the actual discrete C RNG values, under signed and unsigned `char`; use an instrumented C process to identify the invalid conversion. Keep the web's deterministic fallback unless a different compatibility policy is chosen. |
| M45 | P1 / C | C sorts Klingons by `sqrt(dx*dx + dy*dy)` and preserves the existing order when distances compare equal. Web sorts by `Math.hypot(dx, dy)`. On the audited Node runtime, equally distant offsets `(2,9)` and `(6,7)` produce slightly different `hypot` results, so web reverses an initial `(2,9), (6,7)` order that C preserves. This changes automatic phaser allocation, attack/movement iteration and which enemy a given random surrender index selects. The precise floating results are runtime-dependent. | [compkl.c:67](../debian-source/bsdgames-2.17/trek/compkl.c#L67), [compkl.c:100](../debian-source/bsdgames-2.17/trek/compkl.c#L100), [game.ts:232](src/game.ts#L232), [game.ts:1660](src/game.ts#L1660), [game.ts:1702](src/game.ts#L1702). Initialize the ship at `0,0` with enemies inserted at `2,9` then `6,7`; assert original and web ordering and compare one automatic-phaser or capture action. A classic comparator can use the original squared-distance/square-root calculation and stable tie behavior, with regression cases for equal ranges. |
| M46 | P1 / C | If an ordinary nova triggers a neighboring star's nonfatal supernova, the C outer `nova` loop continues over its stale local sector map after the recursive call returns. A surviving map symbol for a Klingon already counted as destroyed by the supernova can be killed a second time: the local quadrant count becomes negative, global count and kill credit change again, and the game can win prematurely. Further stale objects can also be processed. Web stops the outer chain when the quadrant becomes supernova, preventing the duplicate processing. This is separate from the stale map affecting emergency escape in M29. | [nova.c:86](../debian-source/bsdgames-2.17/trek/nova.c#L86), [nova.c:109](../debian-source/bsdgames-2.17/trek/nova.c#L109), [snova.c:140](../debian-source/bsdgames-2.17/trek/snova.c#L140), [kill.c:58](../debian-source/bsdgames-2.17/trek/kill.c#L58), [game.ts:1038](src/game.ts#L1038). Place ordinary stars at `5,5` and `4,4`, a local Klingon at `4,5`, two more Klingons elsewhere and the ship safely distant; force a nova at `5,5` followed by a supernova at `4,4`. Compare counts, credit, win timing and map after returning. Retain the web's coherent counts rather than copying the original corruption unless explicitly requested. |
| M47 | P2 / C | If a C mission ends via `longjmp` while a periodic rest-attack event is still scheduled, the next mission's `setup` clears event slots but does not clear the `E_ATTACK` pointer. If that slot is reused for a repair before a later positive-time action, the unconditional rest-attack cleanup in `events` unschedules the repair instead. The device becomes functional without its normal repair; the stale attack pointer can persist. Web missions use fresh state and do not share this pointer. | [events.c:86](../debian-source/bsdgames-2.17/trek/events.c#L86), [events.c:453](../debian-source/bsdgames-2.17/trek/events.c#L453), [setup.c:211](../debian-source/bsdgames-2.17/trek/setup.c#L211), [main.c:240](../debian-source/bsdgames-2.17/trek/main.c#L240), [damaged.c:51](../debian-source/bsdgames-2.17/trek/damaged.c#L51), [game.ts:1320](src/game.ts#L1320). Lose during a rest with a pending periodic attack, start another game in the same process, reuse that slot for a future repair and advance time without reaching its date; assert whether the repair disappears. Preserve independent web mission state rather than copying the stale pointer. |
| M48 | P1 / C | On entering a quadrant that had already undergone supernova, C `initquad` returns without clearing the previous quadrant's sector map or Klingon list. The movement caller writes the ship into that stale map, and later emergency override can encounter its old obstacles; intervening events can also observe the stale enemy state. Web instead initializes an empty destination map and enemy list. M29 covers a different route to a stale map: a supernova occurring locally while the ship is already there. | [initquad.c:69](../debian-source/bsdgames-2.17/trek/initquad.c#L69), [move.c:192](../debian-source/bsdgames-2.17/trek/move.c#L192), [autover.c:66](../debian-source/bsdgames-2.17/trek/autover.c#L66), [game.ts:2013](src/game.ts#L2013), [game.ts:2118](src/game.ts#L2118). Enter an already-destroyed adjacent quadrant from a map with a star on the forced override route; compare the map, attack/event state, and escape outcome. Treat the C stale-map behavior as a compatibility decision and keep safe destroyed-quadrant/save invariants by default. |
| M49 | P3 / C | On the audited C build, terminal end-of-file at the initial prompt makes `testnl` repeatedly read EOF instead of returning or exiting; `skiptonl` has a similar EOF loop. Some direct `scanf` EOF branches do exit, so behavior depends on where EOF occurs. The web has no terminal input stream and does not reproduce this hang. | [cgetc.c:44](../debian-source/bsdgames-2.17/trek/cgetc.c#L44), [getpar.c:238](../debian-source/bsdgames-2.17/trek/getpar.c#L238), [getpar.c:258](../debian-source/bsdgames-2.17/trek/getpar.c#L258), [game.ts:2196](src/game.ts#L2196). Run the original with empty standard input under a timeout, then test EOF at numeric, keyword and between-command prompts separately; do not introduce a browser-side hang to emulate it. |
| M50 | P2 / C | A manual-phaser retry after an excessive allocation retains previously entered bank settings: C initializes the banks before the retry loop, not at each retry. If the retry ends immediately with zero, an earlier accepted bank still fires, even though no bank was entered on that retry. This is separate from the excessive-energy deduction in M21 and zero-bank retaliation in M20. Web validates one complete bank list and does not retain an earlier rejected attempt. | [phaser.c:150](../debian-source/bsdgames-2.17/trek/phaser.c#L150), [phaser.c:171](../debian-source/bsdgames-2.17/trek/phaser.c#L171), [phaser.c:306](../debian-source/bsdgames-2.17/trek/phaser.c#L306), [game.ts:1763](src/game.ts#L1763). With energy 100, enter bank 0 as 30 units, course 90, spread 0; enter 80 for bank 1; then enter zero for bank 0 on retry. Assert the original's earlier bank fires and energy is -10, and compare the web's atomic rejection. Preserve the web's safer input behavior unless a classic profile deliberately includes this C bug. |
| M51 | P2 / C | Web treats an explicit `no` after a rest or navigation command as unconditional cancellation, even when no risk warning would occur. C only reads a yes/no answer if the relevant threshold triggers; otherwise a trailing `no` is ignored when the command line is discarded, and the action proceeds. If both navigation warnings trigger, C may ask twice whereas web's `yes` preconfirms both. | [rest.c:63](../debian-source/bsdgames-2.17/trek/rest.c#L63), [warp.c:103](../debian-source/bsdgames-2.17/trek/warp.c#L103), [impulse.c:68](../debian-source/bsdgames-2.17/trek/impulse.c#L68), [play.c:105](../debian-source/bsdgames-2.17/trek/play.c#L105), [game.ts:2269](src/game.ts#L2269), [game.ts:2309](src/game.ts#L2309). With eight stardates left, compare `rest 0.1 no`: C schedules a 0.1-stardate non-free rest, while web cancels. Repeat for navigation below/above each warning threshold and for both warnings together; choose whether explicit web cancellation or classic conditional prompts are desired. |
| M52 | P1 / C | C retains each Klingon's `dist` and `avgdist` after post-attack movement. On a subsequent non-movement action, or a later periodic attack during the same rest, pre-attack movement uses that saved average, which may differ from the current distance. Web reconstructs each attack's initial distance from current coordinates, discarding the previous attack's average. This general history difference is distinct from the help/abandonment landing in M39 and the newborn slot in M42. It can change movement and subsequent hits on ordinary consecutive attacks. | [klmove.c:95](../debian-source/bsdgames-2.17/trek/klmove.c#L95), [compkl.c:77](../debian-source/bsdgames-2.17/trek/compkl.c#L77), [attack.c:90](../debian-source/bsdgames-2.17/trek/attack.c#L90), [game.ts:1430](src/game.ts#L1430), [game.ts:1514](src/game.ts#L1514). With ship `5,5`, enemy `5,1`, current distance 4 and saved average 3, force the same pre-attack draws and compare movement; also build a complete preceding after-attack move to establish reachability, and compare consecutive non-movement actions and rest attacks. A compatibility implementation needs persistent per-enemy distance history and a save-migration policy. |
| M53 | P1 / C | A scheduled local supernova can select a nonexistent sector in C. If the star-selection draw is zero and row 0 contains no stars, the outer search exits after that empty row because `n <= 0`, leaving the coordinates at `0,10`. C tests those coordinates for fatal proximity; for a ship at `0,9` this incorrectly causes immediate supernova loss even if the actual star is distant. Web continues until it finds a real star, so its alert and survival outcome differ. | [snova.c:94](../debian-source/bsdgames-2.17/trek/snova.c#L94), [game.ts:1143](src/game.ts#L1143). Force a local scheduled supernova with a sole star at `5,5`, ship at `0,9`, and selection draw zero; assert original alert `0,10` and loss versus web alert `5,5` and its subsequent override path. Also cover a star in row 0 and positive selection draws. Preserve real-coordinate validation unless original bug compatibility is explicitly selected. |
| M54 | P2 / C | The C computer computes course distance as `sqrt(dx*dx + dy*dy)`; web uses `Math.hypot`. Their last-bit differences can change the integer energy charged by a computer-directed move, even when both display the same three-decimal distance and arrive at the same sector. On the audited runtime, moving from `0,0/0,0` to `6,6/0,3` at warp 5 with shields up and 5000 energy leaves C with 2825 energy and web with 2824. This is separate from enemy ordering in M45. | [computer.c:328](../debian-source/bsdgames-2.17/trek/computer.c#L328), [warp.c:143](../debian-source/bsdgames-2.17/trek/warp.c#L143), [game.ts:494](src/game.ts#L494), [game.ts:2031](src/game.ts#L2031). Use impossible difficulty (zero energy regeneration), clear the path and destination, delay other events, and compare the distance, destination, charged energy and resulting state. Test values around integer-energy boundaries; preserve the existing web seed/save format if adopting original arithmetic. |
| M55 | P2 / C | C dumps contain actual addresses of global areas and reject a restore unless the addresses match the current process. The audited executable is position-independent; under address randomization, restarting a dump in a fresh process can fail even though restarting it in the process that created it succeeds. Web JSON saves are not tied to process addresses. This is a platform/build-dependent limitation of the original dump, not a requirement to weaken web validation. | [dumpgame.c:58](../debian-source/bsdgames-2.17/trek/dumpgame.c#L58), [dumpgame.c:91](../debian-source/bsdgames-2.17/trek/dumpgame.c#L91), [dumpgame.c:145](../debian-source/bsdgames-2.17/trek/dumpgame.c#L145), [save.ts:153](src/save.ts#L153). With an isolated working directory, dump and restart within one process, then attempt the same dump in a separate ASLR-enabled PIE process. Also test a non-PIE build and do not assume address reuse or failure is universal. |
| M56 | P2 / C | Original dumps do not include the C library's `rand` state, and the restart branch returns from setup without reseeding it. Restoring a dump therefore retains whatever RNG state the process has reached, rather than rewinding its random stream to the save point. For a seeded web mission, the JSON includes `randomState`, so loading rewinds that stream. This remains different even apart from the generator and tournament-format differences in M08. | [dumpgame.c:58](../debian-source/bsdgames-2.17/trek/dumpgame.c#L58), [setup.c:99](../debian-source/bsdgames-2.17/trek/setup.c#L99), [ranf.c:45](../debian-source/bsdgames-2.17/trek/ranf.c#L45), [game.ts:363](src/game.ts#L363), [save.ts:153](src/save.ts#L153). In one original process, dump a tournament mission, consume controlled random draws, restart the dump, and compare subsequent draws with a run without the intervening consumption. Separately round-trip a seeded web mission and verify its next draw resumes at the saved point. A full matched transcript remains to be demonstrated. |

| M57 | P2 / C | Abandonment writes rejected landing coordinates directly into `Ship.sectx` and `Ship.secty`. If all five attempts fail and the last leaves a coordinate out of range, the next iteration calls `initquad(1)` with that position and writes outside `Sect`; the subsequent clearing of that position is also invalid. For example, a base on row 0 and five row-offset draws of -1 leave `sectx == -1`. This is undefined C behavior, distinct from the retry and fallback difference M09. The web keeps the position valid when regenerating. | [abandon.c:143](../debian-source/bsdgames-2.17/trek/abandon.c#L143), [initquad.c:90](../debian-source/bsdgames-2.17/trek/initquad.c#L90), [game.ts:698](src/game.ts#L698). An isolated bounds-instrumented harness ran original `abandon` with a stubbed first initialization setting a row-0 base and controlled -1 row offsets. Its second initialization received `-1,5`, and original `initquad` reported index -1 out of bounds. This did not reproduce a whole mission or compare a web command; ordinary-play frequency remains unestablished. Test the web's bounded retry and preserve its valid-coordinate invariant rather than emulating undefined behavior. |
| M58 | P2 / C | On a new game in the same process, C `setup` does not reset `Move.shldchg` before its opening attack. If the preceding game ended during a shield change, the new ship starts with shields up but the opening attack still treats them as changing, consumes an extra random draw for shield effectiveness and reduces it to 25–75%. Web's optional opening attack explicitly passes `false` for that flag and a new mission has no prior move state. This cross-game effect is separate from the opening-attack default M01. | [shield.c:141](../debian-source/bsdgames-2.17/trek/shield.c#L141), [play.c:102](../debian-source/bsdgames-2.17/trek/play.c#L102), [setup.c:308](../debian-source/bsdgames-2.17/trek/setup.c#L308), [attack.c:101](../debian-source/bsdgames-2.17/trek/attack.c#L101), [game.ts:351](src/game.ts#L351). An isolated C `attack` harness with stationary enemies and controlled 0.5 draws produced shield/energy `1048/5000` with the flag clear versus `1274/4774` with it set; the latter also triggered a casualty draw. Reproduce the full two-game sequence by ending after raising shields with insufficient energy and starting a hostile game, then compare a fresh process and web opening attack. Preserve independent web missions unless bug compatibility is explicitly chosen. |
| M59 | P2 / C | The computer's warp-cost estimate multiplies `(distance + 0.05)` by the warp factor three times in C; web first computes the cube with `** 3`. Floating-point association can change the integer estimate. On the audited runtime, distance `2.19` and warp `2.5` give C `35` units (`70` with shields) but web `34` (`68` with shields). This is an estimate difference, not by itself evidence that actual travel charges differ. | [computer.c:243](../debian-source/bsdgames-2.17/trek/computer.c#L243), [game.ts:568](src/game.ts#L568). A compiled C expression with those inputs produced 35, while `computer warpcost 2.19 2.5` produced 34 in the web engine. Add an exact numeric-output regression for that case and nearby thresholds; compare actual movement independently and do not assume the same floating-point result on every platform/compiler. |
| M60 | P2 / C | Actual warp travel can also charge a different integer energy amount because C caches `(warp * warp) * warp`, whereas web evaluates `warp ** 3`. On the audited runtimes, warp `5.0449`, requested distance `4.077171687971579`, shields up and 5000 energy yield 3953 in the original movement routines and 3952 in a controlled web move. This is separate from the computer-distance rounding in M54 and the estimate-only difference in M59. | [setwarp.c:73](../debian-source/bsdgames-2.17/trek/setwarp.c#L73), [warp.c:139](../debian-source/bsdgames-2.17/trek/warp.c#L139), [game.ts:2022](src/game.ts#L2022), [game.ts:2050](src/game.ts#L2050). Compare a clear, cross-quadrant manual move at impossible difficulty with no intervening events or enemies; assert destination and energy, then test nearby factors and integer-charge boundaries. The C harness stubs destination initialization and does not run the full command/event loop; floating behavior may vary by runtime and compiler. |
| M61 | P3 / C | Additional damage to an already-damaged device is rescheduled in C as `now + (oldDate - now + duration)`; web adds the duration directly to `oldDate`. Floating-point association can leave the repair at a different representable date. With `now = 2000`, an existing docked torpedo repair at `2030.7518248175184`, and misfire deviation 13 with duration draw `45/32767`, the original torpedo routine produces `2032.0536101503226` and the web torpedo command produces `2032.0536101503228`. A separate synthetic rest ending at the latter date completes C's earlier repair but leaves the web repair pending. Ordinary-play reachability of the starting repair date has not been demonstrated. | [damage.c:83](../debian-source/bsdgames-2.17/trek/damage.c#L83), [schedule.c:98](../debian-source/bsdgames-2.17/trek/schedule.c#L98), [torped.c:243](../debian-source/bsdgames-2.17/trek/torped.c#L243), [game.ts:777](src/game.ts#L777). [torpedo.test.mjs](test/parity/torpedo.test.mjs) forces the same mixed draw stream through original `torped` and the web command; [repairs.test.mjs](test/parity/repairs.test.mjs) separately checks the resulting endpoint. Parser and retaliation are stubbed; the two scenarios are not a continuous game. Results depend on floating-point evaluation. |
| M62 | P2 / C | Cross-quadrant destination arithmetic has different floating-point association: C forms `xn = 10 * (time * speed) * bigger` and then multiplies it by the normalized direction; web multiplies the direction, 10, requested distance and `bigger` left-to-right. Near a rounding boundary this can change the arrival sector. At warp 5, from `6,1/0,0`, course `6`, distance `3.3483702855390436`, the original movement routine gives `2,1/7,3`, while a controlled web move arrives at `2,1/7,4`. | [move.c:129](../debian-source/bsdgames-2.17/trek/move.c#L129), [move.c:163](../debian-source/bsdgames-2.17/trek/move.c#L163), [game.ts:1970](src/game.ts#L1970). Compare those inputs on a clear path with no hostile departure or intervening event, then test values immediately around half-sector boundaries in both axes. The C harness stubs destination initialization and does not run a full original command; results may depend on the C library and runtime. Independently, the audited C and JavaScript trigonometric functions produced different last bits for 27 of 361 legal integer courses, so matched expressions alone do not guarantee cross-runtime identity. |
| M63 | P2 / C | C's integer parameter parser uses decimal `scanf` and consumes the first following character in its terminator check, while web uses JavaScript `Number` on the complete token. In original `getcodi`, input `1e1 0.1` becomes course `1`, distance `1`, and `0x10 0.1` becomes course `0`, distance `10`; web interprets the respective courses as `10` and `16` and the distance as `0.1`. This is a concrete parameter-consumption difference beyond the general parser mismatch M10. | [getpar.c:51](../debian-source/bsdgames-2.17/trek/getpar.c#L51), [getpar.c:266](../debian-source/bsdgames-2.17/trek/getpar.c#L266), [getcodi.c:55](../debian-source/bsdgames-2.17/trek/getcodi.c#L55), [game.ts:2315](src/game.ts#L2315). With controlled empty maps and no events, compare those courses and a decimal `10 0.1` control, including resulting travel, warnings and leftover input. Keep the web's existing numeric grammar unless classic parsing is explicitly selected. |
| M64 | P2 / C | When a remote supernova and radio repair have exactly the same event date, the event order in M07 changes both the alert and chart. If the repair occupies the earlier C slot, C repairs first, reports the supernova and records chart value `1000`; with the opposite slots, it does not report it and leaves an unknown chart. In the controlled web rest without pending distress, the supernova precedes the tied radio repair, so the alert is omitted and the chart remains unknown regardless of C slot history. | [events.c:90](../debian-source/bsdgames-2.17/trek/events.c#L90), [snova.c:132](../debian-source/bsdgames-2.17/trek/snova.c#L132), [game.ts:1140](src/game.ts#L1140), [game.ts:1341](src/game.ts#L1341). Run a remote one-star/no-base supernova at the repair date inside a rest, with both original slot orders and an initially unknown chart. Compare radio output, repair, chart and resulting quadrant, then test pending distress and other equal-date events separately. |
| M65 | P2 / C | C restores dump areas directly into global state while checking the file; a later short read or address mismatch reports `cannot restart` without rolling back earlier writes, and even a partial read can change part of an area. In a controlled same-process truncated dump, a failed restart changed `Ship.distressed` from 0 to 1 and `Now.klings` from 8 to 27. Setup retries the length prompt after failure, and its normal new-game initialization does not reset `Ship.distressed` (M04), so a failed restart can influence a subsequent game. Web parses and validates a separate mission before replacing the current one. | [dumpgame.c:124](../debian-source/bsdgames-2.17/trek/dumpgame.c#L124), [dumpgame.c:160](../debian-source/bsdgames-2.17/trek/dumpgame.c#L160), [setup.c:95](../debian-source/bsdgames-2.17/trek/setup.c#L95), [App.vue:221](src/App.vue#L221). Test truncation after each dump region and within a region in an isolated same-process harness; confirm the normal new-game consequence in a full original transcript. Test that rejected web imports/loads preserve the existing mission; do not reproduce the original partial-restore hazard. |
| M66 | P3 / C | Original `testnl` discards `?` when it is already present before a newline, so a contextual help token supplied on the same line as the preceding command can be skipped instead of displaying the table. If a newline is already pending before the prompted input, the same `?` reaches `getcodpar` and prints the choices. Web handles its `?` and computer usage as complete commands rather than reproducing this stream-position-dependent behavior. | [getpar.c:125](../debian-source/bsdgames-2.17/trek/getpar.c#L125), [getpar.c:150](../debian-source/bsdgames-2.17/trek/getpar.c#L150), [getpar.c:235](../debian-source/bsdgames-2.17/trek/getpar.c#L235), [computer.c:126](../debian-source/bsdgames-2.17/trek/computer.c#L126), [game.ts:2207](src/game.ts#L2207). The original executable confirmed that `computer ?` followed by `chart` omits the list, whereas `computer` followed by a prompted `?` displays it; an isolated parser harness confirmed the newline distinction. Web `computer ?` returns its usage line immediately. Preserve accessible web help unless strict parser compatibility is chosen. |
| M67 | P3 / C | The original multiplies delivered captives by three in `int`, which can overflow before the result is added to the `long` total. On this 32-bit-`int` build, 715827882 captives give 2147483646 points; 715827883 invokes signed-overflow undefined behavior. The audited unsanitized executable printed −2147483647 at the latter value, whereas web printed 2147483649. Separately, web accepts and round-trips the safe-integer captive count 9007199254740991, but its multiplication displays 27021597764222972 instead of the exact 27021597764222973. These are synthetic extreme states, not established ordinary-play outcomes. | [score.c:99](../debian-source/bsdgames-2.17/trek/score.c#L99), [trek.h:271](../debian-source/bsdgames-2.17/trek/trek.h#L271), [game.ts:884](src/game.ts#L884), [save.ts:57](src/save.ts#L57). A sanitized original reported the signed overflow at 715827883; test the adjacent boundary and accepted large web saves, and decide whether to reject unsafe score arithmetic or calculate it exactly. Do not copy undefined C arithmetic. |
| M68 | P3 / C | Self-destruct uses each original Klingon's stored `dist`, whereas web recomputes distance from current coordinates. In a synthetic state with the ship at `4,5`, the last Klingon at `4,6` with power 250, and ship energy 10, an original stored distance of 0.8 kills the Klingon and wins; web uses distance 1 and loses. Original stored distances 1 and 2 both lose in the same setup. Stale original distance has not been shown reachable during ordinary play; normal distance recomputation is a separate operation. | [destruct.c:115](../debian-source/bsdgames-2.17/trek/destruct.c#L115), [compkl.c:67](../debian-source/bsdgames-2.17/trek/compkl.c#L67), [game.ts:923](src/game.ts#L923). Compare those boundary states with a controlled same-process original and web command; investigate whether valid gameplay or a restored dump can create the stale value before choosing a compatibility policy. |
| M69 | P3 / C | On the audited libc, the original floating reader accepts `nan`, and `getcodi` accepts it as a distance: both its `<= 0` and `> 15` checks are false for NaN. It rejects positive infinity as over the limit. Web rejects both non-finite values. The original parser was tested in isolation; effects of passing NaN into movement have not been established and may be unsafe or platform-dependent. | [getpar.c:80](../debian-source/bsdgames-2.17/trek/getpar.c#L80), [getcodi.c:62](../debian-source/bsdgames-2.17/trek/getcodi.c#L62), [game.ts:2315](src/game.ts#L2315). Test `90 nan` and `90 inf` against the original parameter helper and `move 90 nan`/`move 90 inf` against web; retain finite-value validation rather than emulating unsafe input. |
| M70 | P3 / C | With an already-overdue tractor event, original `move` can set a negative travel time and `warp` can add energy instead of consuming it. Web clamps the overdue interval to zero before adding the 0.005-stardate margin. An isolated synthetic state with date 3200, tractor date 3199.9, warp 5, course 90 and distance 0.3 produced C time about -0.095 and energy 5029 versus web time 0.005 and energy 4998. This web state violates live-save validation; ordinary-play reachability of the original state is unproved. | [move.c:121](../debian-source/bsdgames-2.17/trek/move.c#L121), [warp.c:138](../debian-source/bsdgames-2.17/trek/warp.c#L138), [game.ts:1922](src/game.ts#L1922), [save.ts:115](src/save.ts#L115). Original event processing was not called, and web `advanceTime` was stubbed; subsequent behavior was not compared. Preserve web input invariants rather than copying the C effect. |
| M71 | P3 / C | Movement removes the original ship marker before checking for collisions. If ramming the final Klingon wins, or a collision with a star or inhabited system loses, C leaves the old sector empty when `win` or `lose` exits to the replay loop. Web retains the marker at the starting sector in its persistent ended state. This is separate from failed rematerialization (M35). | [move.c:136](../debian-source/bsdgames-2.17/trek/move.c#L136), [ram.c:65](../debian-source/bsdgames-2.17/trek/ram.c#L65), [kill.c:81](../debian-source/bsdgames-2.17/trek/kill.c#L81), [game.ts:1985](src/game.ts#L1985), [save.ts:95](src/save.ts#L95). The controlled collision comparison below exercised both engines and actual original `win`/`lose` exits; preserve the web marker unless its ended-state save invariant is deliberately changed. |
| M72 | P1 / C | If a tractor event relocates the ship during a black-hole or barrier space warp, C initializes the tractor destination in `events`, then `move` initializes it again when `dumpme` returns. Web initializes the tractor destination only once. In controlled cases the C enemy ended at `8,8` after 13 draws, while web retained it at `1,1` after 11 draws; C also gave two red alerts versus one web alert, and, if shields were left down, two shield prompts versus one. This is distinct from M31's event-before-initialization ordering. | [events.c:174](../debian-source/bsdgames-2.17/trek/events.c#L174), [dumpme.c:89](../debian-source/bsdgames-2.17/trek/dumpme.c#L89), [move.c:215](../debian-source/bsdgames-2.17/trek/move.c#L215), [game.ts:1243](src/game.ts#L1243), [game.ts:2065](src/game.ts#L2065). [spacewarp.test.mjs](test/parity/spacewarp.test.mjs) forces a due tractor event and shared draws through the real original event and initialization routines; combat and original yes/no input are stubbed. Full gameplay reachability and later combat are not established. |
| M73 | P2 / C | Invalid weapon input can be reported before a preexisting guard in web, but not in C. Original manual phasers check docking, device damage, shields and cloak before reading bank parameters; web validates bank units, course and spread first. Original torpedoes check ammunition before reading a course or burst angle; web validates those values before reporting empty tubes. Both actions remain free in the controlled cases, but their feedback differs. | [phaser.c:115](../debian-source/bsdgames-2.17/trek/phaser.c#L115), [phaser.c:171](../debian-source/bsdgames-2.17/trek/phaser.c#L171), [torped.c:83](../debian-source/bsdgames-2.17/trek/torped.c#L83), [game.ts:1763](src/game.ts#L1763), [game.ts:1848](src/game.ts#L1848). [phaser.test.mjs](test/parity/phaser.test.mjs) checks all 15 nonempty guard combinations with invalid units, course or spread; [torpedo.test.mjs](test/parity/torpedo.test.mjs) checks zero ammunition with invalid courses and burst angle. C input and web retaliation are stubbed, and no full interactive transcript is implied. |

### Preserved quirks and other adaptations

* The Debian negative-time-portal code overwrites its snapshot with live state
  rather than restoring the snapshot. The port's no-rewind behavior should not
  automatically be classified as missing intended time travel. Verify all
  surrounding event and message effects independently:
  [warp.c](../debian-source/bsdgames-2.17/trek/warp.c),
  [game.ts](src/game.ts).
* Original rounding, biased supernova selection (which is only partially
  reproduced; see M53), Klingon movement, phaser spread, and inclusive/exclusive timing need tests against the C behavior,
  not against what the code comments seem to intend. In particular, manual
  phaser spread zero makes course irrelevant in the original formula; that
  alone is not evidence of a web bug.
* The web rejects non-finite, unrepresentable, or non-progressing inputs and
  invalid saves, offers manual aiming and accessible controls, and exposes
  additional status. These are additions, not automatically parity defects.
  Keep legacy fractional enemy-power saves working.

### Targeted reproduction evidence

* M27 reproduction: [reproduction-capacity.test.mjs](test/parity/reproduction-capacity.test.mjs)
  compares five synthetic, web-saveable missions with the original event
  dispatcher. When the source quadrant has 98 occupied sectors, both add a
  Klingon there; at 99, C adds it there while web selects an adjacent
  quadrant. With a nine-Klingon source, both choose the first neighbor at
  98 occupied sectors, but at 99 C still chooses it and web chooses the
  next. If all neighbors have 99 occupied sectors, C creates a Klingon in
  the first while web creates none: remaining time is approximately 8.905
  and 9.9 respectively. Each case uses one matching reschedule draw; the
  original reproduction branch emits no text and web reports only the rest.
  The web states serialize before and after the event. These are synthetic
  crowded states; ordinary-play reachability, later C quadrant entry, local
  reproduction and other random streams were not tested.
* M27 escape: the same retained test compares four isolated pre-attack
  movements, crossing destination occupancy 98/99 with working/damaged short
  scanners. C escapes in both cases; web escapes only at 98. With working
  scanners the chart and escape notices reflect the chosen movement; with
  damaged scanners both suppress those updates and messages. Each case uses
  four matched draws and begins and ends with a web-saveable state. This
  does not run the surrounding attack, later quadrant initialization or
  establish ordinary-play reachability.
* Score and promotion: a harness called the original `win` and `score` with
  controlled global state; a web command destroyed the last local Klingon.
  Across all six skills, 48 synthetic cases matched total score and promotion
  decision: scores 999 and 1000, collateral totals 99 and 100, a help call,
  a destroyed base, a destroyed inhabited system, and the replacement ship.
  The original promotion text named the next rank, including Commodore
  Emeritus at the top skill. The test deliberately set initial Klingon power
  to 8, which is not an ordinary mission setting, to reach exact boundaries;
  it does not demonstrate ordinary-play reachability or identical transcripts.
  See [win.c:72](../debian-source/bsdgames-2.17/trek/win.c#L72),
  [score.c:50](../debian-source/bsdgames-2.17/trek/score.c#L50), and
  [game.ts:896](src/game.ts#L896).
* M33 overflow: in a separate synthetic winning state with the same power
  and 400 delivered captives, help counts 127, 128, 255 and 256 produced
  C scores −10998, 14502, 1802 and 1702, versus web scores −10998,
  −11098, −23798 and −23898. On this signed-`char` build, C promoted at
  256 because the stored help count wrapped to zero; web did not. The C
  harness assigned these counts directly rather than completing hundreds of
  help actions, so play reachability remains unproved.
* M67: a controlled `score`/`win` harness compared 715827882 and 715827883
  delivered captives with the web score. At the second value, an instrumented
  build reported signed integer overflow in the original multiplication.
  Separately, the web validator accepted and round-tripped
  `Number.MAX_SAFE_INTEGER` delivered captives; the displayed captive term
  differed from a `BigInt` reference by one point. No full gameplay sequence
  producing either count was tested.
* M68 and authentication: an original harness used the built self-destruct,
  parser, kill, win and loss routines, with delays stubbed. For stored enemy
  distances 0.5 and 0.8 it won, while the web command lost using actual
  distance 1; at stored distances 1 and 2 both lost. In each original case
  the initial 20 crew remained recorded and 20 deaths were added; web
  recorded zero crew and 20 casualties (M23). A wrong original password
  aborted after the first countdown, and a damaged computer blocked the
  sequence before it began; web cancellation and computer-damage checks
  likewise left the tested ship and enemy state unchanged. This harness
  directly installed the stale distance and did not establish its
  ordinary-play reachability, replay flow or real-time countdown delays.
* Loss scoring: original `lose` was called for each of its 13 reason codes,
  and the web score was computed with the corresponding directly assigned
  loss state. Totals and killed-penalty presence matched in all cases:
  time omitted the penalty and the other twelve included it. This does not
  exercise all gameplay paths to those losses or compare full transcripts;
  the reason wording is mapped separately below.
* M64: a harness calling original `events.o`, `schedule.o`, `damaged.o` and
  `snova.o` forced a remote supernova and radio repair at stardate 2000.5
  during a rest ending at 2001. With repair in the earlier slot, C announced
  the supernova and set the chart to 1000; reversing slots suppressed the
  alert and left the chart at −1. A controlled web `rest 1` omitted the
  supernova alert and left the chart unknown. Both marked the target quadrant
  destroyed. C's attacks and distress cleanup were stubbed; neither scenario
  exercised pending distress or a full interactive command loop.
* M05/M07 distress tie: a harness using original `events.o`, `schedule.o`,
  `damaged.o`, `dumpssradio.o` and `systemname.o` scheduled radio repair
  and a new Talos IV distress at stardate 2000.5. With repair in the earlier
  slot, C emitted the distress and left it visible; reversing the slots left
  it hidden without a distress announcement. A controlled web `rest 1`
  issued the distress while the radio was damaged, then reported it after
  repair and marked it reported. Original attacks were stubbed; the web
  state was directly configured, so neither is a full mission transcript.
  The same harness also compared a starbase attack tied with radio repair:
  repair-first C announced the attack, whereas attack-first C left the
  destruction event hidden with no announcement. The web reported the
  attack after repair and marked it reported.
* M65: a harness called original `dumpgame.o` and `restartgame` in an isolated
  working directory, truncating a valid same-process dump two bytes into the
  `Now` data. `restartgame` returned failure and printed `cannot restart`,
  while the earlier `Ship` and partially read `Now` fields were already
  changed. The field values above describe this build and byte order; this
  test did not run the subsequent setup prompt or a browser import.
* M65 dump-region boundaries: a separate same-process harness filled the
  nine original dump regions with distinguishable byte patterns, then tried
  truncation at the beginning, halfway through and at the end of each data
  region, plus one corrupted address per region. In all 36 cases, completed
  regions and any partial current region had already been restored when
  validation stopped; a complete last region was the one successful
  truncation case. A trailing extra byte caused failure after all regions
  were overwritten, while the unmodified dump succeeded (38 cases total).
  This used synthetic memory, not playable missions; it does not establish
  subsequent behavior or cover every file-system failure. See
  [dumpgame.c:145](../debian-source/bsdgames-2.17/trek/dumpgame.c#L145).
* M07 repair ties: a harness calling built C `events.o`, `schedule.o` and
  `damaged.o` ran a one-stardate rest with two repairs due halfway through.
  All 91 distinct pairs among the 14 ordinary devices were run in both
  original slot orders (182 cases). C announced each pair in slot order;
  web `rest 1` used the same fixed device order regardless of those two
  original allocations. Both repairs completed at stardate 2001 in all
  cases. C's attack and radio-delivery behavior were stubbed; web had no
  local enemies or pending distress reports. This does not cover ties between
  repairs and other event types, interactions between repaired devices and
  attacks, or all post-repair state.
* Navigation grid: a harness calling built C `move.o` and `compkl.o`
  compared with web `move` commands on an empty synthetic map at warp 5
  for distances 0.001, 0.049, 0.05, 0.051, 0.1, 0.15, 0.5, 1 and 1.4142.
  All 324,900 combinations of those distances, legal integer course 0–360
  and starting sector matched in arrival quadrant/sector and elapsed time
  within `1e-10` stardates. C destination initialization, attacks and
  condition checks were stubbed; web events were delayed and enemies
  omitted. This does not cover obstacles, navigation damage, unsampled
  distances, warnings, energy, or full transcripts.
* Navigation stop grid: on an otherwise empty synthetic map, a second
  harness compared every integer course and each of the 99 possible star
  positions from ship sector `4,5`, at warp 5, distance 0.5 and shields up.
  All 35,739 cases matched web destination, final energy and elapsed time
  within `1e-10` stardates. The C harness called `move` and applied the
  original warp-charge expression; destination initialization, attacks and
  condition checks were stubbed. Web events were delayed and enemies
  omitted. This tests operational-computer avoidance, not ramming,
  damaged computers, other obstacles, distances or full output.
* Capture boundaries: an isolated built-C `capture.o` harness and controlled
  web commands used one enemy with power 250, ship energy 1000 and surrender
  threshold 3. Draw 2 surrendered and draw 3 refused. On surrender, a crew
  draw of 50 filled a 20-space brig or left 50 spaces in a 100-space brig;
  a draw of zero left a 20-space brig unchanged, and a full brig remained
  full after a draw of 50. C marked the action non-free
  with time 0.05; web advanced approximately 0.05 stardates. W14 documents
  the differing conditional messages. The C harness stubbed `killk` and
  did not run the event/attack loop; the web refusal also executed retaliation,
  so this is not a matched full transcript or random-stream comparison.
* Expanded capture comparison: [capture.test.mjs](test/parity/capture.test.mjs)
  runs 985 synthetic states through the original `capture`, `killk`, `win`
  and scoring routines and an instrumented web capture path. It covers cloak
  and radio guard combinations, zero through three local enemies, every
  selected index, four ship energies, draws on both sides of each applicable
  surrender threshold, six brig capacities and surviving-crew draws 0, 1
  and 199. It recorded 684 surrenders, 288 refusals and 72 final-enemy wins.
  Preconditions, conditional message branches, target removal, captive
  counts, selected state and random-draw counts matched in the tested cases,
  except that 162 successful captures produced tiny remaining-time
  differences (maximum `2.842170943040401e-14` stardates). For example,
  reducing four enemies to three with 100 stardates left gave C
  `133.33333333333334` and web `133.33333333333331` (M34).
  Web timed-action handling is replaced with a recording stub, and the
  original event/attack loop and terminal input cleanup are not run.
  These are not complete turn transcripts or proof of reachability.
* Isolated phaser comparison: [phaser.test.mjs](test/parity/phaser.test.mjs)
  runs 1,432 synthetic cases against original `phaser`, `killk`, `win` and
  scoring routines. It covers both modes, guard combinations, zero through
  three local enemies, one manual bank with four course/spread pairs and
  three additional two-, three- and six-bank configurations, five automatic
  and single-bank energy allocations, three shared random values and
  operational or damaged short-range scanners. The guard matrix also varies
  computer damage and the presence of a local enemy; 48 cases report different
  first guards when multiple failures coexist. Four automatic-mode cases
  with computer damage confirm that C prompts for and fires a supplied manual
  bank while web refuses the automatic command (M19). Apart from those
  explicitly compared differences, selected state, draw counts, bank and hit
  ordering, damage and coordinate visibility matched; 1,160 actions fired
  and 178 won. The 120 small remaining-time differences (maximum
  `5.684341886080802e-14` stardates) are M34. Input is stubbed, web
  retaliation is replaced with a recording stub and the C play loop is
  omitted. This does not cover all bank allocations or angles, input
  retries, no-mode scanner fallback, enemy distance histories or complete
  hostile turns. Another 45 guard/input cases show the feedback-priority
  difference in M73. Four additional zero/retry cases retain the M20/M21/M50
  comparisons: with 100 energy, an initial zero is non-free in C but rejected
  by web; entering 30 units then an excessive 80 and retrying with zero
  leaves C at -10 energy and fires the retained bank, while web rejects the
  list without spending energy. In two cases the harness subsequently calls
  original `attack` with enemy movement stubbed: the zero-bank action is
  attacked for 22 units, and the negative-energy retry is attacked and loses
  to the Klingon. Web performs no attack. Original event processing, full
  `play` loop and interactive input are not exercised.
* Isolated torpedo comparison: [torpedo.test.mjs](test/parity/torpedo.test.mjs)
  runs 1,785 synthetic cases through original `torped`, `damage`, `killk`,
  `killb`, `kills`, `win` and scoring routines and an instrumented web
  command. It compares all 361 integer courses from sector `5,5` on an
  otherwise empty map, plus single and burst shots against a black hole,
  Klingon, base and inhabited system; varying ammunition, shields, docking,
  cloak, tube damage, Klingon power and three repeated shared random values.
  The run recorded 1,860 printed trajectories, seven wins and 448 repair
  changes. Track coordinates as printed, impact and misfire categories,
  selected state and draw counts matched, with repair dates compared within
  `1e-10` stardates and no remaining-time rounding differences in these
  cases. Two additional low-ammunition cases confirmed the differing
  invalid-burst handling in M22; three zero-ammunition cases confirm M73.
  The original parser is stubbed, web
  retaliation is replaced with a recording stub and the C play loop is
  omitted; a stub aborts if an ordinary star is hit. All but one stream
  repeat one value per case; the mixed-stream case reproduces M61 in the
  original torpedo routine. These synthetic tests do not establish
  reachability or cover arbitrary mixed streams, star-triggered chains,
  docking next to the base being destroyed, event interactions or full
  transcripts.
* Equal-date repairs: [repairs.test.mjs](test/parity/repairs.test.mjs)
  runs 546 synthetic rests through original `events` and the web command.
  It covers every pair of the 14 ship devices, both original slot orders,
  and dates before, exactly at and after the action endpoint. The pending
  repairs, stardate, remaining time, life-support reserves and navigation
  recalibration agree within the stated test tolerances. Among the 182
  before-endpoint slot-order cases, 91 emitted repairs in a different
  order, reproducing M07; neither engine completes repairs at the ordinary
  rest endpoint in this fixture. Other event types, distress reports,
  attacks and interrupted rests are deliberately absent. A separate
  directly configured rest ends at the later M61 repair date and shows
  the original's earlier repair completing while the web repair remains
  pending; this is not a continuous replay of the preceding torpedo case.
* Radio repair and remote supernova: [supernova-tie.test.mjs](test/parity/supernova-tie.test.mjs)
  runs 12 synthetic cases through original `events`, `snova`, `damaged` and
  `schedule` and the web rest command. It varies the two event dates on
  either side of one another, at a tie and at the rest endpoint, with both
  C slot orders. When tied before the endpoint, the earlier radio slot
  makes C report and chart the remote supernova while web does neither;
  reversing C slots removes that difference (M64). Each executed C supernova
  consumes three draws, including rescheduling, while web consumes two
  because this fixture has no remaining stars. The C distress cleanup is
  stubbed and no distress, base, local enemy, attack or interrupted rest is
  present. These cases are not full transcripts or reachability evidence.
* M63: a harness calling built C `getpar.o`, `cgetc.o` and `getcodi.o`
  parsed `1e1 0.1` as `(1, 1)`, `0x10 0.1` as `(0, 10)`, and `10 0.1`
  as `(10, 0.1)`. Controlled web commands accepted all three and treated
  their course tokens as 10, 16 and 10 respectively, with distance 0.1.
  The original harness did not execute movement or the main input loop.
* Self-destruct boundary: a harness called built original `destruct.o`,
  `kill.o`, `win.o` and `score.o`, with the password and delay functions
  stubbed and loss intercepted. At energy 100 and enemy distance 5, enemy
  powers 399 and 400 were destroyed, and 401 survived; equivalent web
  commands matched. With one additional remote enemy both games lost; with
  the target as the last enemy both won at power 400. Each recorded 200
  casualties, but C retained 200 crew while web recorded zero (M23). This
  directly configured state does not establish stale-distance reachability or
  compare complete original loss transcripts.
* M62: a harness calling built C `move.o` and `compkl.o` reached `2,1/7,3`;
  a separately compiled calculation gave absolute target
  `26.699724371890234,13.499999999999998`. The web command
  `move 6 3.3483702855390436` from `6,1/0,0` arrived at `2,1/7,4`.
  The web state had directly configured empty quadrants and delayed events;
  the C harness stubbed destination initialization, attacks and condition
  checks and did not run the full command/event loop.
* M61: a harness called built C `damage.o`, `damaged.o` and `schedule.o`
  with an existing docked photon-tube repair and the misfire duration in the
  table, producing `2032.0536101503226`. A controlled web `torpedo 90 no`
  command produced `2032.0536101503228` after the same effective duration.
  The initial original harness called `damage` directly; the later
  [torpedo.test.mjs](test/parity/torpedo.test.mjs) comparison also runs
  `torped` with the same mixed draw stream. Both use directly configured
  states. The duration draw is an original `franf` value; reachability of
  the existing repair date through a normal mission remains unproved.
* M60: a harness calling built C `warp.o`, `move.o` and `compkl.o` reached
  `2,4/3,5` with 3953 energy. A controlled web `move 0 4.077171687971579`
  from `6,4/4,5` at warp 5.0449, with shields up and impossible difficulty,
  arrived there with 3952 energy. The web state was configured directly with
  empty quadrants and delayed events; the C harness stubbed destination
  initialization, attacks and condition checks, and did not run the event loop.
* W21: built C `score.o` and web `score` were given one kill at stardate
  2008 with a 2000 start. C printed a rate of `0.12` and web `0.13`; both
  displayed the same 50-point rate bonus and -688 total. The states were
  directly configured, not produced through a complete mission.
* M56: an isolated harness called built `dumpgame.o` after one `rand` draw,
  made two more draws, and restored the dump in the same process. The next
  draw was 907283241, not the saved-point next draw 708592740. A seeded web
  save restored before a `visual 0` action reproduced both its output and
  resulting random state. The original harness did not run full game commands.
* M55: on the audited PIE build, a scripted dump and restart in the same
  process resumed the saved mission; restarting a dump from a separate process
  printed `cannot restart`. This demonstrates the observed environment, not
  guaranteed behavior for every build or randomized address layout.
* M54: a harness computed the original computer-course formula and called
  built C `warp.o`, `move.o` and `compkl.o`; it reached `6,6/0,3` with 2825
  energy. A controlled web `computer move` reached the same destination with
  2824 energy at impossible difficulty. The C harness stubbed destination
  initialization and did not execute a full command/event loop; there were no
  intervening events or energy regeneration in the compared case.
* M53: a harness invoking built C `snova.o` with the quadrant, ship, sole
  star and draws described in the table emitted `supernova occuring at 0,10`
  and took the supernova-loss path. A controlled web `visual 0` command with
  the same local coordinates and selection draws reported `5,5`, escaped
  to another quadrant and did not lose. The C harness stopped at loss rather
  than executing a complete command cycle.
* M52: built C `klmove.o` and `compkl.o` with controlled draws moved an enemy
  from `5,1` to `5,2` when its current distance was 4 and saved average was
  3; changing only the saved average to 4 moved it to `5,3`. A web visual
  scan followed by its attack, at the same current coordinates and equivalent
  movement draws, moved it to `5,3`. A second harness sequence moved the
  enemy from `5,3` to `5,1` during the preceding post-attack movement,
  yielding that average of 3, then moved it to `5,2` in the next pre-attack
  phase. In a further 3,168 paired two-attack sequences using the real C
  attack and movement routines, all first-attack compared states matched but
  69 second-attack states or draw counts differed. For one example, put
  the novice ship at `5,5`, a 250-power Klingon at `0,3`, shields down and
  5,000 energy, and inject the LCG described below with seed 2345242951.
  After the first attack both have the Klingon at `5,3`, power 180 and ship
  energy 4,929; C retains current distance 2 and average distance
  approximately 3.69258. Before the second attack C's enemy escapes,
  leaving energy 4,929 after 12 total draws; web's enemy attacks before
  escaping, leaving energy 4,866 after 19 draws. The synthetic harness calls
  both attack routines directly and advances the date between them; it does
  not run two complete interactive command/event cycles.
* M51: an isolated call to built `rest.o` with the original parser, eight
  stardates remaining and `0.1 no` as input returned `Move.time = 0.1` and
  `Move.free = 0`. The web command returned cancellation and did not advance
  the stardate. The C harness did not execute the subsequent event loop.
* M50: a harness called built `phaser.o` and the original parser with no
  local enemies. The 30/80/zero input sequence printed a bank-0 firing and
  30 units expended on empty space, and returned energy -10 with
  `Move.free` zero. The harness did not run a subsequent attack or loss.
* M49: the built original executable with standard input closed failed to
  exit within a one-second external timeout. This reproduces the initial
  prompt path, not every possible EOF location.
* M48: an isolated call to built C `initquad.o` with a destroyed destination
  retained a star and one old enemy. A controlled web impulse entry into a
  destroyed quadrant cleared an old star before the damaged-warp override
  failed. These checks do not constitute a matched full C escape transcript.
* M15: a web mission with no local Klingons and an unhidden local base attack
  passed `serializeMission`/`parseMission`; `status` left its attack in
  place. An isolated original `checkcond.o`/`kill.o`/`schedule.o` harness
  with the corresponding local state nullified the C event. This compares
  the decisive cleanup paths, not a full terminal session.
* M47: a harness linked the built original `events.o`, `schedule.o`,
  `damaged.o` and globals. It simulated the setup reset after an interrupted
  rest, reused the previous attack slot for a warp repair, then advanced 0.1
  stardates. `damaged(WARP)` changed from true to false even though the
  repair was scheduled 10 stardates ahead. The harness modeled the reset;
  it did not drive two complete interactive missions.
* M46: a harness linked the built original `nova.o`, `snova.o`, `kill.o` and
  globals, with controlled `ranf` and unrelated dependencies stubbed. With
  three total Klingons and one local, the nested supernova followed by the
  outer loop left local count -1, global count 1 and kill credit 2. A
  controlled web torpedo command with the same star/enemy layout and safely
  distant ship left counts 0, 2 and credit 1 before its emergency-escape
  failure; the web and C ship positions and full command paths were not
  identical.
* M45: the built C `compkl.o` preserved the insertion order of enemies at
  `(2,9)` and `(6,7)` relative to a ship at `(0,0)`, with equal stored
  distances. The web comparator on Node 24.24.0 ordered `(6,7)` first because
  the two `Math.hypot` results differed in their last bits. A subsequent
  exhaustive two-enemy sector-grid check covered every ship position, every
  pair of distinct equally distant enemy sectors and both insertion orders:
  the original preserved all 24,968 orders, while web reordered 80 of them
  across 28 ship positions. This checks sorting, not complete attacks or
  configurations with more than two enemies.
* M44: an isolated harness reproduced the C setup assignment with long
  impossible settings and a 0.99 floating draw. GCC's floating-cast
  instrumentation reported that 146.16 is outside the range of `char` on
  this platform; the uninstrumented web test asserts its deterministic
  fallback. This does not establish a portable C result.
* M43: a position-independent harness linked the original dump code and global
  state. A dump written in one process failed address validation in a second
  process with a different global address. A separate same-process restart
  succeeded but the following `rand` call continued after two intervening
  draws instead of returning to the saved point. These are platform-specific
  harness observations; they do not prove failure on every C build.
* M42: a harness linked the original `compkl.o` with global state, initialized
  an existing enemy, then applied the reproduction branch's field assignments
  and distance-call expression. A newborn one sector away in a previously
  zeroed slot had current distance 1.0 and average distance 0.5. This
  reproduces the distance calculation, not the complete event and attack.
* M41: an isolated harness used the built C `computer.o`, `warp.o` and
  original input parser with a stubbed obstacle-free movement routine. Two
  semicolon-separated moves of 0.1 and 0.2 quadrants left `Move.time` at
  0.08 stardates and energy at 4962. A controlled web batch with matching
  warp, energy and endpoints advanced 0.12 stardates and ended at 4962
  energy. The harness demonstrates the batching and overwrite, not a full
  original movement or attack simulation.
* M38: an isolated harness linked the original `schedule.o`, `systemname.o`
  and global state. It freed slot 0 before converting a slot-1 distress to
  reproduction. Reproduction occupied slot 0; after a repair reused slot 1,
  the original `systemname` returned the repair's unrelated system index
  instead of the original distress name. The harness reproduces the relevant
  event transition, not a full interactive mission or system destruction.
  The retained [occupation-tie.test.mjs](test/parity/occupation-tie.test.mjs)
  additionally executes original `events`, `dumpssradio`, `schedule` and
  `kills`: after radio repair frees slot 0 and occupation reuses it, a phaser
  repair reuses the old distress slot. Original lookup reports `Deneb VII`
  instead of `Talos IV`; destroying the remote system cancels the repair and
  leaves reproduction active. An isolated web system-destruction call
  instead names `Talos IV`, removes its distress and retains the repair.
  The web ship was placed in the system's quadrant for this follow-up, and
  C used remote destruction; neither case is a complete gameplay replay.
* M20–M21: an isolated harness called the built Debian `phaser.o` and original
  input parser with healthy-device stubs and initial energy 100. Manual input
  of zero returned energy 100 with `Move.free = 0`; input of 101 followed by
  zero returned energy -1 with `Move.free = 0`. The attack itself was not
  called in this harness; its follow-up is established by `play.c`.
* M06: compiling original `schedule.c` with undefined-behavior sanitization and
  calling `schedule(E_KATSB | E_GHOST, ...)` reports index 66 outside the
  12-element `eventptr` array. The harness tests the scheduling call directly,
  not the full remote-supernova scenario.
* M20, M22–M24: controlled calls to the web `command` function confirmed zero
  manual-bank input leaves the game unchanged, a burst angle of 16 with two
  torpedoes is rejected, failed abandonment zeros crew, and destroying a
  starbase removes its pending attack.
* M24–M25: a separate harness used the built C `kill.o` and `checkcond.o`,
  controlled global state and stubs for unrelated functions. Killing an
  enemy changed a current chart value of 1001 to 901; destroying the base
  with another enemy remaining and running `checkcond` left its pending
  `E_KDESB` event allocated. This is not a full command transcript; the C
  comparisons for M22–M23 remain static.
* M33: a harness using the original `Game` definition and this platform's
  compiler observed a help count of -128 and a +12800 score contribution at
  the 128th call, and a count of zero at the 256th. It did not perform the
  rematerializations or run the original score and promotion routines.
* M32: a harness using the built C `ram.o`, replacement-ship state,
  controlled random values and a recording `damage` stub observed calls for
  both cloak and shuttle. It did not exercise the actual event scheduler.
* M36: an isolated call to the original built `move.o` with zero time returned
  zero time and set `Move.free` to zero; its unrelated dependencies were
  stubbed. A web `computer move` to the current sector returned the
  already-at-target message without changing a seeded mission. The full C
  computer/warp/attack sequence and high-warp risk were not run in that
  harness.
* The targeted web test selection for phasers, torpedoes, supernovas,
  distress, abandonment and opening attacks passed 61 tests. These check
  existing web behavior; they do not prove parity with C.
* A later selection for nova, supernova, distress and snapshot paths passed
  44 web tests. This includes the web's deliberate no-cleanup behavior for
  invalid commands, but does not compare those tests against C.
* A selection for phaser, warning, rest and distress paths passed 51 web
  tests. These confirm the port's current behavior, not transcript parity.

## Message and prompt differences

This section identifies **families**, conditions, and relevant implementations;
it is not a verified line-by-line inventory of every distinct wording
difference. The original source itself is the reference for exact text. Do not
replace a message based only on a paraphrase here. Compare values, omission,
ordering, whitespace, punctuation, numeric rounding, and side effects as well
as words. Original command prompts may occur between state changes; one
consolidated web response is not necessarily equivalent.

| ID | Original output or prompt branches to compare | Web mapping and known differences |
| --- | --- | --- |
| W01 | Startup banner, return prompt, skill/length selection, password, tournament code, briefing, initial red alert and scan. [main.c:225](../debian-source/bsdgames-2.17/trek/main.c#L225), [setup.c:95](../debian-source/bsdgames-2.17/trek/setup.c#L95), [initquad.c:84](../debian-source/bsdgames-2.17/trek/initquad.c#L84). | [App.vue](src/App.vue), [game.ts:351](src/game.ts#L351): browser form and consolidated briefing, additional seed/opening options, no terminal banner/password/tournament dialogue; opening scan/attack differ as M01 and M14. |
| W02 | Main command prompt, parameter and numeric retries, contextual `?`, invalid input, delimiters, yes/no choices. [play.c:109](../debian-source/bsdgames-2.17/trek/play.c#L109), [getpar.c](../debian-source/bsdgames-2.17/trek/getpar.c), [getcodi.c](../debian-source/bsdgames-2.17/trek/getcodi.c). | [game.ts:2196](src/game.ts#L2196): usage/error strings and a single command help response replace incremental prompts; token handling differs as M10. Vue controls and live notices add text without terminal equivalents. |
| W03 | Short scan: device failure/substitution, optional status question, quadrant and row/column headers, sector grid, side-by-side status and condition. [srscan.c:75](../debian-source/bsdgames-2.17/trek/srscan.c#L75), [check_out.c](../debian-source/bsdgames-2.17/trek/check_out.c). | [game.ts:387](src/game.ts#L387), [game.ts:419](src/game.ts#L419): status and map are separate; headings, alignment, coordinate headers and wording differ. Check the docked substitution message and each status/condition branch. |
| W04 | Long scan: scanner failure/substitution, edge blanks, row/column coordinates and framed cells. [lrscan.c](../debian-source/bsdgames-2.17/trek/lrscan.c). | [game.ts:434](src/game.ts#L434): compact rows use different separators and presentation. Compare supernova, uncharted, edge, current-quadrant, and docking output independently. |
| W05 | Visual scan: direction prompt, adjacent sectors and out-of-bounds markers; it does not check the short-range scanner device. [visual.c](../debian-source/bsdgames-2.17/trek/visual.c). | [game.ts:1642](src/game.ts#L1642): each result includes coordinates; black holes receive descriptive wording rather than only the original symbol. Compare all directions and edge cells. |
| W06 | Computer command prompt and chart, trajectory, course/move, score, weapon effectiveness, warp/impulse cost, distress list, device unavailable and base-substitute branches. [computer.c](../debian-source/bsdgames-2.17/trek/computer.c), [check_out.c](../debian-source/bsdgames-2.17/trek/check_out.c). | [game.ts:489](src/game.ts#L489), [game.ts:506](src/game.ts#L506), [game.ts:551](src/game.ts#L551), [game.ts:2134](src/game.ts#L2134), [game.ts:2265](src/game.ts#L2265): command syntax, labels, table formatting, cost text and validation differ. Compare each subcommand's empty, damaged, docked, invalid, and normal output; the web adds aiming/target shortcuts. |
| W07 | Damage report header, per-device names and flight/docked repair times, all-functional line, repair completion. [dcrept.c:77](../debian-source/bsdgames-2.17/trek/dcrept.c#L77), [events.c](../debian-source/bsdgames-2.17/trek/events.c). | [game.ts:808](src/game.ts#L808), [game.ts:1276](src/game.ts#L1276): prose replaces aligned columns; unavailable replacement-ship equipment is explicitly reported. Check all devices, dates and docked rounding. |
| W08 | Shield/cloak up/down prompts, already-set, damaged, docked, ship-without-cloak, and change notices. [shield.c](../debian-source/bsdgames-2.17/trek/shield.c), [out.c](../debian-source/bsdgames-2.17/trek/out.c). | [game.ts:826](src/game.ts#L826), [game.ts:838](src/game.ts#L838): explicit argument and single-line responses replace prompts and officer narration. Compare simultaneous failed preconditions and automatic entry prompt. |
| W09 | Set-warp prompt, invalid factor, high-speed warning; warp/impulse course and distance, energy/time confirmations, damaged engines, collisions, barrier, engine failure and space warp. [setwarp.c](../debian-source/bsdgames-2.17/trek/setwarp.c), [warp.c](../debian-source/bsdgames-2.17/trek/warp.c), [impulse.c](../debian-source/bsdgames-2.17/trek/impulse.c), [move.c](../debian-source/bsdgames-2.17/trek/move.c), [dumpme.c](../debian-source/bsdgames-2.17/trek/dumpme.c). | [game.ts:1889](src/game.ts#L1889), [game.ts:2300](src/game.ts#L2300): consolidated warnings ask for command resubmission; travel/collision phrasing, timing and numeric formatting differ. Compare every collision object and no/yes confirmation. |
| W10 | Ramming object, damaged ship, casualties, shields, and destroyed Klingon/base/system/star branches. [ram.c](../debian-source/bsdgames-2.17/trek/ram.c), [kill.c](../debian-source/bsdgames-2.17/trek/kill.c). | [game.ts:795](src/game.ts#L795), [game.ts:905](src/game.ts#L905), [game.ts:943](src/game.ts#L943): combined ship damage/casualty text and different destruction notices; see M13. |
| W11 | Klingon movement, attack date, each hit, source coordinate if scanners work, shield-absorption percentage only when nonzero, effective hit, critical damage, casualties, and base protection. [attack.c](../debian-source/bsdgames-2.17/trek/attack.c), [klmove.c](../debian-source/bsdgames-2.17/trek/klmove.c), [damage.c](../debian-source/bsdgames-2.17/trek/damage.c). | [game.ts:1430](src/game.ts#L1430), [game.ts:1514](src/game.ts#L1514): reports absorbed **units** rather than the C percentage and emits shield/effective details even when absorption is zero; officer narration, capitalization and bells differ. Test zero/nonzero absorption, hidden coordinates, critical device and casualty branches. |
| W12 | Phaser automatic/manual choice, computer failure fallback, bank prompts, invalid units/course/spread, no targets, firing, empty-space expenditure, hits, destruction and overkill. [phaser.c](../debian-source/bsdgames-2.17/trek/phaser.c). | [game.ts:1688](src/game.ts#L1688), [game.ts:1763](src/game.ts#L1763): arguments replace bank dialogue and individual messages are rewritten; inspect M19. Include scan-damaged hit coordinates, zero spread and multiple banks in transcript tests. |
| W13 | Torpedo course, burst question/angle, ammunition, device/shield/cloak errors, each track and impact, base/system/star/Klingon/black-hole results. [torped.c](../debian-source/bsdgames-2.17/trek/torped.c), [nova.c](../debian-source/bsdgames-2.17/trek/nova.c), [snova.c](../debian-source/bsdgames-2.17/trek/snova.c). | [game.ts:1780](src/game.ts#L1780), [game.ts:1848](src/game.ts#L1848), [game.ts:987](src/game.ts#L987), [game.ts:1125](src/game.ts#L1125): parameterized web command and rewritten track/impact/nova reports. Exercise single and burst shots against each object and map edge. |
| W14 | Capture: cloak/radio failure, no target, selection, surrender response, brig capacity and captive count. Capture does not require the computer. [capture.c](../debian-source/bsdgames-2.17/trek/capture.c). | [game.ts:1660](src/game.ts#L1660): consolidated messages and optional entry-shield choice differ. Compare refused, successful, full brig and last-enemy outcomes. |
| W15 | Dock/undock success and failure, supplies and distress reception, starbase help response and rematerialization attempts, abandonment outcomes. [dock.c](../debian-source/bsdgames-2.17/trek/dock.c), [help.c](../debian-source/bsdgames-2.17/trek/help.c), [abandon.c](../debian-source/bsdgames-2.17/trek/abandon.c). | [game.ts:575](src/game.ts#L575), [game.ts:628](src/game.ts#L628), [game.ts:678](src/game.ts#L678): shorter success/failure messages and different report batching; compare each attempt, absent bases, shuttle/transporter, captives and replacement ship. |
| W16 | Rest duration, high-time warning/confirmation, periodic attacks, new base/system distress and cancellation question, repair completion and tractor interruption. [rest.c](../debian-source/bsdgames-2.17/trek/rest.c), [events.c](../debian-source/bsdgames-2.17/trek/events.c), [dumpssradio.c](../debian-source/bsdgames-2.17/trek/dumpssradio.c). | [game.ts:1581](src/game.ts#L1581): reports elapsed time and uses preselected options; C asks during execution. Compare ordering and radio-repair branches, including original hidden-event bug M05. |
| W17 | Scheduled supernova, tractor beam, base attack/destruction, system distress/enslavement/reproduction, delayed/ghost radio notices, snapshots and repair announcements. [events.c](../debian-source/bsdgames-2.17/trek/events.c), [dumpssradio.c](../debian-source/bsdgames-2.17/trek/dumpssradio.c), [kill.c](../debian-source/bsdgames-2.17/trek/kill.c). | [game.ts:597](src/game.ts#L597), [game.ts:1059](src/game.ts#L1059), [game.ts:1125](src/game.ts#L1125), [game.ts:1199](src/game.ts#L1199), [game.ts:1314](src/game.ts#L1314): wording and ordering differ; hidden-report behavior differs as M05–M06. Include off-quadrant versus local and radio working/damaged/docked cases. |
| W18 | Self-destruct password, rejection, countdown and consequences; termination, another-game prompt and dump/restore errors. [destruct.c](../debian-source/bsdgames-2.17/trek/destruct.c), [main.c](../debian-source/bsdgames-2.17/trek/main.c), [dumpgame.c](../debian-source/bsdgames-2.17/trek/dumpgame.c). | [game.ts:923](src/game.ts#L923), [game.ts:2196](src/game.ts#L2196), [App.vue](src/App.vue), [save.ts](src/save.ts): password/countdown and another-game dialogue are absent; confirmations and browser import/export feedback are additions. |
| W19 | Win/promotion, each loss reason, score categories, bonuses, penalties and total. Loss reasons include string-table output not found by a search for `printf` alone. [win.c](../debian-source/bsdgames-2.17/trek/win.c), [lose.c](../debian-source/bsdgames-2.17/trek/lose.c), [score.c](../debian-source/bsdgames-2.17/trek/score.c). | [game.ts:848](src/game.ts#L848), [game.ts:866](src/game.ts#L866), [game.ts:894](src/game.ts#L894): condensed loss/promotion messages and colon-separated score lines differ from original terminal narration/table. Compare all loss enum values, zero/nonzero score categories, self-destruct and promotion thresholds. |
| W20 | Automatic supernova escape and loss, including red-alert/override text and move messages. [autover.c](../debian-source/bsdgames-2.17/trek/autover.c), [checkcond.c](../debian-source/bsdgames-2.17/trek/checkcond.c). | [game.ts:2118](src/game.ts#L2118): rewritten override notice and potentially nested travel output. Test working/damaged engines, no energy, successful escape and failed escape. |
| W21 | Two-decimal score rates and other numeric fields use C `printf` rounding. On the audited libc, the exact midpoint `0.125` displays as `0.12`; JavaScript `toFixed(2)` displays `0.13`. Both calculate the same 50-point kill-rate bonus for one kill over eight stardates. This is a formatting difference even when the precision is the same. | [score.c:62](../debian-source/bsdgames-2.17/trek/score.c#L62), [srscan.c:132](../debian-source/bsdgames-2.17/trek/srscan.c#L132), [game.ts:866](src/game.ts#L866). Compare exact binary midpoints, nearby values and positive/negative fields on the target libc; keep numeric scoring separate from its displayed rounding. |
| W22 | For each repair estimate, C adds `0.005` before formatting to two decimals. On the audited build, an undocked device with exactly 0.5 stardates remaining displays `0.51` in flight and `0.26` docked. | Web displays `0.50` and `0.25` for the same dates; very small positive values can instead appear as `<0.01`. This is separate from the actual repair-date arithmetic in M61. See [dcrept.c:98](../debian-source/bsdgames-2.17/trek/dcrept.c#L98) and [game.ts:808](src/game.ts#L808). |

### Branch-level message deltas

These are concrete differences within the families above; source links provide
the exact wording. Every row should become an independent transcript case
unless the chosen product profile explicitly accepts the difference.

| Branch | Difference and port location |
| --- | --- |
| Damaged device used while docked | C first reports the damaged device and then its starbase substitute; web scan, computer and torpedo paths report only the substitute. [check_out.c:62](../debian-source/bsdgames-2.17/trek/check_out.c#L62), [game.ts:419](src/game.ts#L419), [game.ts:1848](src/game.ts#L1848), [game.ts:2164](src/game.ts#L2164). |
| Damaged device used undocked | C's shared `out` identifies the device and officer; web has device-specific, shorter failure messages. Some actions check conditions in a different order, so compare combinations as well as wording. [out.c:45](../debian-source/bsdgames-2.17/trek/out.c#L45), [game.ts:2196](src/game.ts#L2196). |
| Successful docking | C's successful `dock` has no generic docking-success line, although it can replay radio messages; web emits a replenishment/shields line before delayed reports. [dock.c:100](../debian-source/bsdgames-2.17/trek/dock.c#L100), [game.ts:575](src/game.ts#L575). |
| Successful undocking | C changes condition silently before the normal attack loop; web emits an undocking message followed by any attack. [dock.c:135](../debian-source/bsdgames-2.17/trek/dock.c#L135), [game.ts:2240](src/game.ts#L2240). |
| Docking and help failures | Already docked, not adjacent, radio unavailable and no responding base have distinct original officer-attributed responses; web uses concise state or device explanations. [dock.c:67](../debian-source/bsdgames-2.17/trek/dock.c#L67), [help.c:79](../debian-source/bsdgames-2.17/trek/help.c#L79), [game.ts:575](src/game.ts#L575), [game.ts:628](src/game.ts#L628). |
| Rematerialization | C narrates the ordinal attempt and success or failure as separate terminal activity with delays. Web prefixes a numbered attempt, adds a response line, and joins the messages; final loss uses the web loss report. [help.c:129](../debian-source/bsdgames-2.17/trek/help.c#L129), [game.ts:628](src/game.ts#L628). |
| Abandonment | Original officers/crew fate and replacement-ship narration differ from web's shorter escape, crew and assignment messages. In capture failure there is no replacement-ship message in either path. [abandon.c:89](../debian-source/bsdgames-2.17/trek/abandon.c#L89), [game.ts:678](src/game.ts#L678). |
| Hostile entry | C announces red condition before its possible interactive shields question. Web adds punctuation and, if preselected, a separate raise-success or equipment-failure notice instead of the question. [initquad.c:79](../debian-source/bsdgames-2.17/trek/initquad.c#L79), [game.ts:1231](src/game.ts#L1231). |
| Shield/cloak no-op | C can ask whether to toggle the current setting or report that an explicitly requested setting is already in effect. Web requires an up/down argument and reports its current-state result directly. [shield.c:110](../debian-source/bsdgames-2.17/trek/shield.c#L110), [game.ts:826](src/game.ts#L826). |
| Shield/cloak successful change | C changes the requested setting without a success announcement; the following enemy attack may be the next output. Web first emits `Shields raised.`, `Shields lowered.`, `Cloaking device raised.`, or `Cloaking device lowered.` Test all four with and without an ensuing attack, and test the optional entry-shield prompt separately. [shield.c:138](../debian-source/bsdgames-2.17/trek/shield.c#L138), [game.ts:826](src/game.ts#L826). |
| Warp/impulse risk | C asks separately about energy and time, and impulse includes additional acknowledgments after accepted warnings. Web combines applicable risk percentages into one warning requiring a reissued command or preselected confirmation. [warp.c:103](../debian-source/bsdgames-2.17/trek/warp.c#L103), [impulse.c:69](../debian-source/bsdgames-2.17/trek/impulse.c#L69), [game.ts:1906](src/game.ts#L1906). |
| Warp setting and course validation | C silently cancels a negative warp factor, prints separate minimum/maximum messages for other out-of-range values, and prints only a high-warp warning on successful setting. Web emits a range/usage error or a success line, adding its warning above six. C's course/distance helper silently returns for values outside its range; web explains both limits. [setwarp.c:59](../debian-source/bsdgames-2.17/trek/setwarp.c#L59), [getcodi.c:60](../debian-source/bsdgames-2.17/trek/getcodi.c#L60), [game.ts:1893](src/game.ts#L1893), [game.ts:2299](src/game.ts#L2299). |
| Excessive warp | C emits a multi-stage warning before testing whether equilibrium is restored, followed by separate positive/negative portal, hull failure, or system-damage text. Web omits the pre-test sequence and summarizes the outcome. The portal changes event and repair dates; compare state separately from wording. [warp.c:145](../debian-source/bsdgames-2.17/trek/warp.c#L145), [game.ts:2075](src/game.ts#L2075). |
| Hole and barrier jump | C distinguishes falling into a hole from automatic reverse power at the barrier, then reports its new quadrant and date after space-warp events. Web uses shorter jump text and its normal arrival line. The sequencing difference is M31. [dumpme.c:72](../debian-source/bsdgames-2.17/trek/dumpme.c#L72), [game.ts:2053](src/game.ts#L2053). |
| Collision | C precedes a ram with an alert, identifies the object, lists individual device damage, and reports crew losses; star collisions use separate heat warnings before loss. Web provides object and aggregate damage/casualty text, and does not provide the original per-device collision narration. [ram.c:63](../debian-source/bsdgames-2.17/trek/ram.c#L63), [game.ts:795](src/game.ts#L795), [game.ts:1987](src/game.ts#L1987). |
| Travel completion | Normal C travel does not produce the web's generic arrival/stardate sentence; stopped travel does report a computer/navigation error with the stopping coordinates. [move.c:192](../debian-source/bsdgames-2.17/trek/move.c#L192), [game.ts:2087](src/game.ts#L2087). |
| Navigation repair | Both report the repair and need to recalibrate away from a starbase, but C gives a multi-line officer explanation while web emits a compact calibration notice. [events.c:429](../debian-source/bsdgames-2.17/trek/events.c#L429), [game.ts:1297](src/game.ts#L1297). |
| Repair-time rounding | C adds 0.005 before printing each two-decimal repair estimate; web formats the value directly and uses a special less-than-0.01 indication for small nonzero values. For example, an undocked repair with about 0.101 stardates left is displayed differently. Compare both flight and docked columns. [dcrept.c:93](../debian-source/bsdgames-2.17/trek/dcrept.c#L93), [game.ts:545](src/game.ts#L545), [game.ts:808](src/game.ts#L808). |
| Damage-report ordering | C lists damaged devices in event-slot order, whereas web lists torpedo tubes, warp engines and then its fixed device-name order. If warp damage occupies an earlier C slot than torpedo damage, their displayed order differs from web. This report-order difference is distinct from the event execution tie in M07. [dcrept.c:80](../debian-source/bsdgames-2.17/trek/dcrept.c#L80), [game.ts:808](src/game.ts#L808). |
| Status precision and extra fields | C displays warp to one decimal and status time to two decimals; web preserves more warp digits and distinguishes a small nonzero time from zero. Web status also adds device, casualty, captive, ship and seed details absent from the C short status panel. [srscan.c:132](../debian-source/bsdgames-2.17/trek/srscan.c#L132), [game.ts:383](src/game.ts#L383), [game.ts:387](src/game.ts#L387). |
| Computer chart heading | Both use the same special cell markers and row/column coordinates for ordinary chart values, but C's heading describes the source of the records and includes extra blank-line/terminal spacing; web shortens it. M14 and M25 cover differing chart contents. [computer.c:133](../debian-source/bsdgames-2.17/trek/computer.c#L133), [game.ts:489](src/game.ts#L489). |
| Computer trajectories | For an ordinary target, both render the location, integer course and three-decimal distance with the same core labels; C terminates each line, while web joins response lines. The no-target response gains punctuation in web. Device and docked-substitution output differ as above. [computer.c:177](../debian-source/bsdgames-2.17/trek/computer.c#L177), [computer.c:354](../debian-source/bsdgames-2.17/trek/computer.c#L354), [game.ts:511](src/game.ts#L511). |
| Computer course versus move | Both print starting and destination coordinates for a course calculation, with web returning a consolidated line. C computer `move` invokes warp without first printing the computed course; web adds a course-and-distance line before navigation. Same-position behavior differs as M36. [computer.c:216](../debian-source/bsdgames-2.17/trek/computer.c#L216), [game.ts:533](src/game.ts#L533), [game.ts:2134](src/game.ts#L2134). |
| Computer effectiveness | The ordinary numeric effectiveness and core sentence are the same, except that web adds a final period. Negative or malformed inputs instead yield web validation/usage text while C exits or reprompts through its parser. [computer.c:239](../debian-source/bsdgames-2.17/trek/computer.c#L239), [game.ts:551](src/game.ts#L551). |
| Computer travel estimates | C formats distance and warp with two decimal places and uses compact cost notation. Web spells out the cost, can preserve additional input precision, and renders tiny nonzero time specially; its missing warp argument uses the current factor instead of prompting. The actual estimated energy can also differ due to multiplication order (M59). [computer.c:246](../debian-source/bsdgames-2.17/trek/computer.c#L246), [game.ts:551](src/game.ts#L551). |
| Computer distress list | C prints an initial blank line and uses singular wording for a base attacker. Web omits the blank line, uses plural wording and adds final punctuation. The system and empty-list descriptions differ in punctuation. C lists visible calls in event-slot order, whereas web lists base attacks before system calls; a system event in an earlier C slot therefore appears in the opposite order. Visibility also differs independently. [computer.c:263](../debian-source/bsdgames-2.17/trek/computer.c#L263), [game.ts:2272](src/game.ts#L2272). |
| Visual scan | C prints the endpoints of three scanned cells around a compact symbol sequence; web reports each cell's coordinates and descriptive text for a hole. Both use a time-consuming action. [visual.c:79](../debian-source/bsdgames-2.17/trek/visual.c#L79), [game.ts:1642](src/game.ts#L1642). |
| Klingon location visibility | C conditionally includes enemy coordinates in attacks, movement and phaser hits only when short-range scanners are not damaged; web has corresponding conditional location output but rewrites surrounding text. Compare docking separately: the original check is `damaged`, not starbase scanner substitution. [attack.c:138](../debian-source/bsdgames-2.17/trek/attack.c#L138), [klmove.c:141](../debian-source/bsdgames-2.17/trek/klmove.c#L141), [game.ts:1514](src/game.ts#L1514), [game.ts:1688](src/game.ts#L1688). |
| Hit absorption | With zero shield absorption, C ends the hit line without a shield clause; with positive absorption it gives a percentage and effective damage. Web always includes absorbed units and effective damage. [attack.c:138](../debian-source/bsdgames-2.17/trek/attack.c#L138), [game.ts:1542](src/game.ts#L1542). |
| Critical hit knocks shields down | C emits a critical-hit announcement, device-damage output and an additional shield-down warning when applicable. Web combines critical/device text and updates the shield state without the separate warning. [attack.c:155](../debian-source/bsdgames-2.17/trek/attack.c#L155), [game.ts:1554](src/game.ts#L1554). |
| Phaser mode and input | C has mode, available-energy and per-bank unit/course/spread prompts, and retries an excessive allocation; web expects a complete command and reports usage or validation failures. The zero and excessive allocation actions also have mechanics differences M20–M21. [phaser.c:150](../debian-source/bsdgames-2.17/trek/phaser.c#L150), [game.ts:1763](src/game.ts#L1763). |
| Manual phaser preconditions | C checks docking, phaser damage, shields and cloak before collecting bank entries. Web parses and validates manual bank arguments before those checks, so malformed bank input can produce a usage/validation message instead of the original device or ship-state message. [phaser.c:115](../debian-source/bsdgames-2.17/trek/phaser.c#L115), [game.ts:1763](src/game.ts#L1763), [game.ts:2240](src/game.ts#L2240). |
| Automatic phaser excess | C reports overkill before firing when units remain after distribution, and later reports unused bank energy separately. Web carries the remaining excess into its empty-space total but omits the separate pre-fire overkill announcement. [phaser.c:272](../debian-source/bsdgames-2.17/trek/phaser.c#L272), [game.ts:1700](src/game.ts#L1700). |
| Phaser firing | C announces each nonempty bank and each hit; web additionally reports the total units fired up front, uses rewritten punctuation, and emits its own destruction and outcome messages. [phaser.c:313](../debian-source/bsdgames-2.17/trek/phaser.c#L313), [game.ts:1724](src/game.ts#L1724). |
| Torpedo track and misfire | C prints each floating-point track position on a separate line and puts a burst shot number into the track/misfire narration. Web joins positions with arrows and wraps each burst shot in a numbered heading. [torped.c:156](../debian-source/bsdgames-2.17/trek/torped.c#L156), [torped.c:242](../debian-source/bsdgames-2.17/trek/torped.c#L242), [game.ts:1780](src/game.ts#L1780). |
| Torpedo ammunition | C announces automatic no-burst selection whenever fewer than three torpedoes remain, before firing; web emits the notice only when a burst was requested, and its invalid-angle ordering differs as M22. [torped.c:99](../debian-source/bsdgames-2.17/trek/torped.c#L99), [game.ts:1848](src/game.ts#L1848). |
| Torpedo preconditions | C checks cloak, tube availability and ammunition before prompting for course; web validates supplied course and burst angle before its ammunition check. With no ammunition and an invalid supplied course, the explanations therefore differ as well as their timing. C's burst-angle rejection is distinct from its silent nonpositive-angle cancellation; web gives a common validation error. [torped.c:83](../debian-source/bsdgames-2.17/trek/torped.c#L83), [torped.c:122](../debian-source/bsdgames-2.17/trek/torped.c#L122), [game.ts:1848](src/game.ts#L1848). |
| Torpedo impact | C and web both distinguish miss, black hole, Klingon damage/destruction, base, inhabited system and ordinary star, but the message wording, punctuation and track layout differ. An unknown object takes C's generic destruction path; web raises an explicit inconsistent-state error instead. [torped.c:169](../debian-source/bsdgames-2.17/trek/torped.c#L169), [game.ts:1814](src/game.ts#L1814). |
| Capture succeeds | C reports surrender, conditionally reports the number of enemy crew lost, then reports captives; web reports available crew and captured count instead. In particular C omits its crew-loss line when the random surviving count is zero. [capture.c:95](../debian-source/bsdgames-2.17/trek/capture.c#L95), [game.ts:1660](src/game.ts#L1660). |
| Capture fails or is unavailable | C distinguishes cloaking, radio damage, no response and refusal with different officer-style text; web supplies compact explanations and its refusal message. [capture.c:68](../debian-source/bsdgames-2.17/trek/capture.c#L68), [game.ts:1660](src/game.ts#L1660). |
| New base distress | C announces reception of a signal in two officer-attributed lines. Web emits a single line explicitly describing a Klingon attack. Both suppress the initial radio message when the radio is damaged. [events.c:231](../debian-source/bsdgames-2.17/trek/events.c#L231), [game.ts:1199](src/game.ts#L1199). |
| New system distress | C says the named system is under attack in an officer-attributed message; web adds the attacker and uses a compact sentence. Both omit the initial radio message when damaged. [events.c:295](../debian-source/bsdgames-2.17/trek/events.c#L295), [game.ts:1059](src/game.ts#L1059). |
| System occupation | C announces loss of contact with the named system over two lines; web uses a single Starfleet-attributed sentence. If the radio is damaged, both suppress this immediate message, but subsequent recovery differs as M05. [events.c:322](../debian-source/bsdgames-2.17/trek/events.c#L322), [game.ts:1079](src/game.ts#L1079). |
| Remote base destroyed | With working radio, C reports a command notification over two lines; web condenses it into one sentence. With damaged radio, web queues a later report, whereas the C path has the undefined behavior in M06. [kill.c:134](../debian-source/bsdgames-2.17/trek/kill.c#L134), [game.ts:620](src/game.ts#L620). |
| Distress cancellation | C differentiates an invalidated system call caused by system destruction, a nullified call after hostiles depart, and a delayed ghost notification; web uses its own nullified/no-longer-active messages and batches pending reports. The event-state differences in M05, M24 and M26 must be tested along with wording. [kill.c:177](../debian-source/bsdgames-2.17/trek/kill.c#L177), [kill.c:207](../debian-source/bsdgames-2.17/trek/kill.c#L207), [dumpssradio.c:61](../debian-source/bsdgames-2.17/trek/dumpssradio.c#L61), [game.ts:597](src/game.ts#L597), [game.ts:2147](src/game.ts#L2147). |
| Repair completion | C names the responsible officer and the repaired device; web repair messages generally omit the officer, with distinct text for warp and torpedo repairs. When navigation is repaired away from base, compare the separate warning as well. [events.c:418](../debian-source/bsdgames-2.17/trek/events.c#L418), [game.ts:1276](src/game.ts#L1276). |
| Tractor beam | C separately announces that the ship is caught and gives the destination quadrant; web combines them and adds its own entry-condition and optional shield messages. [events.c:174](../debian-source/bsdgames-2.17/trek/events.c#L174), [game.ts:1243](src/game.ts#L1243). |
| Nova damages ship | C changes shields and energy silently unless the resulting energy is fatal; web adds a line specifying shield absorption and energy damage. Normal nova and black-hole creation also use different descriptions. [nova.c:76](../debian-source/bsdgames-2.17/trek/nova.c#L76), [game.ts:1025](src/game.ts#L1025). |
| Natural supernova and active system distress | For an ordinary unflagged distress event in the affected quadrant, C marks the event as a ghost without an immediate cancellation line, even with working radio. Web removes the call and emits a nullification line if its radio works, or queues a later system-loss notice if the radio is damaged. C's flagged-event handling and stale slot reference introduce further differences (M05 and M26). [snova.c:153](../debian-source/bsdgames-2.17/trek/snova.c#L153), [kill.c:219](../debian-source/bsdgames-2.17/trek/kill.c#L219), [game.ts:1180](src/game.ts#L1180). |
| Supernova destroys final enemy | C emits a special luck announcement before victory; web invokes its normal mission-accomplished output without that announcement. [snova.c:157](../debian-source/bsdgames-2.17/trek/snova.c#L157), [game.ts:1180](src/game.ts#L1180). |
| Self-destruct | C outputs a staged countdown and password verification/abort; web asks for confirmation before the action and reports a completed sequence without countdown. M11 and M23 cover the related state differences. [destruct.c:77](../debian-source/bsdgames-2.17/trek/destruct.c#L77), [game.ts:923](src/game.ts#L923), [App.vue:530](src/App.vue#L530). |
| Rest | C does not print a generic completed-duration message and can ask at the instant a report arrives; web prepends elapsed duration and uses preselected interruption options. Output during interrupted/rest-period attacks must be compared in chronological order. [rest.c:63](../debian-source/bsdgames-2.17/trek/rest.c#L63), [game.ts:1581](src/game.ts#L1581). |
| Promotion | C places its promotion after the score, with a separate rank-introduction line and an extra qualifier for the highest skill. Web also places promotion after the score but condenses it to a single sentence; the highest-rank wording omits that qualifier. No promotion line is emitted unless all promotion conditions hold. [win.c:72](../debian-source/bsdgames-2.17/trek/win.c#L72), [game.ts:166](src/game.ts#L166), [game.ts:894](src/game.ts#L894). |
| Score categories | Both omit zero-valued optional categories and include a win bonus, killed penalty, abandonment penalty and total as applicable. C aligns values with tabs and fixed widths, uses “killed” for bases and lower-case enemy wording in some labels; web uses colon-separated lines and different capitalization or “destroyed.” Kill rate uses two decimals in both but rounds some midpoints differently (W21). The score text's surrounding blank lines and total heading differ. [score.c:52](../debian-source/bsdgames-2.17/trek/score.c#L52), [game.ts:866](src/game.ts#L866). |
| All devices functional | C gives an all-functional line after its report heading, with no column header. Web combines the heading and a qualified all-tracked-devices-functional sentence; for the replacement ship it adds unavailable-device information. Damaged-device rows differ in names, layout and rounding as described above. [dcrept.c:77](../debian-source/bsdgames-2.17/trek/dcrept.c#L77), [game.ts:808](src/game.ts#L808). |
| Loss and scoring | C selects a reason-specific loss string, then a sparse aligned score table and restart prompt. Web returns a reason description and colon-separated nonzero score lines and keeps the ended mission visible. Test each reason and each conditional score component independently. [lose.c:55](../debian-source/bsdgames-2.17/trek/lose.c#L55), [score.c:52](../debian-source/bsdgames-2.17/trek/score.c#L52), [game.ts:848](src/game.ts#L848). |
| Web-only interface feedback | Setup/replay/seed and validation, save/import/export/delete confirmations and errors, command history/log controls, map/target/weapon-aim feedback, live mission status and accessibility labels have no C terminal counterparts. Treat as additions, not replacements for original event messages. [App.vue:130](src/App.vue#L130), [App.vue:180](src/App.vue#L180), [App.vue:318](src/App.vue#L318), [App.vue:414](src/App.vue#L414), [App.vue:538](src/App.vue#L538). |

### Original parameter-prompt site map

This maps each direct parameter-reader call site, including conditional
questions, to its web replacement. Prompts are not always printed in C:
parameters already on the command line can suppress them. The generic reader
also supplies contextual `?` lists, retries and EOF behavior (W02, M10, M49).
The source links are the authority for exact strings and punctuation.

For top-level keywords the original minimums, in dispatch order, are
`abandon`, `ca`, `cl`, `c`, `da`, `destruct`, `do`, `help`, `i`, `l`,
`m`, `p`, `ram`, `dump`, `r`, `sh`, `s`, `st`, `terminate`, `t`, `u`,
`v`, and `w`. The corresponding web minimums agree **except** that it
accepts `a` through `abando` for abandonment. C matching is case-sensitive
and accepts any suffix after a full keyword; web lowercases input and only
accepts prefixes of its declared name, apart from its exact `dump`, `help`,
`ram`, `destruct`, and `terminate` branches. In particular web's declared
shield name is `shields`; C's `shield` plus its suffix rule also accepts
that spelling. Computer subcommand minimums are `ch`, `t`, `c`, `m`, `s`,
`p`, `w`, `i`, and `d` in both implementations, with the same general
case/suffix and interactive-argument differences. This is a source inventory
of keyword dispatch, not a proof of all delimiter, retry or EOF branches.
[play.c:59](../debian-source/bsdgames-2.17/trek/play.c#L59),
[computer.c:92](../debian-source/bsdgames-2.17/trek/computer.c#L92),
[getpar.c:130](../debian-source/bsdgames-2.17/trek/getpar.c#L130),
[game.ts:2196](src/game.ts#L2196).

| C input sites | Condition and web replacement |
| --- | --- |
| [main.c:242](../debian-source/bsdgames-2.17/trek/main.c#L242) | Another-game yes/no follows a completed or abandoned terminal session; web retains the outcome and uses its setup/replay controls. |
| [setup.c:95](../debian-source/bsdgames-2.17/trek/setup.c#L95), [setup.c:105](../debian-source/bsdgames-2.17/trek/setup.c#L105) | Length and skill choices, including restart; web uses form fields and separate load/import actions. |
| [setup.c:108](../debian-source/bsdgames-2.17/trek/setup.c#L108), [setup.c:111](../debian-source/bsdgames-2.17/trek/setup.c#L111) | Password and conditional tournament code; web uses an optional numeric seed, not those prompts (M08, M11). |
| [play.c:109](../debian-source/bsdgames-2.17/trek/play.c#L109) | Main command keyword and contextual list; web accepts a whole command or graphical action. |
| [computer.c:130](../debian-source/bsdgames-2.17/trek/computer.c#L130) | Repeated computer request, terminated by a newline or continued by semicolon; web batches whole requests differently (M41). |
| [computer.c:200](../debian-source/bsdgames-2.17/trek/computer.c#L200), [computer.c:209](../debian-source/bsdgames-2.17/trek/computer.c#L209) | Course/move quadrant and sector components, with slash shorthand for the current quadrant; web uses one target argument or grid selection (M12). |
| [computer.c:231](../debian-source/bsdgames-2.17/trek/computer.c#L231), [computer.c:240](../debian-source/bsdgames-2.17/trek/computer.c#L240), [computer.c:253](../debian-source/bsdgames-2.17/trek/computer.c#L253) | Phaser range, warp distance/factor and impulse distance; web parses command arguments and defaults an omitted warp factor to the current setting. |
| [srscan.c:88](../debian-source/bsdgames-2.17/trek/srscan.c#L88) | Optional status-report choice when supplied; web uses `srscan [yes|no]` or separate status and map controls. |
| [visual.c:79](../debian-source/bsdgames-2.17/trek/visual.c#L79), [setwarp.c:59](../debian-source/bsdgames-2.17/trek/setwarp.c#L59), [getcodi.c:60](../debian-source/bsdgames-2.17/trek/getcodi.c#L60) | Visual direction, warp factor, and movement course/distance respectively; web requires values with the command or in forms and supplies explicit validation messages. |
| [shield.c:117](../debian-source/bsdgames-2.17/trek/shield.c#L117), [shield.c:126](../debian-source/bsdgames-2.17/trek/shield.c#L126) | Explicit up/down, or conditional question to toggle current state; hostile entry can invoke the latter automatically. Web requires explicit state or a preselected entry option (M02). |
| [warp.c:111](../debian-source/bsdgames-2.17/trek/warp.c#L111), [warp.c:125](../debian-source/bsdgames-2.17/trek/warp.c#L125), [impulse.c:75](../debian-source/bsdgames-2.17/trek/impulse.c#L75), [impulse.c:85](../debian-source/bsdgames-2.17/trek/impulse.c#L85) | Separate conditional energy and time confirmations for each engine; web combines them and uses a preselected answer (M51). |
| [rest.c:68](../debian-source/bsdgames-2.17/trek/rest.c#L68), [rest.c:76](../debian-source/bsdgames-2.17/trek/rest.c#L76), [events.c:449](../debian-source/bsdgames-2.17/trek/events.c#L449) | Duration, conditional time-risk confirmation, then possibly a separate cancellation question when a report arrives; web requires duration and preselects risk and interruption behavior (M03, M51). |
| [phaser.c:154](../debian-source/bsdgames-2.17/trek/phaser.c#L154), [phaser.c:180](../debian-source/bsdgames-2.17/trek/phaser.c#L180), [phaser.c:194](../debian-source/bsdgames-2.17/trek/phaser.c#L194), [phaser.c:198](../debian-source/bsdgames-2.17/trek/phaser.c#L198), [phaser.c:217](../debian-source/bsdgames-2.17/trek/phaser.c#L217) | Mode, repeated manual units/course/spread, or automatic total units; web takes one complete mode-specific argument list and does not provide the C retry sequence (M19–M21, M50). |
| [torped.c:97](../debian-source/bsdgames-2.17/trek/torped.c#L97), [torped.c:120](../debian-source/bsdgames-2.17/trek/torped.c#L120), [torped.c:124](../debian-source/bsdgames-2.17/trek/torped.c#L124) | Course, conditional burst question and conditional burst angle; web takes course plus optional mode/angle (M22). |
| [destruct.c:92](../debian-source/bsdgames-2.17/trek/destruct.c#L92) | Password verification occurs during the countdown, after checking the computer. Web uses explicit confirmation instead (M11). |

### Original process and I/O errors

The direct diagnostic calls are indexed below; their behavior is compared
here separately:

| Condition | Original and web behavior |
| --- | --- |
| Event array full | C emits a fatal scheduling error containing event and parameter values and exits. Web has no shared 25-slot limit; see M28. [schedule.c:86](../debian-source/bsdgames-2.17/trek/schedule.c#L86). |
| Device marked damaged but no repair event found | C emits a fatal inconsistent-damage error with the device number. Web represents damage by repair dates and has no corresponding branch. [damage.c:96](../debian-source/bsdgames-2.17/trek/damage.c#L96), [game.ts:777](src/game.ts#L777). |
| Device-damage probabilities do not sum to 1000 | C emits a fatal setup error with the calculated total. Web uses its own fixed weight arrays and does not emit this setup error. [setup.c:171](../debian-source/bsdgames-2.17/trek/setup.c#L171), [game.ts:1554](src/game.ts#L1554). |
| Process options and argument count | The original reads only the second character of each initial dash-prefixed argument. `-f` and `-s` set fast/slow scan behavior (M14); `-a` changes a logging mode but the file-opening block is commented out. `-t` is compiled under `xTRACE` and, like `-p`, is accepted only for the hard-coded privileged UID; `-p` parses an integer but the resulting priority is unused. Unknown or unauthorized flags print `Invalid option: <argument>` and processing continues; more than one remaining positional argument terminates with `arg count`. A single positional argument is accepted but not opened because the logging code is commented out. The browser has no equivalent process options or errors. [main.c:182](../debian-source/bsdgames-2.17/trek/main.c#L182), [main.c:225](../debian-source/bsdgames-2.17/trek/main.c#L225), [srscan.c:92](../debian-source/bsdgames-2.17/trek/srscan.c#L92). Test flag order and combinations separately from browser behavior. |
| Dump open or restart failure | C uses a system-error warning for dump creation and a generic restart failure for invalid/unreadable dumps; its writes are not individually checked. Web reports typed JSON, storage, import/export and compatibility failures, with browser confirmations. [dumpgame.c:93](../debian-source/bsdgames-2.17/trek/dumpgame.c#L93), [dumpgame.c:126](../debian-source/bsdgames-2.17/trek/dumpgame.c#L126), [save.ts:150](src/save.ts#L150), [App.vue:182](src/App.vue#L182). |

Additional process-source comparison: `main` ignores the return from
`setregid`, seeds the C RNG from the clock, and increments fast mode when
standard output is a terminal reporting a speed below `B1200`; the initial
`-f` and `-s` options can then change that setting. After the banner,
normal setup/play returns or the end-game `longjmp` leads to an
`Another game` prompt; a successful dump restart returns from setup into
play, and a failed restart retries the length prompt. No explicit signal
handler is installed in the original Trek C sources. Browser setup and
storage are separate controls and do not have these process-level branches.
Terminal-dependent behavior and actual signal delivery were not dynamically
tested.

On the audited unprivileged build, seven executable probes with two
positional arguments confirmed the fatal `arg count` error: `-x`, `-`, and
`--help` also printed `Invalid option`; `-fanything -s -a` did not; `-p42`
and `-t` were rejected for the current UID; and option processing stopped
before `-x` after the first positional argument. An isolated dump harness
confirmed that a missing dump and a directory used as the dump both print
`cannot restart`, while creation over that directory emits a system-error
warning. These probes are not tests of privileged flags, a real terminal,
all filesystem failures, or full replay transcripts. The dump-region
corruption matrix, RNG endpoints, device names, and complete valid-name/slot
lookup matrix are recorded separately above and below.

### Browser-only message and control inventory

These are additions, not missing original terminal lines. An implementation
agent should keep their accessibility and confirmation behavior unless the
product explicitly selects a different UI profile.

| Branch | Web-only wording or presentation |
| --- | --- |
| Setup and replay | Page title and port notice; length, skill, optional seed and opening-attack controls; invalid-seed and generated-seed notices; separate confirmations before replacing or replaying a mission. C uses terminal setup and the optional tournament-password path instead. [App.vue:133](src/App.vue#L133), [App.vue:534](src/App.vue#L534). |
| Mission storage | Save, overwrite, load, delete, export and import success, cancellation and error notices; 1 MB import limit; cancellation of a pending asynchronous import; browser confirmation for replacement. C uses a local fixed-name dump and its restart option; see M43. [App.vue:152](src/App.vue#L152), [App.vue:182](src/App.vue#L182), [App.vue:292](src/App.vue#L292). |
| Outcome | Persistent success, loss or termination banner; self-destruct and promotion fragments; invitation to start another mission. Restore additionally logs the restored status and score for ended games. C prints the terminal result and asks about another game. [App.vue:197](src/App.vue#L197), [App.vue:201](src/App.vue#L201), [App.vue:584](src/App.vue#L584). |
| Sector and chart grids | Scanner/computer-unavailable notices, grid labels, cell descriptions, keyboard instructions, selected targets, legends, charted-base shortcuts and stale-chart warning. C prints terminal grids and does not provide navigable controls or shortcuts. The always-visible sector view has the information difference M37. [App.vue:595](src/App.vue#L595), [App.vue:706](src/App.vue#L706). |
| Live dashboard | Resource capacities, damage and calibration indicators, cloak readiness, casualties, exchange requirements, seed metadata, live score and live damage report appear without the corresponding terminal command. C status and damage report fields and timing are described in W03 and W07. [App.vue:636](src/App.vue#L636), [App.vue:768](src/App.vue#L768). |
| Distress dashboard | Visible reported calls, empty and computer-unavailable states, and target buttons are shown outside the computer command; hidden calls are filtered by the reported flag. C exposes calls through its computer request; M05 and M38 affect the underlying records. [App.vue:743](src/App.vue#L743), [game.ts:66](src/game.ts#L66). |
| Navigation | Preselected warning/entry-shield options, browser confirmation before ramming, numeric form validation, target-selection notices, manual-helm success and its damaged-computer/current-position refusals. C instead uses command parameters and interactive risk and shield prompts. [App.vue:375](src/App.vue#L375), [App.vue:409](src/App.vue#L409), [App.vue:459](src/App.vue#L459). |
| Weapons and survival | Additional confirmations for abandonment, termination and self-destruct; aiming feedback and target shortcuts; added/removable manual-bank controls; instructions and checkboxes for interrupted actions. C uses the original command and prompt sequence. [App.vue:394](src/App.vue#L394), [App.vue:504](src/App.vue#L504), [App.vue:529](src/App.vue#L529), [App.vue:833](src/App.vue#L833). |
| Console and accessibility | Command echo and history, history-clearing confirmation, log follow/jump, export/clear success and failures, ARIA labels, live regions, focus behavior and keyboard-grid instructions have no terminal wording equivalent. [App.vue:274](src/App.vue#L274), [App.vue:319](src/App.vue#L319), [App.vue:903](src/App.vue#L903). |
| Grid keyboard behavior | Unmodified arrows move focus one cell, clamped to the grid; Home/End move to the first/last column, and Ctrl+Home/End move to the first/last cell. Alt, Meta or Shift suppress this navigation, as does Ctrl with the arrows. Focusing does not select a target; Enter/Space activate the button. Target buttons are disabled after the mission ends. These are browser-only behaviors, not C command equivalents. [gridNavigation.ts:3](src/gridNavigation.ts#L3), [App.vue:426](src/App.vue#L426), [App.vue:601](src/App.vue#L601), [App.vue:706](src/App.vue#L706). |

#### Control and conditional-label source map

The following maps the browser controls to their actual dispatch and visibility
rules. These are source observations, not proof of every interaction or
browser rendering. Form fields use the HTML validation constraints in the
template; the command interpreter performs its own validation afterward.

| Controls | Web dispatch, condition, or effect |
| --- | --- |
| Setup | Length, skill, seed and opening-attack settings feed new missions; Generate seed fills a uint32 value. Starting over requires confirmation; replay exists only when both the seed and opening-attack metadata are known and also requires confirmation. [App.vue:133](src/App.vue#L133), [App.vue:161](src/App.vue#L161), [App.vue:551](src/App.vue#L551). |
| Save and files | Save confirms before replacing stored data; load, import and delete have separate confirmations and notices. Export uses JSON; import rejects files over one million bytes and ignores superseded async reads. Save/export require a mission, whereas load/import/delete do not. [App.vue:182](src/App.vue#L182), [App.vue:223](src/App.vue#L223), [App.vue:262](src/App.vue#L262), [App.vue:292](src/App.vue#L292). |
| Scans and status | Short scan, long scan and visual scan are disabled when ended; status and damage report remain available. Score is available after the mission or with a working/docked computer. Visual takes direction and optional `raise`; the option clears on submission. [App.vue:618](src/App.vue#L618), [App.vue:664](src/App.vue#L664), [App.vue:480](src/App.vue#L480). |
| Recovery and defenses | Help, abandon, end mission, shield, cloak and dock/undock dispatch their named commands. Abandon, end and self-destruct require separate confirmations. Shield, cloak and docking labels reflect current state; Fairie Queene disables abandon and cloak. [App.vue:383](src/App.vue#L383), [App.vue:664](src/App.vue#L664), [App.vue:529](src/App.vue#L529). |
| Rest | Duration with optional `yes`, `stop` and `raise` is submitted as a rest command; confirmation and raise options clear afterward, while stop is retained. [App.vue:473](src/App.vue#L473), [App.vue:687](src/App.vue#L687). |
| Maps and calls | Sector selection targets a local sector; chart, charted-base and reported-distress shortcuts set a quadrant. The short scanner and computer respectively gate the sector and chart displays unless docked. Distress-list and chart logging are separate commands. Ended missions disable targeting. [App.vue:403](src/App.vue#L403), [App.vue:599](src/App.vue#L599), [App.vue:706](src/App.vue#L706), [App.vue:744](src/App.vue#L744). |
| Helm | Warp setting and move/impulse/ram forms dispatch their respective commands; ram confirms first. Cost buttons dispatch computer estimates. Course, manual-helm and warp-to-target controls use the four target fields; manual helm does not move the ship and refuses a damaged undocked computer or the current position. Risk and raise options clear after travel. [App.vue:375](src/App.vue#L375), [App.vue:443](src/App.vue#L443), [App.vue:779](src/App.vue#L779). |
| Weapons | Trajectories, surrender, effectiveness estimate, automatic/manual phasers and single/burst torpedoes dispatch their named commands. Automatic phasers are disabled if the ship's computer is damaged even when docked. Aim shortcuts require visible local Klingons and operational or substituted computer and scanner. Add/remove bank buttons enforce the displayed one-to-six-bank UI. [App.vue:22](src/App.vue#L22), [App.vue:486](src/App.vue#L486), [App.vue:833](src/App.vue#L833). |
| Console | Send records nonempty, non-composing input in history; `dump` exports the JSON mission. Unmodified up/down navigate history and preserve a draft. Clearing history and the log use distinct confirmations and preserve one another; exporting the log and jumping to the latest entry are separate actions. [App.vue:269](src/App.vue#L269), [App.vue:318](src/App.vue#L318), [App.vue:903](src/App.vue#L903). |

The remaining conditional labels and announcement paths were also
source-compared. They have no direct C terminal-control counterpart; the
underlying commands and status values have separate C comparisons elsewhere.

| Condition | Browser label, announcement, or behavior |
| --- | --- |
| Mission lifecycle | Before a mission the button says `Start mission`; afterward it says `New mission`, and save/export appear. A win, loss or termination shows its respective status banner and disables mission controls. Victory can include self-destruction and promotion text. Restore replaces the log with its source notice, status and, for ended missions, outcome and score. [App.vue:197](src/App.vue#L197), [App.vue:201](src/App.vue#L201), [App.vue:566](src/App.vue#L566), [App.vue:584](src/App.vue#L584). |
| Seed metadata | The seed and opening-attack dashboard rows appear only when random state is present. A missing seed or opening setting is explicitly labelled unavailable or unknown; replay additionally requires both values. Generated-seed feedback is a status announcement; an invalid seed is an alert. [App.vue:143](src/App.vue#L143), [App.vue:161](src/App.vue#L161), [App.vue:655](src/App.vue#L655). |
| Equipment status | Shield damage takes precedence over up/down; cloak shows unavailable on Fairie Queene, otherwise up/down with optional engaging and damaged suffixes. Life support shows active or damaged with reserves; tubes and warp engines show operational/damaged; navigation independently shows damage and calibration. Enterprise alone shows exchange requirement, shuttle and transporter rows. [App.vue:638](src/App.vue#L638). |
| Substitution and reports | A docked ship lists damaged computer, short scanner, long scanner and torpedo tubes for which base equipment is available. Scanner damage hides the sector map unless docked; computer damage hides the chart, calls and active-mission score unless docked. Ended missions can still display score. Empty charted-base and distress lists have separate messages. [App.vue:31](src/App.vue#L31), [App.vue:584](src/App.vue#L584), [App.vue:599](src/App.vue#L599), [App.vue:706](src/App.vue#L706), [App.vue:744](src/App.vue#L744). |
| Grid selection and focus | Each visible cell has a coordinate/content label, a selected state and roving tab stop. Sector selection requires the target quadrant to be local; chart selection reflects target quadrant. Focus movement does not change selection. Ended missions disable cell buttons, change the instructions and make the scroll region focusable. Target fields synchronize focus only when coordinates are in range and, for sector focus, the quadrant is local. [App.vue:414](src/App.vue#L414), [App.vue:426](src/App.vue#L426), [App.vue:599](src/App.vue#L599), [App.vue:706](src/App.vue#L706). |
| Navigation and aim feedback | Current-position, quadrant and local-sector targeting have distinct status messages. Manual helm announces damaged-computer refusal, current-position refusal or the calculated course/distance; the success message explicitly says the ship has not moved. Phaser and torpedo shortcuts announce the selected bank/course or course/target. Editing the corresponding input clears its notice, and running a command clears helm and both aiming notices. [App.vue:306](src/App.vue#L306), [App.vue:397](src/App.vue#L397), [App.vue:443](src/App.vue#L443), [App.vue:504](src/App.vue#L504). |
| Status and live regions | Storage, generated-seed, outcome, base-equipment, targeting, aiming and log feedback use status announcements; invalid setup uses an alert. The command log is a polite live log. The jump-to-latest button appears when the user has scrolled away; clearing the log returns focus to it, and clearing history returns focus to the command field. [App.vue:93](src/App.vue#L93), [App.vue:284](src/App.vue#L284), [App.vue:351](src/App.vue#L351), [App.vue:903](src/App.vue#L903). |
| Bank and weapon affordances | Removal buttons appear only with more than one bank; add appears only below six. Add/remove returns focus to a bank input. Aim buttons appear only for local enemies when both computer and scanner are available or substituted by a docked base; their labels include coordinates, course and distance. [App.vue:22](src/App.vue#L22), [App.vue:511](src/App.vue#L511), [App.vue:856](src/App.vue#L856). |

The numeric forms have these browser-level constraints before command
dispatch: integer visual, helm and torpedo courses 0–360; warp 1–10;
distance greater than zero and at most 15; rest greater than zero; target
quadrant coordinates 0–7 and sector coordinates 0–9; phaser range at least
zero, integer phaser units at least one, manual spread 0–1, and integer
burst angle 1–15. Distance and rest additionally set custom validity for
zero. The form controls and their error announcements are browser
adaptations, not the original parser's input or retry sequence.
[App.vue:367](src/App.vue#L367), [App.vue:779](src/App.vue#L779),
[App.vue:833](src/App.vue#L833).

Storage confirmation and error paths are distinct: overwrite, load,
delete and import can be cancelled without replacing the relevant state;
save/load/delete/import/export report their own success or typed failure.
An import without a file does nothing. A later import supersedes an earlier
pending read; a successful new or loaded mission cancels it. Only
`SaveError` and `DOMException` are converted into storage/import notices;
unexpected errors propagate. Export schedules its object URL for revocation.
Log export separately handles `DOMException`, while log/history clearing
each have their own confirmation and success behavior.
[App.vue:152](src/App.vue#L152), [App.vue:182](src/App.vue#L182),
[App.vue:260](src/App.vue#L260), [App.vue:292](src/App.vue#L292).

### Browser persistence smoke comparison

On a locally served browser build, seed `4294967296` was rejected and seed
`7` started a mission. Saving it at 3200.00, resting to 3200.10, then
cancelling load kept 3200.10; confirming load restored 3200.00 and replaced
the command log. Invalid JSON produced the specific import error without
replacing the mission. A 1,000,001-byte file was rejected; a 1,000,000-byte
valid padded save reached the replacement confirmation. Cancelling a valid
import kept the current mission, and confirming restored the saved state.
The files were synthetic browser `File` objects, not a native file-picker
test.

For a pending import whose file-read promise was deliberately delayed,
starting a new seeded mission cancelled the import; resolving the old read
afterward did not replace the new mission. Loading a saved mission likewise
cancelled a delayed import, and a newer malformed import superseded an older
delayed valid import without allowing its later completion to replace the
mission. Cancelling save deletion kept the save; confirming deletion kept
the current mission, and a subsequent load
reported that no save existed. C has no browser import, size limit, async
read cancellation, local storage or equivalent confirmation workflow; its
fixed-file dump and restart distinctions are M11, M43 and M65. This smoke
test does not cover storage exceptions, other pending-import races, real
file-picker behavior, every migration or every browser control. See
[App.vue:134](src/App.vue#L134), [App.vue:223](src/App.vue#L223),
[App.vue:292](src/App.vue#L292) and [save.ts:178](src/save.ts#L178).

In a separate browser page with a seeded mission, injected `SecurityError`
exceptions from storage reads produced `Unable to save mission: audit denied`,
`Unable to load mission: audit denied`, and `Unable to delete saved mission:
audit denied`. An injected quota exception from storage writes produced
`Unable to save mission: audit quota`; an injected removal exception after
the delete confirmation produced `Unable to delete saved mission: audit
denied`. Synthetic file-read and object-URL exceptions likewise produced the
`Unable to import mission`, `Unable to export mission`, and `Unable to export
command log` notices with the injected message. These are mocked browser
exceptions, not actual quota exhaustion, a native file-picker test, or a
test of every error or import race; the storage methods did not alter a
real save. C has no corresponding browser operations.

In a separate browser run against the production preview, seed 7 produced
both accessible grids. On the chart, Ctrl+Home, End and ArrowDown moved
focus without changing selection; Enter selected the focused quadrant. On
the sector grid, Ctrl+End, Home and ArrowUp moved focus; Space selected the
focused sector. Command history preserved a draft through older/newer
navigation, ignored a modified arrow and did not submit during composition;
confirmed history clearing retained the draft and log. These are selected
keyboard paths, not a complete assistive-technology or browser matrix.

Separately, 26,240 direct `nextGridPosition` calls covered every cell of both
grid sizes, the four arrows, Home, End, Enter, Space, Tab and an unrelated
key, with all 16 combinations of Alt, Ctrl, Meta and Shift. Every returned
position or null matched the documented movement and modifier rules. This
tests the helper only, not DOM focus, browser key dispatch or assistive
technology.

Cancelling mission termination left the mission active; confirming disabled
chart targeting while keeping score available. Seeded replay removed the
termination state and reset the two tested helm confirmation options.
Selecting the current target left manual helm unchanged, while selecting an
adjacent sector populated course and distance. Adding manual banks stopped at
six, and removing one restored the add control and moved focus to a remaining
bank. Confirmations were replaced with scripted answers in this run.

A saved synthetic undocked mission with a damaged computer, short- and
long-range scanners and torpedo tubes hid both grids, disabled score and
automatic phasers, and showed the distress-unavailable notice. After loading
a valid docked variant beside a base, both grids and score became available;
the base-equipment notice listed all four damaged devices, and a short scan
used the base substitute while the damage report retained the ship damage.
The prior local-storage value was restored afterward. A narrow-viewport check
found horizontal scrolling available within both map regions; it did not
establish responsive layout or screen-reader usability in general. The Vite
development page did not render in the integrated browser during this run,
although the local HTTP endpoint responded; these observations use the
successful production build and do not diagnose that browser/development
server interaction.

Another production-preview browser pass reset seeded mission 7 before each
action. It checked the command-log echo for 26 controls: scans, status,
damage, score, help, shields, cloak, docking, rest, chart and distress
reports, warp setting, three travel modes, both cost estimates, trajectory,
capture, phaser estimate and both phaser modes, and single and burst
torpedoes. The echo establishes which command the control submitted, not
that every resulting game branch is correct.

Five additional actions checked option composition and reset: impulse sent
`yes raise`; rest sent `yes stop raise` and retained only the stop option;
visual scan, capture and torpedo sent `raise` and cleared their respective
options afterward. For ram, abandonment, termination and self-destruct,
scripted cancellation left the command log unchanged, and acceptance issued
the expected command after the expected confirmation. These checks used
the production preview, synthetic confirmation responses and one seed;
they are not an exhaustive control or browser matrix.

Seventeen invalid numeric inputs were also tried in that preview: out-of-range
visual direction, warp, course, distance, torpedo course and burst angle; zero or
negative rest duration; zero or fractional automatic-phaser units; and
invalid manual-bank units or spread. Each input failed browser validity,
its submit button added no command to the log, and restoring its original
value cleared the invalid state. This samples boundaries, not all invalid
values, keyboard submission paths or browser implementations.

Four synthetic imported states exercised the outcome banner and restore log:
ordinary victory, promoted self-destruct victory, self-destruct loss and
termination. Each disabled travel and sector targeting while retaining score.
In another synthetic import, reported base and system calls were visible,
unreported calls were hidden, distress and charted-base shortcuts set the
target quadrant, and phaser-bank and torpedo aim shortcuts selected the same
course for one local Klingon. Browser storage was restored after the checks.
These cases do not prove that the imported states are reachable through play
or cover other outcomes, assistive technology or all control combinations.

On a separate production-preview origin, 16 synthetic saved states checked
status and associated controls: shields down, up and damaged; cloak down,
engaging, ready and damaged; all four navigation damage/calibration
combinations; active/damaged life support; damaged torpedo tubes and warp
engines; and the replacement ship's unavailable cloak and disabled cloak
button. The replacement ship also displayed its `Q` symbol and capacities.
Another seven loads checked unseeded and version 17–19 metadata, plus
version-20 unknown, disabled and enabled opening-attack metadata. The
seed/opening labels and replay-button visibility followed the corresponding
metadata. These synthetic states do not establish gameplay reachability,
every label combination or assistive-technology behavior.

### Device names and repair-completion wording

The original uses the device names below in damage reports and pairs them with
the listed officers in repair-completion messages; web damage reports use
the web name and repair messages normally use that name without an officer. For the two
separately stored repairs, web instead attributes completion to Scotty,
including photon tubes, which the original attributes to Sulu. This table
does not include the two original error-placeholder device slots, which
normal critical-hit selection does not choose. See
[externs.c:47](../debian-source/bsdgames-2.17/trek/externs.c#L47),
[events.c:419](../debian-source/bsdgames-2.17/trek/events.c#L419), and
[game.ts:1283](src/game.ts#L1283).

| Original name | Original officer | Web name |
| --- | --- | --- |
| warp drive | Scotty | Warp engines |
| S.R. scanners | Scotty | Short-range scanners |
| L.R. scanners | Scotty | Long-range scanners |
| phasers | Sulu | Phasers |
| photon tubes | Sulu | Torpedo tubes |
| impulse engines | Scotty | Impulse engines |
| shield control | Sulu | Shield control |
| computer | Spock | Computer |
| subspace radio | Uhura | Subspace radio |
| life support | Scotty | Life support |
| navigation system | Chekov | Navigation system |
| cloaking device | Scotty | Cloaking device |
| transporter | Scotty | Transporter |
| shuttlecraft | Scotty | Shuttlecraft |

For each device, compare a damage report and a repair completion, both docked
and undocked; include radio delivery and navigation recalibration as separate
post-repair branches. A wording-only fix must not reorder equal-date events or
remove the web's unavailable-device notice for the replacement ship.

### Navigation and tractor-crossing branches

| Branch | Source comparison |
| --- | --- |
| Course, distance and engine | Both use integer courses 0–360 and positive distance up to 15 for normal movement. Original readers prompt separately and silently return for out-of-range values; web validates a whole command. Original impulse checks docking and its engine before reading inputs; warp's wrapper reads course and distance first. Web's validation and failures are consolidated. Zero-distance computer movement is a separate difference (M36). |
| Warning and travel charge | Warp speed is warp-squared divided by ten; impulse speed is 0.095. Both warn at 85% of remaining energy or time, but C asks separate questions and web requests a combined confirmation. C's warp estimate includes 0.05 distance for the warning, while actual charge uses traveled distance and shield state; impulse charges `20 + 100 * traveled`. Floating-point association and rounding differences are M54, M60 and M62. |
| Navigation damage | C perturbs the course angle by `0.75 * (draw - 0.5)` when navigation is damaged, otherwise by `1.5 * (draw - 0.5)` when uncalibrated. Web uses the same branch precedence and formulas. Computer damage independently disables automatic obstacle avoidance. |
| Sector rounding and no-sector travel | Both normalize the direction by its larger absolute component and round `10 * distance * largerComponent` to determine the sector-step count. A positive trip rounding to zero sectors still consumes its computed travel time and energy and is non-free. Input precision and floating-point differences remain separate. |
| Obstacle | With a functioning computer and no explicit ram, both stop before a Klingon, ordinary or inhabited star, base or black hole, report a navigation error and charge the emergency-stop cost. Otherwise stars are fatal, a hole triggers a space warp, and a Klingon or base is rammed; target and damage differences are tracked under rescue/combat. |
| Crossing and tractor | Both offer departing enemies an attack before initializing a destination. With fewer than three local enemies and a tractor due before requested arrival, they shorten movement to the time until the event plus 0.005 stardates. The original applies the time cap directly; web clamps an overdue interval first (M70). Event selection, entry shields and later combat remain separate interactions. |

An isolated 180-case C/web movement comparison used both engines, nine
cardinal/intercardinal courses, healthy/damaged/uncalibrated navigation and
three deviation draws. It also checked a positive zero-sector trip, each of
the five stopping objects, and tractor-limited travel immediately below, at
and above the sector-rounding crossing threshold. Position, energy, elapsed
travel, avoidance-message presence and draw count matched; there were three
crossings and ten avoided objects. Original `warp`/`impulse`/`move` ran with
destination initialization, combat and event handling stubbed; web's
`advanceTime` was stubbed. These were synthetic maps and not full commands.

A separate 256-case comparison ran original `warp`/`impulse`, `move`, the
tractor event, scheduler and destination initialization, against web
navigation and event handling. The ship began at `3,3/5,8`, traveled east
for 0.3 quadrants at warp 5 or impulse, and an event targeted a remote
one-enemy quadrant. For each engine it tested eight dates around both the
0.005-margin crossing threshold and the unadjusted crossing time, with 16
injected streams per date. Final quadrant/sector, map, energy, date, next
tractor date, event-message presence and draw count matched. Combat, entry
shield dialogue and unrelated original event handlers were stubbed; the web
attack routine was also stubbed. The comparison does not establish full-play
reachability or behavior for every event ordering. See
[move.c:95](../debian-source/bsdgames-2.17/trek/move.c#L95),
[events.c:151](../debian-source/bsdgames-2.17/trek/events.c#L151) and
[game.ts:1893](src/game.ts#L1893).

An isolated 162-case emergency-override comparison varied energy, shields,
three speed draws, three courses and simulated successful movement, blocked
movement or damaged warp engines. Calculated warp, course, distance and final
quadrant agreed: 54 simulated escapes and 108 cases remained in the original
quadrant. The web marked the latter as losses; the original loss handler was
not invoked. Movement and the original attack were stubbed, so this does not
establish obstacle behavior, warning responses, combat outcomes or full
transcripts.

The retained [override-warning.test.mjs](test/parity/override-warning.test.mjs)
uses original `checkcond`, `autover`, `warp` and `move` to compare eight
synthetic empty-map overrides: no warning, energy warning, time warning and
both warnings, with rejection at either prompt or acceptance. When C rejects
a warning, it remains in the destroyed quadrant and loses to supernova; web
offers no warning and escapes in these fixtures (M30). Accepted C movement
matches web position and energy. Original destination initialization and
attacks are stubbed, web attacks are stubbed, and the fixtures begin directly
in the temporary destroyed-quadrant state; they are not full supernova turns
or evidence of the initial state's gameplay reachability.

Another 24 synthetic warp cases crossed black-hole/barrier entry, local/remote
destination, operational/damaged computer and three delay draws. Six damaged-
computer barrier cases lost immediately in both implementations. In the
other 18, destination coordinates, energy, elapsed time, tested repair dates
and random draw counts agreed, but the original timed-event stub saw the
departure map while the web stub saw the initialized destination (M31).
The original event handler and web time advancement were stubbed; no actual
event, hostile-entry prompt or combat was exercised. The source paths are
[dumpme.c:60](../debian-source/bsdgames-2.17/trek/dumpme.c#L60),
[autover.c:47](../debian-source/bsdgames-2.17/trek/autover.c#L47) and
[game.ts:2118](src/game.ts#L2118).

The reusable [spacewarp.test.mjs](test/parity/spacewarp.test.mjs) goes further:
140 synthetic cases run actual original movement, space-warp handling,
destination initialization, scheduling, snapshot, remote base-destruction,
new base-attack, new system-distress, remote occupation or remote reproduction
events, and subsequent timed events against web commands. Both hole and barrier
entry are tested at seven event dates around the jump and travel endpoints.
Destination, map, energy,
deferred phaser repair, selected event state and random-draw counts match in
these fixtures. The base-attack and system-distress cases also compare the
scheduled destruction or occupation date, report presence and hidden flags;
occupation and reproduction also compare enemy counts and their next event.
These distress cases include working or damaged radio; both repair dates are
deferred during the jump. Four additional
black-hole cases destroy a hostile destination base either during the jump
or just afterward, with either answer to the shield prompt. The during-jump
cases reproduce the stale base coordinates, message-order and draw-count
differences in M31; final selected state agrees. The original shield handler
runs with a scripted yes/no response and a synthetic prompt marker. Original
combat is stubbed, web combat is stubbed for the hostile cases, and there are
no other concurrent events. These cases do not establish full-play
reachability, all event interactions or full transcript parity.

Twelve further synthetic cases schedule a tractor beam at offsets `0.1`,
`0.299` and `0.301` from the start of either a black-hole or barrier jump,
with both shield responses. For the first two offsets, original `events`
relocates to a one-enemy quadrant and initializes it, then the original
movement caller initializes that quadrant again. Web initializes it only
during tractor relocation. Their final ship quadrant, sector, shields,
energy, remaining time and deferred repair date matched, but the enemy
position, alert count and draw count differed (M72). C prompts twice when
shields remain down and once when raised; web reports one alert. At `0.301`,
after the jump but during the remaining travel, both initialize the tractor
destination once and the tested positions and draw counts agree. Original
yes/no input is scripted and both combat paths are stubbed; these are not
full interactive transcripts.

### Fresh setup and replay state inventory

This inventory concerns a **new** C game through `setup`, not `restartgame`
loading a dump. The latter restores saved memory instead (M43).

| Setup or entry branch | Source comparison, including conditional output |
| --- | --- |
| Length, skill and restart | C prompts for short/medium/long or restart, then novice through impossible; a failed restart returns to the length prompt. Web selects length and skill in the setup form, rejects invalid engine settings and loads a browser save separately. Terminal retry and restart errors differ (M10–M11, M43, M65; W01). |
| Password and tournament | C requests a password and treats the exact `tournament` value specially, asking for a code and seeding the C RNG. Web has no password and accepts an optional unsigned numeric mission seed with its own generator. Neither matching seed nor code promises the same world (M08; W01). |
| Counts and initial supplies | C and web use corresponding base, time, enemy-count, power and ship-supply formulas for ordinary draws. Impossible skill uses one base without consuming a base-count random draw; long/impossible signed-char overflow has the build-specific behavior in M44. Both briefings report enemy count, bases and power, but their text and separators differ (W01). |
| Event creation | C schedules supernova, tractor, base attack, system issue and snapshot before choosing the initial sector and galaxy. Web schedules their corresponding dates after placing the galaxy and initial sector. Delay guards, floating RNG endpoints and zero-progress handling differ (M08, M17, M28). Neither side prints an event announcement at scheduling. |
| Stars, systems and bases | C and web create 1–9 stars and a nonnegative hole count from the corresponding two draws per quadrant, place each of 31 named systems once and place bases in distinct quadrants. The first base determines the starting quadrant. C marks bases `1001`; web does likewise before its unconditional current-quadrant scan. Draw order and bounded fallback differ (M08, M14, M16, M25). |
| Enemy groups | Both allocate groups of 1–4, capped by enemies remaining, and reject quadrants that would exceed nine enemies. Web bounds repeated selection and uses a fallback; C retries without a bound. Initial attack eligibility and wording are separate from placement (M01, M08, M16). |
| Destroyed quadrant | C `initquad` returns immediately without clearing the previous local map or announcing an alert; web constructs an empty destroyed-quadrant map in its movement path. This stale-state difference affects later events and override (M48; W09, W20). |
| Hostile, suppressed and damaged entry | Unless entry is suppressed, C prints `Condition RED`, then can ask to raise lowered shields when computer, short scan and shield controls work. Web announces its red condition and uses a preselected option, with damage notices instead of a later question. Suppressed C entry skips both alert and prompt; complete help/abandon behavior is separately mapped (M02; W09). |
| Sector placement | For a normal quadrant both reserve the ship sector, then place Klingons, base, inhabited system, holes and remaining stars, and order enemies by range. C retries occupied coordinates indefinitely; web eventually scans for a free cell or raises an error. C retains other old state on the destroyed-quadrant early return (M16, M48). |
| Opening scan and attack | C prints its mission summary, initializes the quadrant, invokes the automatic scan and then invokes an opening attack with a non-free move. Slow mode can suppress the automatic scan. Web constructs a briefing and scan and performs the opening attack only when requested. Red-alert, scan and attack text/order are therefore not identical (M01, M14, M58; W01, W02, W11). |
| Subsequent new game | C reuses process globals and may retain the state listed below; web constructs a new mission object. The retained replay probes force state rather than establishing every interactive history (M04, M47, M58). |

| State | New C setup behavior |
| --- | --- |
| `Ship` | Reinitializes ship identity, position, supplies, defense state, warp, condition and navigation calibration. It clears `cloaked` but not `cloakgood` or the issued-distress counter `distressed`; the latter affects later distress issuance (M04). |
| `Game` | Reinitializes length, skill, tournament/password and score/casualty/termination/snapshot counters. It clears `snap`, so stale snapshot bytes are not a newly available snapshot. |
| `Move` | Clears `endgame` and sets `free` to zero before initial placement. Normal `initquad` sets `newquad` to one. Setup does not clear `shldchg`, `resting` or `time`; the next `play` iteration resets those, but the opening attack occurs first and can observe `shldchg` (M58). |
| `Param` | Rebuilds ordinary ship, game, movement, device-damage and event parameters. It rewrites the 13 ordinary critical-selection weights, but does not explicitly assign the shuttle and two error-slot weights, or every unused event-delay slot; the weight-sum check can reject corrupted retained values. Their ordinary initialized values are zero. |
| `Now` | Reinitializes date, resource, time, counts and the used base-list entries. Five newly scheduled recurring events replace their event pointers; other pointers, notably `E_ATTACK`, are not globally cleared (M47). Unused base-list entries and the unused `distressed` member are not cleared. |
| `Event` | Every slot's code is cleared and date set far in the future, then five recurring events reuse slots. Other fields of unused slots are not cleared. A retained pointer can therefore refer to a cleared or reused slot. |
| `Quad` and `Sect` | Fresh setup rebuilds all quadrant fields and places systems, bases and Klingons. The chosen starting quadrant has stars and a base; `initquad` clears its sector map and places the ship and objects anew. Other quadrants get local sector maps only on entry. |
| `Etc` and process state | `initquad` resets the active Klingon count and initialized entries and locates the starting base; unused enemy-array entries and snapshot bytes remain. The startup scan sets `statreport`; `fast` is a process presentation setting. `Trace` and the C library RNG are process state; ordinary setup does not reseed the latter, while tournament setup explicitly seeds it. |

An isolated same-process harness called real `setup`, then real `lose` and
its `longjmp`, then real `setup` again for each of the 13 loss reasons, with
distress counters 0 and 3 and slow/fast presentation: 52 runs. It retained
the seeded distress counter, `cloakgood`, `shldchg`, `resting`, `time` and
an `E_ATTACK` pointer to a cleared slot; the second setup reset `cloaked`,
`endgame` and `killed`, set `newquad` and `statreport`, and reached its
opening attack with `shldchg` still set. Fresh web missions started uncloaked,
without distress records or a loss. The harness called the original setup,
loss, scheduler, quadrant placement and scan routines; it stubbed prompts,
score, sleep, shield handling and the attack itself. Losses and retained
fields were forced, not reached through 13 full interactive games.

Another 1,728 directly configured quadrant-placement cases varied 0/1/3/9
Klingons, 1/3/9 stars, 0/1/2 holes, base absence/presence, no system,
ordinary system or distressed-system reference, and eight injected LCG
streams. Original `initquad`/`sector`/`compkldist` and web sector
initialization produced identical maps, enemy coordinates/powers and draw
counts in these cases. Separately, 64 controlled sequences ran a real
original remote reproduction event followed by entry into that quadrant;
the web ran its corresponding reproduction and placement routines. Both
placed two local enemies and produced the same sector maps and draw counts.
Those are isolated synthetic states, not full travel or event-loop
transcripts; repeated-placement fallback and other delayed events remain
separate. See [setup.c:95](../debian-source/bsdgames-2.17/trek/setup.c#L95),
[initquad.c:66](../debian-source/bsdgames-2.17/trek/initquad.c#L66),
[events.c:330](../debian-source/bsdgames-2.17/trek/events.c#L330) and
[game.ts:252](src/game.ts#L252).

The retained [setup.test.mjs](test/parity/setup.test.mjs) compares 288 fresh
setups: all three lengths and six skills with 16 injected streams each. C's
base count, Klingon count, starting date, remaining time, ship supplies,
reserves, power and raised-shield state match web when their initial draws
are aligned. Five long/impossible cases exercise the signed-char count
overflow fallback on this build. Each implementation also has the expected
galaxy totals, 31 systems and starting base; actual layouts need not match
because their later draw order differs (M08). The test checks each side's
own briefing text and C's initialization/scan/attack call order. C sector
initialization, scan and attack are stubbed; terminal input and complete
opening combat are not tested.

The retained [entry.test.mjs](test/parity/entry.test.mjs) compares 128
synthetic quadrant entries across enemy presence, suppressed entry alert,
initial shield state, both prompt answers and all computer/scanner/shield
damage combinations. It checks placed maps and enemies, injected draw counts,
shield energy and state, original prompt calls and both sides' conditional
notices. With enemies and ordinary alert enabled, C calls its yes/no prompt
only when shields are down and all three devices work; web takes a preselected
answer and, if that answer requests shields with a damaged device, reports
the first damage instead. The C prompt reader is stubbed, web entry helpers
are called directly, and some damaged-raised-shield combinations are not
valid web saves. Full movement, docking, attacks and event interactions
remain separate.

### Nova and supernova branch map

This is a source comparison of the listed branches, not a claim that every
combination or exact transcript has been dynamically tested. See W13, W17,
W20 and the individual wording rows for output; ordinary nova and player-
caused supernova are reached through torpedo impacts, while a scheduled
supernova can also be remote.

| Branch | Comparison and fixing case |
| --- | --- |
| Ordinary nova choice | A star can fail to nova, become a supernova, or become an ordinary nova; an ordinary nova removes the star and may replace it with a black hole. Compare random draws, star and hole counts and output for each outcome. [nova.c:62](../debian-source/bsdgames-2.17/trek/nova.c#L62), [game.ts:987](src/game.ts#L987). |
| Empty or black-hole neighbor | Both leave the cell untouched. Compare all edge and corner neighborhoods as well as a central star. |
| Klingon neighbor | Both remove it and credit a kill; a last kill wins immediately, before later neighboring cells are processed. Compare multiple enemy positions and the final-enemy case; M46 covers a separate nested-supernova stale-map bug. |
| Ordinary-star neighbor | Both recursively attempt a nova in scan order. Force failure, ordinary nova and supernova in a nested chain; C can continue scanning the old map after a nested supernova while web stops (M46). |
| Inhabited-system neighbor | Both destroy the system and credit the player; distressed-system cleanup and messages depend on event history, including M38 and flagged-event differences. Test no call, visible call and hidden call. |
| Starbase neighbor | C incorrectly passes sector coordinates to its quadrant-based base-destruction routine; web destroys the local base (M18). Run unsafe original cases only in an isolated instrumented process. |
| Ship neighbor | Both apply 2000 damage, first consuming raised shields, then energy, with loss at nonpositive energy; compare shields down, less than, equal to and greater than 2000 and an exact-zero energy result. Web adds a hit message. |
| Other sector symbols | C clears an unknown neighbor and reports it; web's normal sector domain has no equivalent object. Invalid web save symbols are rejected. |
| Scheduled quadrant selection | C repeatedly samples until it finds stars; web limits attempts and falls back or gives up when no stars remain (M40). Both choose the local star from ordinary and inhabited stars, but C's zero-draw search can select `0,10` (M53). |
| Local fatal proximity | Both lose before clearing the quadrant when the selected star has squared sector distance at most 2. Compare distances squared 1, 2 and 4; separately test C's invalid selected coordinates in M53. |
| Local survivor | C retains the old local map while marking the quadrant destroyed; web clears it and invokes override later (M29). Compare blocked escape, damaged warp and normal escape, including nested nova (M46). |
| Remote and radio | Both mark the remote chart as supernova and report it when radio works; with damaged radio neither immediately updates that chart. Base-loss and system-distress handling differ as M05–M06 and M26; compare live and hidden calls. |
| Casualty and credit | Both remove the quadrant's enemies. Player-caused supernova credits enemy kills and destroyed stars; a scheduled event does not. A final global enemy produces immediate victory in both, with a special original-only message. |
| Persistent quadrant state | C marks stars negative and zeroes enemies while retaining some quadrant fields and possibly flagged events; web also clears holes and system, and cancels distress (M26). Compare the stored state and later reports, not just the alert. |

The associated destruction routines have these additional source branches:

| Branch | Comparison |
| --- | --- |
| Klingon removal and chart | C clears the cell, removes the matching local enemy, decreases local/global counts and unconditionally subtracts 100 from the chart. Web removes the corresponding enemy and updates counts but retains special chart markers and converts an insufficient ordinary value to unknown (M25). Both credit the kill and win before recalculating time if it was the last enemy. |
| Base absent, local or remote | C `killb` returns if the target quadrant has no base; web's internal `removeBase` throws for an inconsistent absent-base or missing-list state. For a present local base C clears its recorded sector and undocks if needed; web clears the supplied local sector and undocks. Remote C reports a loss only with a working radio; web reports it or records a pending loss. Both remove the base from the quadrant and base list; player-penalty accounting depends on the caller. |
| Base chart and pending attack | With working radio C subtracts ten from a chart below 1000, changes a known-base marker above 1000 to unknown, and leaves 1000 alone; web represents negative/unknown results as `null`. A damaged radio leaves the chart alone. C `killb` leaves an existing base-attack event in place; web removes the corresponding attack (M24). A remote loss with damaged radio also creates a C ghost event without the hidden bit, while web queues a pending base-loss report (M06). |
| Inhabited system | Local C clears the sector, resolves the system name, credits a player-caused destruction, removes a referenced distress event and decrements the star count. Web clears the sector, removes the named system and its distress, increments destroyed systems and decrements stars. C's name lookup can use a stale event slot (M38); web rejects inconsistent absent-system states. |
| Distress cleanup | C `killd` switches on exact unflagged event codes. An informed cleanup removes and reports base/system calls; an uninformed cleanup leaves base calls and marks matching system calls as ghosts. Flagged events do not match these cases (M05–M06). Web uses explicit reported/pending records and removes or queues calls in the relevant destruction or condition path. |

An isolated 80-case base-destruction comparison crossed local/remote base,
working/damaged radio, ten chart values (`-1`, `0`, `9`, `10`, `99`, `100`,
`999`, `1000`, `1001`, `1099`) and absent/present base distress. Both
implementations removed the base and agreed on the resulting display-level
chart value and destruction-message presence. In all 40 cases with distress,
the original retained its event while web removed it; all 20 remote,
radio-damaged cases created an original ghost versus a web pending-loss
record. C called the real `killb`, with scheduling, device state and
undocking stubbed; web called its internal destruction/report routines.
These synthetic inputs include chart histories not established as reachable,
and do not exercise subsequent event processing or docked repair rescheduling.

### Web save migration differences

The web saves version 20 JSON, accepts versions 1–20 and validates the
migrated state. The original C dump stores process memory rather than these
versions. Missing legacy fields are not recovered from an original dump:

| Incoming web version | Values supplied during migration |
| --- | --- |
| 1 | Casualties zero; self-destruct false. |
| 1–2 | New, undamaged device-repair record. |
| Before 4 / 5 / 6 | Full skill-based life-support reserves / navigation calibrated / cloak ready. |
| Before 7 / 8 / 9 | No saved supernova / tractor / base-attack schedule. |
| Before 10 / 11 / 12 | Empty active base attacks / empty pending base losses / no system-distress schedule. |
| Before 13 / 14 | Empty active system distresses / empty pending system losses. |
| Before 15 / 16 / 17 | Enterprise / not terminated / no snapshot or snapshot date. |
| Before 18 / 19 / 20 | No saved random stream / unknown mission seed / unknown opening-attack setting. |

See [save.ts:178](src/save.ts#L178) and [game.ts:1320](src/game.ts#L1320):
missing event dates are created when applicable as time advances, consuming
new random draws. Test each version boundary, seeded continuation when the
stream exists, and explicit unknown metadata; do not pretend absent historical
events or RNG state can be reconstructed. A migration smoke test parsed all
20 version numbers using one fresh seeded mission with fields removed at their
introduction boundaries; it checked the seeded metadata and event dates as well
as basic ship and casualty defaults. It passed 20/20, but did not exercise
every validator predicate, legacy value or migration interaction.

A further controlled matrix tested six skills, all 20 versions and each of
the 21 fields listed by the migration code: 2,520 individual invalid-field
mutations. For versions before a field's introduction, migration overwrote
the invalid value and yielded the same state as the unmutated input; from
the introduction version onward, parsing rejected it. In 120 additional
skill/version combinations, a synthetic valid state combined active and
pending event records, equipment damage, a replacement ship, a snapshot,
termination and seeded metadata. Introduced fields were retained, and each
migrated result survived current-version serialization and reloading.
These cases establish boundary handling for the supplied states, not all
possible combinations, play histories, actual legacy files or whether
discarded event history can be reconstructed.

The reproducible [save-migrations.test.mjs](test/parity/save-migrations.test.mjs)
also checks all 20 versions against 21 individually invalid fields on a
seeded novice mission: 207 older-version replacements and 213 rejections.
It verifies the complete migrated result when a field is replaced, and
checks the distinct serialization error for each invalid field in version
20. A further 181 cases preserve selected valid non-default values at and
after introduction. These are isolated field mutations, not exhaustive
multi-field interactions or a test of original C dump interoperability.

The same test also reads [legacy-saves.json.gz](test/parity/legacy-saves.json.gz):
21 saves written by the historical web implementations for versions 1–19.
[generate-legacy-saves.mjs](test/parity/generate-legacy-saves.mjs) records the
writer revisions and reproduces the fixtures from Git history, using a
deterministic random source seeded with 7, a short novice mission and one
`rest 0.1`; two additional saves use the historical seeded-mission API in
versions 18 and 19. For each save, the test checks that all originally stored
game fields are preserved by migration and that the migrated mission survives
current serialization and a further rest/reload.
The seeded continuations advance the preserved RNG state and encounter a
supernova and a system attack; other continuations use a short rest.
These are generated historical-writer samples, not user-provided files or
historical event-rich missions; the continuation compares two current-engine
copies, not the historical engine against today's game.

The same test also migrates one synthetic event-bearing mission through all
20 versions and runs four rests, reserializing and reloading after each.
It compares each output and complete state against uninterrupted execution
from the same migrated state. The fixture has a damaged radio, an unreported
remote base attack, an unreported system call and a snapshot scheduled at
different dates; a Klingon is added to the remote base quadrant. Depending on
the version, migration retains or discards those fields. For retained fields,
the test checks radio repair and reports, base destruction, system occupation
and snapshot state. Versions 1–17 use a supplied constant random stream because
they discard RNG state; versions 18–20 use the saved generator. This checks
one synthetic continuation, not reconstruction of discarded history, real
legacy files, all event orders or equivalence with a C dump.

### Historical web-save incompatibility

**S01 — P1 / confirmed:** Some active missions written and accepted by early
web versions are rejected by the current importer. In four historical writer
revisions, a newly introduced event date was saved before that event was
processed as time advanced. The current migration preserves that date, but
active-mission validation rejects any event earlier than the current
stardate. The user sees the generic invalid-or-unsupported-save error.
This is a web-version compatibility finding, not a C dump comparison.

| Web save version and historical writer | Overdue field | Retained example: event date → saved stardate |
| --- | --- | --- |
| 7 (`90954c8`) | `supernovaAt` | 3001.611989382761 → 3002.056568542495 |
| 8 (`e58a15e`) | `tractorAt` | 3100.5111999869173 → 3102.11313708499 |
| 9 (`28db0ce`) | `baseAttackAt` | 3002.6118188551172 → 3004.056568542495 |
| 12 (`901e412`) | `systemDistressAt` | 3003.747126116483 → 3004.056568542495 |

The four additional samples in [legacy-saves.json.gz](test/parity/legacy-saves.json.gz)
were generated by [generate-legacy-saves.mjs](test/parity/generate-legacy-saves.mjs)
with the historical `newGame`, command and serializer code. Each historical
parser accepts its own active mission after ordinary commands and rests.
[save-migrations.test.mjs](test/parity/save-migrations.test.mjs) confirms
the current parser rejects each unchanged save and accepts it when only
the overdue date is moved to the current stardate. The latter is a diagnostic
boundary check, **not** a proposed migration: executing, dropping or
rescheduling a missed event have different gameplay and RNG consequences.
A compatibility policy and regression tests are needed before changing
[save.ts:115](src/save.ts#L115) or its migration rules.
The samples demonstrate the issue in those writer revisions, not its exact
release-window prevalence or all possible historical event histories.

A production-preview browser pass tried each of the four generated saves
through both browser storage and a synthetic file import. All eight attempts
showed the corresponding generic load/import error without a replacement
confirmation; the displayed mission, command log and saved file remained
unchanged. The prior storage value was restored. This checks these generated
files and synthetic file input only, not a native file picker or real user
save files.

Another production-preview pass loaded the historical seeded version-18 save
from browser storage and imported the version-19 save using a synthetic file.
Both produced the expected replacement confirmation and current-version saved
state. Version 18 displayed an unavailable mission seed; version 19 displayed
seed 7. Both displayed an unknown opening-attack setting and hid seeded
replay. A `rest 4` then produced the expected supernova and system-attack
reports, and each saved result matched a direct current-engine continuation,
including RNG state. Confirmations were scripted and the prior browser storage
value was restored. This is not a comparison with continued historical-engine
gameplay, native file selection or other legacy event histories.

### Web save validation map

These are source comparisons of the JSON format against the original's raw
process-memory dump, not claims that all combinations have been dynamically
tested. Invalid JSON gets a distinct error; an unsupported version or any
schema/consistency failure gets the shared invalid-or-unsupported error.
Serialization uses a separate invalid-current-state error. Storage API errors
and browser file errors are handled by the UI. [save.ts:1](src/save.ts#L1),
[dumpgame.c:53](../debian-source/bsdgames-2.17/trek/dumpgame.c#L53).

| Validation branch | Web requirement; original dump difference |
| --- | --- |
| Shape and basic values | Versions 1–20 only; known length, skill, ship and loss values; 8×8 quadrants, 10×10 recognized sector characters, bounded integer coordinates, finite dates/resources, nonnegative safe-integer counters, booleans and correctly shaped collections/repair records. The original does not parse a JSON schema. |
| Resources and terminal state | Values must fit ship capacities; warp is 1–10, initial date is a valid century, start/date ordering holds, skill determines initial Klingon power, and remaining Klingons are at most 127. Victory agrees with zero Klingons; promotion, termination, self-destruct, replacement-ship and live-resource conditions must be consistent. These checks exclude some possible original overflow/negative-crew states (M13, M23, M33, M44, M46). |
| Map and population | One ship occupies its stated sector; quadrant and local sector counts agree for enemies, bases, systems, stars and holes; enemy positions are distinct and powers positive and bounded. Galaxy Klingon totals and unique valid base locations match, and sector capacity is reserved for the ship. A supernova quadrant has no surviving objects in the web representation (M26–M27). |
| Systems and communications | Systems are known and unique, with global destruction limits; active distress and base-attack positions are unique and refer to matching live systems/bases. Pending loss records are unique and refer to an absent base or a destroyed system in a supernova quadrant. The original's event slots, hidden flags and stale references need not meet these invariants (M05–M06, M24, M38). |
| Equipment and time | Docking requires an adjacent base and down shields/cloak; damaged shields cannot remain up; the replacement ship cannot cloak or have cloak/shuttle repair dates. A mission that is neither won, lost nor terminated rejects scheduled dates before the current date; equality is permitted. The original tracks repairs as events and can retain unavailable-device repairs (M07, M32). |
| Seed metadata and migration | A known mission seed requires RNG state, and a known opening-attack setting requires a seed. Missing fields are filled by version as above before validation; legacy fractional enemy power is accepted if finite and within bounds. A raw original dump is not accepted. |

Use the predicates in [save.ts:24](src/save.ts#L24) and
[save.ts:85](src/save.ts#L85) as the exact authority when adding a
compatibility profile: the summary above does not replace tests of each
predicate, boundary, migration and interaction.

#### Individual save-validation branches

The table below inventories the predicates in the current web loader and
serializer. For each rejection case, test both loading and serializing where
the input can be represented as a `Game`; loading must give the shared
invalid-or-unsupported message, while serialization must give the distinct
invalid-current-state message. Original dumps do not use these JSON
predicates. The cases are source-derived; they are not all dynamically
reproduced.

| Branch | Acceptance boundary or invalid mutation |
| --- | --- |
| Envelope | Malformed JSON has its own error; a non-object envelope or a version outside the exact integers 1–20 is rejected. Extra envelope properties are not rejected. |
| Enumerations and positions | Length, skill, ship and loss reason must be recognized. Quadrant and sector coordinates must be two-element integer arrays in 0–7 and 0–9 respectively. |
| Galaxy shape | Exactly eight rows of eight objects; stars −1–9, holes 0–100, Klingons 0–9, bases 0–1, with nullable string system and nullable integer chart value 0–1099. |
| Sector shape | Exactly ten rows of ten characters chosen from the defined sector symbols. Unknown symbols are rejected. |
| Enemy shape | Coordinates are integers 0–9; power is finite and positive, and cannot exceed the skill's initial enemy power. Fractional positive power is accepted. |
| Collection shape | Base locations and pending base losses contain bounded quadrant pairs; pending system losses contain bounded pairs and recognized names; active base attacks need finite destruction dates and boolean `reported`; system calls need bounded pairs, names, boolean flags and nullable finite dates. A non-occupied call requires a date, and at most five calls are accepted. |
| Scalars | Dates, time, energy, shields, warp and life-support reserves must be finite. Counters, supplies, crew, brig space and initial enemy power must be nonnegative safe integers; all state flags must be booleans. |
| Equipment and metadata shape | Repair and scheduled-event dates are nullable finite numbers; the repair record must contain every known device. Seed and RNG state are nullable uint32 values; opening-attack metadata is nullable boolean; promotion is nullable string. Warp must be between 1 and 10 inclusive. |
| System inventory | Live system names are recognized and unique; live systems plus destroyed systems cannot exceed the fixed system count. Remaining positive star counts plus recorded destroyed stars and systems cannot exceed 576. |
| Seed relationships | A known mission seed requires an RNG state; a known opening-attack setting requires a seed. RNG state without a seed is accepted. |
| Ship on map | Exactly one `E` cell must exist, at the stated sector, including for the replacement ship, whose visual symbol is derived separately. |
| Victory and promotion | Victory is equivalent to zero global Klingons and cannot coexist with a loss. A promotion requires victory and the exact promotion string for the skill; the loader does not re-evaluate the score and other in-game promotion predicates. |
| Termination and self-destruct | Termination cannot coexist with victory, loss or self-destruct. Self-destruct requires either victory or the destruct loss; that loss requires self-destruct. |
| Replacement ship | The Fairie Queene cannot have a promotion or capture loss and requires the skill-dependent delivered-captive minimum. It cannot be cloaked or have cloak/shuttle repair dates. |
| Active-state resources | Unless won or lost, energy, remaining time and crew must be positive, life-support reserves nonnegative and the current quadrant not supernova. This check also applies to terminated missions. |
| Pending-date boundary | A mission that is neither won, lost nor terminated rejects scheduled events, repairs, base attacks and system calls earlier than its stardate; equal dates are accepted. Ended missions do not have this past-date restriction. |
| Dates and capacities | The initial date is an integer century from 2000 to 3900; current date is not before it. Energy is a safe integer no greater than ship capacity; shields, torpedoes, brig and crew cannot exceed capacities; reserves cannot exceed skill capacity; global Klingons cannot exceed 127. |
| Quadrant consistency | A supernova quadrant cannot retain enemies, base, holes or system. An ordinary quadrant must reserve a sector for the ship, and a named system requires a positive star count. |
| Defense and docking | Docking requires shields and cloak down and a base in one of the eight adjacent cells. Raised shields cannot have a pending shield repair. |
| Global populations | The sum of quadrant enemies must equal the global count. Base-location count equals the galaxy's base count, its entries are unique and identify bases, and current plus player-destroyed bases cannot exceed the skill limit. |
| Active distress links | Base attacks have distinct quadrant positions and refer to existing bases. System calls have distinct positions and their stored names match the systems in those quadrants. |
| Pending loss links | Pending system-loss positions and names are each unique; the name is absent from the galaxy and the recorded quadrant has no system and is supernova. Pending base-loss positions are unique and no longer contain bases. |
| Local enemies | Local galaxy count, enemy-list length and `K` cell count agree; enemy coordinates are unique and each points to a `K` cell. |
| Local objects | The base count equals the number of `#` cells. In a live quadrant, star/system and hole cells match its counts and system field; in a supernova quadrant every non-ship cell must be empty. |
| Unknown properties | Validation requires known fields but does not prohibit extra properties on the envelope, game, quadrants, enemies, events or repair record. Older-version migration overwrites fields introduced after that version even if supplied in the input. |

Use paired values immediately below, at and above each numeric boundary,
plus mutations that violate only one relationship where possible. A passing
single-field case is not evidence that all cross-field combinations have
been exercised. A controlled run against one seeded mission rejected 49
invalid envelope, shape, range and relationship mutations with the expected
shared error; it accepted both warp endpoints, an event exactly at the
stardate, extra properties and RNG state without a seed. Malformed JSON
produced its distinct error. Some rejected mutations violated more than one
predicate, and the run did not cover all combinations or serialization errors.

### Loss-reason wording map

The original reason table is in [lose.c:55](../debian-source/bsdgames-2.17/trek/lose.c#L55);
web descriptions are in [game.ts:853](src/game.ts#L853). The web adds its
generic mission-failure prefix and punctuation to every reason. The table
records additional semantic or presentation differences without duplicating
the original prose.

| Cause / web reason | Difference beyond the generic wrapper |
| --- | --- |
| Time / `time` | Same basic time-exhaustion explanation; capitalization and surrounding layout differ. Both omit the killed penalty. |
| Energy / `energy` | Same basic energy-exhaustion explanation; capitalization and layout differ. |
| Attack / `attack` | Original gives a generic destruction reason; web attributes destruction to the Klingon attack. |
| Negative-energy barrier / `barrier` | Original names the negative-energy barrier; web calls it the galactic barrier and states destruction. |
| Player-caused nova / `nova` | Original attributes the destruction to the player's action on a star; web says only that a nova destroyed the ship. |
| Supernova / `supernova` | Original describes being caught; web describes destruction. |
| Life support / `lifeSupport` | Original describes the crew's resulting fate; web reports exhausted reserves. |
| Help rematerialization / `rematerialization` | Both identify inability to rematerialize, with different sentence structure. |
| Excessive warp / `warp` | Both identify hull implosion; web adds the high-warp cause, while the original uses attention/control characters and a special display. |
| Star collision / `star` | Original describes burning in a star; web describes a collision. |
| Self-destruct failure / `destruct` | Original describes a self-destruction that failed to achieve its goal; web reports the sequence's completion within the generic failure wrapper. |
| Captured after abandonment / `captured` | Original adds a graphic consequence of capture; web reports capture without it. |
| No crew / `crew` | Original identifies the last crew member dying; web describes running out of crew. |

### Controlled end-game transcript comparison

The original self-destruct routine checks computer damage before producing
any countdown. With a working computer it prints counts 10 through 6, asks
for password verification, and either aborts or prints counts 5 through 0,
the destruction announcement, individual Klingon kills, and the win or
loss and score. Web validates its explicit yes/no argument, checks computer
damage, and either cancels or prints its destruction and outcome messages
without a password or countdown. The UI adds a confirmation before submitting
the command. See [destruct.c:72](../debian-source/bsdgames-2.17/trek/destruct.c#L72),
[game.ts:923](src/game.ts#L923), and [game.ts:2230](src/game.ts#L2230).

Complete outputs were captured from the isolated original self-destruct
routine and corresponding web commands for damaged computer, rejected
authentication/cancellation, successful destruction with a surviving last
enemy, and destruction of the last enemy. With 20 crew, energy 10 and an
enemy at distance 1, power 250 produced loss and a −920 score in both;
power 200 produced victory and a 42 score in both. The original additionally
printed the countdown, password prompt, control characters and aligned
score; web used its compact messages and colon-separated score. The original
retained crew 20 and recorded 20 deaths, while web recorded crew 0 and 20
casualties. The original harness used the real parser and end-game routines
but replaced sleeps; its transcript ends at `longjmp`, before the main-loop
another-game prompt. Directly configured stale original distances and their
different outcomes are M68. These tests complement the 48 promotion cases,
13 loss-code comparisons, overflow boundaries and per-reason wording map;
they are not an exhaustive set of full interactive game transcripts.

### Original output-site cross-check

The following index prevents a reviewer from overlooking a source file. Each
number is a source line containing a detected output or input-prompt call;
debug-only calls are included. It is an **index, not a comparison result**.
A static cross-check of the original C files found all 281 direct `printf`
sites and the five `errx`/`warn` sites in this index. This does not establish
complete wording coverage: strings passed through variables/tables, wrappers,
multi-line expressions, other APIs and actual conditional transcripts still
need separate examination. The W-family mapping above gives the corresponding
web area.

[audit-index.test.mjs](test/parity/audit-index.test.mjs) makes the direct-call
cross-check repeatable and checks local link targets, line-anchor bounds and
line numbers in citation labels. It masks C comments and literals, detects
named calls even when the opening parenthesis is on another line, and also
checks 45 input-reader candidates (40 calls and five definitions). A separate
check finds no `vprintf`, `vfprintf`, `dprintf`, `fwrite` or `syslog` calls
and no macros naming the checked output APIs; the three `write` calls write
to the created dump file. It does not prove that a linked line supports a
claim, that every output branch has a web comparison, or that indirect calls,
unlisted APIs and strings passed through variables are covered.

| Original file | Detected lines |
| --- | --- |
| [abandon.c](../debian-source/bsdgames-2.17/trek/abandon.c) | 80, 86, 89, 94, 100, 107, 108 |
| [attack.c](../debian-source/bsdgames-2.17/trek/attack.c) | 97, 115, 138, 140, 144, 147, 155, 168, 183 |
| [autover.c](../debian-source/bsdgames-2.17/trek/autover.c) | 68, 69 |
| [capture.c](../debian-source/bsdgames-2.17/trek/capture.c) | 70, 74, 80, 98, 103, 106, 110, 116 |
| [check_out.c](../debian-source/bsdgames-2.17/trek/check_out.c) | 68, 73 |
| [computer.c](../debian-source/bsdgames-2.17/trek/computer.c) | 130, 135, 136, 139, 140, 143, 148, 155, 157, 160, 162, 164, 166, 169, 170, 180, 186, 200, 203, 209, 212, 221, 231, 236, 240, 243, 248, 253, 258, 264, 276, 283, 290, 354 |
| [damage.c](../debian-source/bsdgames-2.17/trek/damage.c) | 72, 96 |
| [dcrept.c](../debian-source/bsdgames-2.17/trek/dcrept.c) | 77, 90, 91, 97, 105 |
| [destruct.c](../debian-source/bsdgames-2.17/trek/destruct.c) | 77, 80, 86, 87, 92, 95, 98, 105, 106, 109 |
| [dock.c](../debian-source/bsdgames-2.17/trek/dock.c) | 69, 90, 143 |
| [dumpgame.c](../debian-source/bsdgames-2.17/trek/dumpgame.c) | 94, 134 |
| [dumpme.c](../debian-source/bsdgames-2.17/trek/dumpme.c) | 74, 78, 79, 90 |
| [dumpssradio.c](../debian-source/bsdgames-2.17/trek/dumpssradio.c) | 65, 74, 81 |
| [events.c](../debian-source/bsdgames-2.17/trek/events.c) | 130, 177, 178, 234, 235, 256, 296, 323, 325, 419, 433, 434, 435, 449 |
| [getcodi.c](../debian-source/bsdgames-2.17/trek/getcodi.c) | 60, 65 |
| [getpar.c](../debian-source/bsdgames-2.17/trek/getpar.c) | 54, 63, 69, 78, 87, 93, 110, 115, 124, 140, 158, 162, 165, 189, 203, 215, 219 |
| [help.c](../debian-source/bsdgames-2.17/trek/help.c) | 81, 87, 91, 131, 140, 157, 167 |
| [impulse.c](../debian-source/bsdgames-2.17/trek/impulse.c) | 60, 64, 73, 75, 77, 83, 85, 87 |
| [initquad.c](../debian-source/bsdgames-2.17/trek/initquad.c) | 84 |
| [kill.c](../debian-source/bsdgames-2.17/trek/kill.c) | 66, 131, 137, 138, 167, 181, 214, 224 |
| [klmove.c](../debian-source/bsdgames-2.17/trek/klmove.c) | 84, 141, 180 |
| [lose.c](../debian-source/bsdgames-2.17/trek/lose.c) | 80; also inspect loss-reason string table |
| [lrscan.c](../debian-source/bsdgames-2.17/trek/lrscan.c) | 68, 74, 76, 82, 86, 91, 97, 104, 109, 112 |
| [main.c](../debian-source/bsdgames-2.17/trek/main.c) | 225, 232, 238, 242, 249 |
| [move.c](../debian-source/bsdgames-2.17/trek/move.c) | 99, 124, 146, 156, 173, 203 |
| [nova.c](../debian-source/bsdgames-2.17/trek/nova.c) | 69, 76, 138 |
| [out.c](../debian-source/bsdgames-2.17/trek/out.c) | 50, 56, 58, 60, 61 |
| [phaser.c](../debian-source/bsdgames-2.17/trek/phaser.c) | 115, 119, 123, 128, 129, 139, 145, 149, 154, 159, 173, 179, 180, 188, 194, 198, 210, 213, 216, 217, 222, 251, 284, 295, 297, 299, 313, 366, 368, 369, 384 |
| [play.c](../debian-source/bsdgames-2.17/trek/play.c) | 109 |
| [ram.c](../debian-source/bsdgames-2.17/trek/ram.c) | 63, 69, 75, 77, 81, 89, 95 |
| [rest.c](../debian-source/bsdgames-2.17/trek/rest.c) | 68, 74, 76 |
| [schedule.c](../debian-source/bsdgames-2.17/trek/schedule.c) | 75, 86, 111, 134 |
| [score.c](../debian-source/bsdgames-2.17/trek/score.c) | 56, 59, 66, 71, 75, 80, 84, 87, 90, 93, 97, 101, 104, 105 |
| [setup.c](../debian-source/bsdgames-2.17/trek/setup.c) | 95, 105, 108, 111, 171, 304, 306, 307, 309, 310 |
| [setwarp.c](../debian-source/bsdgames-2.17/trek/setwarp.c) | 59, 63, 67, 71 |
| [shield.c](../debian-source/bsdgames-2.17/trek/shield.c) | 86, 107, 112, 117, 123, 125, 126, 132, 134, 136 |
| [snova.c](../debian-source/bsdgames-2.17/trek/snova.c) | 118, 123, 125, 135, 136, 160 |
| [srscan.c](../debian-source/bsdgames-2.17/trek/srscan.c) | 88, 99, 102, 105, 107, 114, 116, 117, 119, 125, 128, 130, 133, 136, 139, 142, 151, 154, 157, 160, 163, 166, 169, 173, 174, 175, 179, 181, 184, 186, 187, 190, 192 |
| [torped.c](../debian-source/bsdgames-2.17/trek/torped.c) | 85, 92, 97, 105, 120, 124, 128, 156, 158, 159, 166, 169, 176, 187, 209, 242, 244, 246 |
| [visual.c](../debian-source/bsdgames-2.17/trek/visual.c) | 79, 90, 98, 106 |
| [warp.c](../debian-source/bsdgames-2.17/trek/warp.c) | 92, 97, 109, 111, 123, 125, 148, 150, 152, 156, 170, 189, 200 |
| [win.c](../debian-source/bsdgames-2.17/trek/win.c) | 69, 79, 81, 85, 87 |

The five non-`printf` diagnostic sites have no identical web output:

| Original branch | Web comparison and evidence limit |
| --- | --- |
| `damage` cannot find the repair it just detected | C exits with a device-index diagnostic; the two searches use the same event predicate, so ordinary single-threaded reachability is not established. Web stores repairs directly and has no corresponding search/error. [damage.c:78](../debian-source/bsdgames-2.17/trek/damage.c#L78), [game.ts:777](src/game.ts#L777). |
| `dumpgame` cannot create its fixed file | C emits a system-error warning and returns; web reports browser storage/export errors using different wording. [dumpgame.c:93](../debian-source/bsdgames-2.17/trek/dumpgame.c#L93), [App.vue:182](src/App.vue#L182). |
| More than one remaining process argument | C exits with `arg count`; browser setup has no equivalent process-argument interface. [main.c:231](../debian-source/bsdgames-2.17/trek/main.c#L231). |
| No free event slot | C exits with an event-and-parameters diagnostic; the web does not impose that shared 25-slot limit (M28). [schedule.c:85](../debian-source/bsdgames-2.17/trek/schedule.c#L85), [game.ts:1314](src/game.ts#L1314). |
| Device damage probabilities do not sum to 1000 | C exits with the computed sum; normal setup assigns the ordinary weights and this is an invariant/corruption diagnostic, not a demonstrated normal mission path. Web has fixed selection weights and no corresponding setup diagnostic. [setup.c:167](../debian-source/bsdgames-2.17/trek/setup.c#L167), [game.ts:1550](src/game.ts#L1550). |

## Command coverage map

All 23 original top-level names have a web implementation or adaptation; this
is **not** evidence that all their branches match.

| Original command(s) | Web area | Relevant findings |
| --- | --- | --- |
| `abandon` | `abandon`, parser | M09–M10, W15 |
| `capture` | `capture` | W14 |
| `cloak`, `shield` | `setCloak`, `setShields` | M02, W08 |
| `computer` | `chart`, `trajectory`, `computerCourse`, `computerMove`, `computerEstimate`, parser | M07, M10, M12, W06, W19 |
| `damages` | `damageReport` | W07 |
| `destruct`, `dump`, `terminate` | `selfDestruct`, parser, browser save UI | M11, W18 |
| `dock`, `undock`, `help` | `dock`, `setDocked`, `callForHelp` | M05–M06, W15 |
| `impulse`, `move`, `ram`, `warp` | `navigate`, `navigateResolved`, parser | M02, M07, M12–M13, W09–W10 |
| `lrscan`, `srscan`, `status`, `visual` | corresponding scan/status functions | M14, W03–W05 |
| `phasers`, `torpedo` | weapon functions | M18–M19, W12–W13 |
| `rest` | `rest`, `advanceTime` | M03–M07, W16–W17 |

### Command-keyword comparison

The minimum original abbreviations are listed below. The web uses the same
minimums for these names except that it also accepts every prefix of
`abandon`, starting with `a`. It accepts `shields` as well as `shield`.
Original matching is case-sensitive and accepts additional characters after
a complete keyword; web lowercases keywords and ordinarily rejects such
suffixes. In particular, original `shield` also accepts `shields` as a
suffix, not as a separate table entry. These rules describe keyword dispatch,
not parameter parsing or the effects of the selected command.

| Original minimum | Complete top-level name |
| --- | --- |
| `abandon`, `ca`, `cl`, `c` | `abandon`, `capture`, `cloak`, `computer` |
| `da`, `destruct`, `do`, `help` | `damages`, `destruct`, `dock`, `help` |
| `i`, `l`, `m`, `p` | `impulse`, `lrscan`, `move`, `phasers` |
| `ram`, `dump`, `r` | `ram`, `dump`, `rest` |
| `sh`, `s`, `st` | `shield`, `srscan`, `status` |
| `terminate`, `t`, `u`, `v`, `w` | `terminate`, `torpedo`, `undock`, `visual`, `warp` |

For computer requests the corresponding minimums are `ch` for `chart`,
`t` for `trajectory`, `c` for `course`, `m` for `move`, `s` for `score`,
`p` for `pheff`, `w` for `warpcost`, `i` for `impcost`, and `d` for
`distresslist`. Table order matters when prefixes overlap: `c` selects the
top-level computer, not capture or cloak; `s` selects short scan, not shield
or status; and computer `c` selects course, not chart.

A harness linked the original `getcodpar` and loaded the 23 top-level and
nine computer table entries from C source. It compared all distinct prefixes,
an `extra` suffix and an uppercase spelling for each entry with isolated web
commands on one seeded mission: 172 top-level and 79 computer probes. The
observed keyword differences were the six short `abandon` prefixes, original
acceptance of the tested suffixes, and web acceptance of the tested uppercase
names. The harness compared dispatch/output fingerprints, not full command
transcripts, state transitions or arbitrary suffixes. On an invalid keyword C
prints `invalid input; ? for valid inputs`, discards the rest of the line and
reprompts; the web returns a command-not-implemented or computer-usage
message. See [play.c:59](../debian-source/bsdgames-2.17/trek/play.c#L59),
[computer.c:93](../debian-source/bsdgames-2.17/trek/computer.c#L93),
[getpar.c:97](../debian-source/bsdgames-2.17/trek/getpar.c#L97) and
[game.ts:2207](src/game.ts#L2207); M10 also covers the wider parser mismatch.

For EOF, an isolated harness called the original keyword, integer, floating,
yes/no and string readers with empty input and with a newline followed by
EOF. All five timed out on empty input; all five printed their prompt and
exited with status 1 for newline then EOF. A complete keyword, integer,
yes/no or string immediately followed by EOF returned normally, while an
integer consisting only of `-` timed out during retry. `skiptonl` returned
on a newline but timed out on empty input or a non-newline character followed
by EOF. The original float parser also accepted `nan` and `inf` in this
isolated test; web movement/rest commands reject non-finite numeric input.
These results are for the audited build, use a 0.2-second per-process
timeout, and do not enumerate all terminal buffering and partial-input
conditions. They substantiate M49 rather than requiring the web to hang.

### Parameter readers and dispatch branches

The original play loop resets its per-move flags, discards the remainder of
the preceding line, reads a coded command, then processes events, attack and
condition checks in that order. Termination instead jumps to the new-game
flow. Web tokenizes complete, lowercased commands, with a special
semicolon-separated computer batch; its per-request execution boundaries
differ as M41, and its unchanged-command shortcut affects condition cleanup
as M15. See [play.c:96](../debian-source/bsdgames-2.17/trek/play.c#L96)
and [game.ts:2164](src/game.ts#L2164).

| Reader branch | Original behavior and web comparison |
| --- | --- |
| Keyword and yes/no | The required abbreviation must match in case; a complete keyword accepts extra suffixes. A standalone `?` prints the available table, invalid words discard the line and retry, and the prompt depends on buffered newline state. Web uses case-insensitive complete tokens and usage/help responses; its additional abbreviation and inline-help differences are M10 and M66. |
| Integer and float | `scanf` reads a numeric prefix. The following character is consumed unless it is newline or semicolon, which is pushed back; a following period causes an invalid-number message and retry. Web parses whole tokens and rejects non-finite values. M63 and M69 cover examples. |
| Course and distance | Original `getcodi` silently rejects courses outside 0–360 and distances outside `(0,15]`; NaN is an exception to that comparison as M69. Web returns a usage or validation message. |
| String | The original skips to a recognized starting character, then reads up to the supplied length and, with the delimiter set used by Trek, stops at space, tab, newline or semicolon. Setup and self-destruct use a 14-character password/code; web uses seed and confirmation controls instead. |
| Delimiter | `readdelim` skips literal spaces, consumes the requested delimiter if present, and otherwise pushes the first non-space character back. A tab is not skipped by this helper. Web handles its supported punctuation through command-specific syntax, not this stream reader. |
| Device failure | Original `check_out` reports the device through `out`, then either fails or announces use of a starbase substitute; `out` selects singular/plural from the device name's last character. Web uses device-specific responses and does not have the original officer/error-placeholder table. |

An original-reader harness checked 17 boundary cases: numeric-prefix and
period retry, NaN/infinity, yes/no suffix and uppercase retry, string
truncation and starting punctuation, space/tab delimiter behavior, and
course/distance boundaries. For example, C accepted `10x 0.1` as course
10 and distance 0.1, while web returned its move usage line; C discarded
the initial `+` of a string and accepted only the first 14 characters of
a longer one. An `out` harness printed all 16 original device entries,
including the two error placeholders; the four starbase-substitution devices
were checked separately above. These isolated reader checks are not complete
interactive command transcripts; EOF, libc, terminal and debug-build
limitations described elsewhere still apply.

### Random endpoints and event scheduling

The original `ranf(max)` returns zero without drawing if `max <= 0`; otherwise
it shifts the C library's `rand()` right five bits and reduces modulo `max`.
`franf()` uses the low 15 bits divided by 32767, so both zero and one are
possible. Web `randomInt` instead floors a validated `[0, 1)` sample times
the bound; `randomValue` rejects negative, non-finite and one-or-greater
samples. These functions do not imply matching distributions or random-stream
consumption (M08 and M17).

On this build an original `ranf.o` harness injected `rand()` values 0, 31,
32 and 2147483647: `ranf(10)` returned 0, 0, 1 and 3, while `franf` returned
0, approximately 0.0009461, 0.0009766 and 1 respectively. Calls with bounds
0 and -1 consumed no random draws. In a separate controlled supernova
scheduling comparison at stardate 3200 and mission time 8, both original
`xsched` and web setup scheduled `3202.7725887222396` for 0.5 and
`3200.000122075901` for 32766/32767. At zero, original scheduled positive
infinity while web scheduled the finite date `6177.760287685525`; at one,
original scheduled exactly 3200 while web rejected the sample. With
`1 - Number.EPSILON`, web scheduled `3200.000000000001`, strictly after the
current date. Negative, `NaN` and infinity were also rejected by web setup.
The C runs called scheduler/RNG routines with injected draws, not a complete
mission; invalid web samples are API tests, not outputs of `Math.random`.
Floating output and original libc behavior are platform-dependent. See
[ranf.c:45](../debian-source/bsdgames-2.17/trek/ranf.c#L45),
[schedule.c:151](../debian-source/bsdgames-2.17/trek/schedule.c#L151) and
[game.ts:190](src/game.ts#L190). Keep finite/progress guarantees when
addressing classic compatibility.

### System-name lookup and local distress visibility

Original `systemname` returns no name for index zero; an ordinary quadrant
indexes `Systemname`, while a distressed quadrant first treats its low six
bits as an event-slot index and reads that slot's system-name index. It does
not validate the slot's event type or whether the slot is still occupied.
The web instead stores a name directly on the quadrant and distress record,
with validation requiring the two to match. The stale-slot consequences are
M38; malformed out-of-range C indices are unsafe and should not be emulated.

A C harness exercised no name, all 31 normal names, and all 31 names through
each of 25 distressed event slots: 806 named cases. All original names were
recognized by the web, whose system count is also 31. With each original
name installed in the current web quadrant, checks of the local-system label
and known-distress list passed for both `reported` values, including all
775 name/slot combinations. These were synthetic direct states, not full
missions. Both original short scan and the web local-system label display
`Distressed Starsystem <name>` for a local call even if the corresponding
radio report was hidden; the web's separate known-distress list filters
unreported calls. Scanner availability, scan layout and unrelated event
cleanup have separate coverage. See
[systemname.c:54](../debian-source/bsdgames-2.17/trek/systemname.c#L54),
[srscan.c:189](../debian-source/bsdgames-2.17/trek/srscan.c#L189),
[game.ts:70](src/game.ts#L70) and [game.ts:411](src/game.ts#L411).

### Attack guards and single-enemy movement

A controlled comparison of 1,152 synthetic attacks called the original
`attack`, `klmove` and `compkldist` routines and an instrumented web
`klingonAttack`. The original damage and scheduler routines were linked but
not exercised by these noncritical hits. It varied docking, three cloak states
(off, not ready and ready), short-scan damage, shields, resting, enemy power
19/20/250 and eight injected random streams. Ship and enemy started at
`4,5` and `4,6` in quadrant `3,3`; the novice ship had 5,000 energy and
1,500 shields. Local enemy count, surviving enemy position and power, ship
energy and shields, random draw count, attack-announcement presence and
base-protection notice presence matched in every case. There were 256 attack
announcements, 192 protection notices and 704 cases with neither notice.
Separate original free-move, destroyed-quadrant and no-enemy guards and web
status/destroyed-quadrant/no-enemy checks consumed no random draws.

Another 3,960 direct single-enemy movement comparisons varied all 99
non-ship sectors, five phases (old and entry before/after, and departure
after), scanner damage, three possible intervening stars, destroyed versus
viable neighboring quadrants, enemy power 10 or 250 and deterministic
injected streams. The original `klmove` and `compkldist` routines and web
`moveKlingons` agreed on local enemy count and position, neighboring enemy
counts and chart values, movement-message presence and draw count. Across
these cases 933 enemies moved locally, 665 escaped and 877 movement messages
were emitted. A destroyed neighboring quadrant blocked escape; an intact
neighbor could receive an enemy. Scanner damage suppresses the announcement
and associated chart updates. Both comparisons used a 32-bit LCG
`state = (state * 1664525 + 1013904223) mod 2^32`, converted to a fraction
in `[0,1)` and injected into both implementations; they do not compare the
original and web RNG distributions. The attack seeds are
`index * 2654435761 mod 2^32` for indices 1–8; movement seeds are
`(x * 400 + y * 40 + phaseIndex * 8 + variant + 1) * 2654435761 mod 2^32`.
The original is run with an external timeout.

These are direct synthetic states, including combinations not established as
reachable or valid saves; they do not establish full-play reachability. They
check message presence, not complete wording. Multi-enemy movement and
ordering beyond the separate equal-distance pair check, distance history,
crowded destinations (M27), all critical/casualty outcomes, other movement
phases and event interactions remain separate.
See [attack.c:83](../debian-source/bsdgames-2.17/trek/attack.c#L83),
[klmove.c:90](../debian-source/bsdgames-2.17/trek/klmove.c#L90),
[compkl.c:67](../debian-source/bsdgames-2.17/trek/compkl.c#L67) and
[game.ts:1430](src/game.ts#L1430).

### Critical-hit device selection

For both ships, the web's ordered critical-damage weights match the original
setup and Fairie Queene redistribution respectively. A controlled comparison
tested every integer selection 0–999 for each ship: 2,000 attacks matched
the selected device, scheduled repair date, ship energy, surviving Klingon
power and eight controlled draws. Both had one stationary enemy at distance
one, shields down, impossible skill, a guaranteed critical hit and no
casualties. The original harness called `attack`, `damage`, `damaged` and
`schedule`, but stubbed Klingon movement while consuming the corresponding
draws; the web invoked `visual 90` with directly configured state. Place the
ship at `5,5`, the enemy at `5,4` with 1000 power, and use draws `0.99`,
`0.5`, `0.5`, `0.5`, `(selection + 0.5) / 1000`, `0.5`, `0`, `0.99` in
order. The common initial Klingon power is 1150, the attack date is 3200.05,
and starting ship energy is 5000 or 3000. This does
not cover movement, different skill levels, existing damage, shield absorption
or event interactions.

Another 216 synthetic attacks compared hits one unit below, exactly at and
one unit above the critical threshold for every skill and every integer
`ranf(12)` result. Critical/no-critical state, energy, warp-repair date and
draw count matched. These cases deliberately configure enemy power and the
common initial-power parameter independently of the selected skill, so some
are not valid saved states or demonstrated ordinary-play scenarios.
Movement was again stubbed in C while consuming matching draws; hit strength,
unshielded attack and repair were otherwise controlled. The ship and enemy
coordinates and common 1150-power parameter were as above; enemy power was
chosen to produce the requested integer hit with a 0.5 hit-strength draw.

The original separately announces `CRITICAL HIT!!!`, prints the original
device name followed by `damaged`, and, when raised shields are knocked down,
adds Sulu's warning. The web combines the critical-hit and web device name
into one message and lowers damaged shields without that separate warning.
Test those conditional messages as well as weights and state; see
[attack.c:149](../debian-source/bsdgames-2.17/trek/attack.c#L149),
[damage.c:68](../debian-source/bsdgames-2.17/trek/damage.c#L68),
[abandon.c:128](../debian-source/bsdgames-2.17/trek/abandon.c#L128) and
[game.ts:1548](src/game.ts#L1548).

For shield absorption, a separate 56-case comparison covered shields down,
up, being lowered and being raised; initial shield values 0, 1, 13, 149,
750, 1499 and 1500; and changing-shield draws 0, 0.5 and 32766/32767. It matched
ship energy, remaining shields, enemy power and draw count, including zero,
partial and complete absorption. The original harness called `attack` but
stubbed movement while consuming the matching draws; the web used `visual`
or a shield command in an equivalent directly configured state. One enemy,
one skill, a single noncritical hit and zero casualties were used. The
impossible-skill enemy had 497 power at distance one, producing a 224-unit
hit with a 0.5 hit-strength draw; the threshold draw was zero. This is
not coverage of multiple hits, damage to shield controls, movement or
casualty thresholds. C prints absorption as a percentage only when nonzero;
web prints absorbed units and effective damage even at zero (W11).

#### Attack and movement branch map

| Branch | Source comparison |
| --- | --- |
| Eligibility | C returns for a free move, no local enemies, a destroyed quadrant, or a ready cloak. Web's attack function has the latter three guards; its command paths decide when to call it instead of storing `Move.free`. Movement happens before the docked protection check in both. Resting suppresses the base-protection notice. |
| Movement phase | C indexes old-quadrant, entry and departure before/after probabilities and factors; web chooses the same six formulas. Departure-before has zero movement probability, but its probability draw still occurs. Both calculate a movement bound from enemy power after an attack, try an alternate sector when blocked, and may leave the quadrant. C's prior average distance and web's reconstructed distance can differ (M39, M42, M52). |
| Escape and scan | Both reject galaxy-edge, destroyed and nine-enemy destinations. Web also rejects destinations without sufficient sector capacity (M27). When short-range scanners are damaged both suppress the escape/move message and chart updates; normal scanner messages differ in punctuation. |
| Distance ordering | C recomputes distance, averages old and new values unless initializing, and stable-sorts by current distance. Web recomputes and sorts using `Math.hypot`; historical averages and some mathematically equal-distance orders differ (M45, M52). |
| Hit and shielding | Enemies below 20 power skip firing. For others, both draw hit strength and reduced enemy power, then apply shield fraction and optional shield-change factor; C reports a percentage only when absorption is nonzero, while web always reports absorbed units. C's shield-change flag can persist across a new game (M58). |
| Critical damage | Both compare the effective hit against `(15 - skill) * (25 - ranf(12))`, select a device using ship-dependent weights, and add repair time. A damaged shield control lowers raised shields; the original additionally announces the knockdown. |
| Casualties and loss | A maximum effective hit of at least 200 or total effective hits of at least 500 triggers a casualty draw; fewer than two casualties are ignored. Both record the full casualty count, but C can leave crew negative while web clamps to zero (M13). C checks energy during attack and crew afterward in `checkcond`; web checks attack energy and, outside resting, crew in its attack path. Life-support, rest and event ordering remain separate. |

Seventy-two additional synthetic, stationary attacks compared casualty
boundaries with shields down: single effective hits 199, 200 and 201, and
three-hit totals 499, 500 and 501 with no individual hit reaching 200.
For each, crew began at one or 387, and casualty draws were zero, 0.1,
`2 / (total * 0.015)` and values `1e-12` below and above it, and
`0.999999999999`. Original `attack` and web `klingonAttack` agreed on energy,
enemy powers, casualty count, casualty-message presence and draw count;
24 cases had casualties and 12 left original crew negative while web clamped
it to zero. The impossible-skill ship had 5,000 energy, and enemy power was
chosen to produce each hit using a 0.5 strength draw. Movement was stubbed
in both implementations, critical hits were excluded, and the web call was
marked resting to isolate attack-state comparison from later crew-loss
checks. These are not complete command/event transcripts.

### Docking adjacency and repair rescheduling

A controlled comparison covered every pair of distinct ship and base
sectors, with docking attempted both undocked and already docked: 19,800
cases per implementation. The 684 adjacent undocked cases replenished energy,
torpedoes, shields, crew and life support, delivered captives, reset defenses
and navigation calibration, and halved all 14 ordinary device repair
durations; undocking restored those durations. The other 19,116 cases left
those fields and dates unchanged. C called the actual `dock`, `undock`,
`dumpssradio`, `schedule` and `systemname` routines; web used the corresponding
commands. Each ship had one base, 14 distinct repair events, and no pending
distress or local enemies. The initial already-docked cases deliberately had
raised defenses to exercise guard ordering; they are synthetic and not valid
web saves. Durations were binary-exact values between 1 and 2.625 stardates,
so this does not exclude floating-point differences at other values (M61).

C's successful docking and undocking functions print no generic success line;
web announces docking and resupply, and announces undocking. For failed
docking C uses Chekov's already-docked or not-adjacent message, while web uses
the ship name. C marks successful undocking non-free and a later normal attack
may follow; the comparison used no enemies. Hidden and ghost radio reports,
repair event slot ordering, equipment substitution and retaliation remain
separate cases. See [dock.c:65](../debian-source/bsdgames-2.17/trek/dock.c#L65)
and [game.ts:575](src/game.ts#L575).

The original calls `check_out` for short-range scanners, long-range
scanners, the computer and torpedo tubes. A second 16-case comparison tested
each device healthy/damaged and docked/undocked. Both permitted the four
corresponding web commands when healthy or docked and rejected them when
damaged and undocked. C's damaged-device path first prints the responsible
officer's damage report, then, if docked, a separate starbase-substitution
line; web prints only its own substitution line in the docked case. The C
harness called `check_out` directly, while web ran `srscan`, `lrscan`,
`computer score` and a single non-burst `torpedo 90`; it did not compare
the complete original command transcripts or burst interruption. Other
device checks use `damaged` directly and cannot be inferred from this table.
See [check_out.c:56](../debian-source/bsdgames-2.17/trek/check_out.c#L56),
[out.c:46](../debian-source/bsdgames-2.17/trek/out.c#L46),
[game.ts:419](src/game.ts#L419) and [game.ts:1848](src/game.ts#L1848).

### Damage and delayed radio branch comparison

The original `damage` ignores nonpositive durations. For positive damage it
prints the original device name first, halves the added duration when docked,
and either schedules a new repair in the first free slot or reschedules the
existing device event; a damaged device with no matching event is fatal. Web
uses nullable repair dates and its callers supply the docked adjustment where
applicable; the internal update itself does not emit a message. Caller-specific
combat, collision, repair-completion and replacement-ship effects remain in
their own audit entries. See [damage.c:58](../debian-source/bsdgames-2.17/trek/damage.c#L58),
[damaged.c:50](../debian-source/bsdgames-2.17/trek/damaged.c#L50), and
[game.ts:777](src/game.ts#L777).

An original `damage` harness and an instrumented copy of the web's internal
date-update function compared 336 synthetic configurations: all 14 ordinary
devices, docked/undocked, previously damaged/healthy, three positive added
durations, and two prior dates (unused for healthy devices). Four earlier C
event slots were occupied. With the docked scaling supplied to web, all 336
resulting dates matched. These are isolated function tests rather than full
commands; other floating-point values can still differ as shown by M61.

The original damage report prints the header, then column headings only if a
repair exists, then events in slot order; otherwise it prints that all devices
are functional. Web prints a prose summary in fixed device order, with an
additional unavailable-equipment notice for the replacement ship. A 280-case
comparison of all 14 devices, both docking states and ten binary-exact
remaining durations found 112 matching pairs of displayed flight/docked
numbers and 168 differing pairs, including W22. This tests single repairs,
not every floating-point boundary or multi-event transcript.

For delayed radio output, C scans event slots in order. Non-hidden events
are ignored; hidden non-ghost events do not match its unmasked switch and
produce no report; hidden ghosts are unscheduled and printed as no-longer-
distressed system reports. Thus its return count is zero for these flag
combinations. Web emits pending system losses, then base losses, then
unreported base attacks, then unreported system calls, preserving array
order within each category; it clears pending losses and marks the active
calls reported. Docking first changes ship state, then web returns its
success line followed by these notices. C performs radio output after
resupply and defense changes but before rescheduling repairs, with no
generic docking-success line. See M05–M06, W15, W17,
[dumpssradio.c:51](../debian-source/bsdgames-2.17/trek/dumpssradio.c#L51),
[dock.c:100](../debian-source/bsdgames-2.17/trek/dock.c#L100), and
[game.ts:597](src/game.ts#L597).

Controlled isolated cases exercised all 12 combinations of three original
distress event types and hidden/ghost flags against corresponding synthetic
web docking records. C removed and printed only hidden ghosts; web cleared
pending losses and reported unreported live calls. With two hidden system
ghosts and one hidden base attack, reversing the original two system slots
reversed C's two messages, while web retained its system-array order and
then reported the base attack. Some flag combinations and directly installed
web records are not established reachable or valid saves; this is not a
complete event-creation or radio-repair/rest-interruption transcript.

### Help and abandonment controlled comparisons

An original `abandon` harness and web commands compared 1,152 synthetic
states across all six skills; replacement/original ship, docked/undocked,
shuttle and transporter damage, inhabited/uninhabited current quadrant, and
zero/one available base; and captive totals one below, exactly at and one
above the exchange requirement. Both selected the same 720 refusal,
288 capture and 144 exchange outcomes. Conditional crew-fate messages,
casualties, docking, ship type, energy, torpedoes and shields matched in
the fields compared. In 72 captured cases the recorded crew differed as M23:
C retained the old crew field and web recorded zero.

The original harness used `abandon`, `damaged` and `dock`, but stubbed
quadrant initialization, random placement, repair unscheduling, radio
delivery and the loss exit. Its replacement base was always the current
quadrant, with an empty landing area; the web independently initialized a
synthetic quadrant. This is a guard and threshold comparison, not a proof of
identical destination selection, placement, repair scheduling or complete
loss/replay transcripts. Some combinations, such as a docked ship with no
base or a replacement ship holding original-ship supplies, are not valid
ordinary states.

A second eight-case abandonment comparison used two candidate bases, choosing
each in turn, from docked and undocked starts with existing phaser and radio
repairs. The original ran actual `abandon`, quadrant placement, repair-event
removal and docking; radio delivery and enemy-distance recomputation were
stubbed. Both selected the same base, removed the tested repairs, restored
supplies and crew, and produced the same non-ship objects. At an interior
base, two occupied random landing attempts preceded C's landing at `4,5`,
while web selected `3,4` directly; C consumed 13 draws and web eight. At an
edge base, C rejected an out-of-bounds coordinate and an occupied base before
both landed at `1,1`; C consumed 12 draws and web eight. These are synthetic
states and two prescribed streams, not a distribution estimate or a test of
the web's crowded-quadrant fallback (M09). Complete radio, combat and
subsequent event behavior remain open.

A separate 112-case same-quadrant help comparison combined both docking and
radio states, a present/absent base, an interior/edge base, and seven scripted
random sequences. Ninety-eight cases were rejected by a guard, ten
rematerialized successfully and four lost after three attempts. The original
and web agreed on the guard or per-attempt success/failure, resulting
position, help count, ship energy and random-draw count. On each loss C left
the old sector empty while web restored its ship marker (M35). Two sequences
exercised five occupied landing selections, and an edge sequence exercised
an out-of-bounds first coordinate. These are isolated synthetic maps; only
the stated fields and conditional messages were compared.

For remote help, 25 controlled cases used five ordered pairs of bases and five
first probability draws. These included unequal distances, equal-distance
ties in both list orders and a more distant pair. The original `help`,
`initquad`, `sector` and `dock` routines and web commands agreed on selected
base, attempt outcomes, landing position and random-draw count. Both maps had
no enemies, stars or other objects; original distance recomputation, radio
delivery, real-time sleeps and the loss exit were stubbed. These cases do not
establish behavior in occupied quadrants, all probabilities, delayed events
or post-landing combat (M39). See
[help.c:79](../debian-source/bsdgames-2.17/trek/help.c#L79),
[abandon.c:76](../debian-source/bsdgames-2.17/trek/abandon.c#L76) and
[game.ts:628](src/game.ts#L628).

The reusable [harness.test.mjs](test/parity/harness.test.mjs) also compares
complete original and web transcripts and selected state for eight same-
quadrant cases: success after zero through four occupied landing attempts,
success on the second or third rematerialization attempt after five occupied
choices, and exhaustion after three such failures. Four further cases place
one Klingon and a base in a remote destination, compare the entire sector
map and enemy position/power, and test successful landing after an occupied
choice or loss after three probability failures. C and web agree on the
compared state except that a failed rescue leaves C's ship cell empty while
web restores it (M35). The actual original initialization, rescue and docking
routines run, but the original game loop, subsequent combat, concurrent
events and other remote placements are not covered. The fixed streams and
synthetic fixtures do not establish ordinary-play reachability.

Collision damage was compared in 768 controlled cases: six skills, both
ship types, original Klingon/base target branches and 32 injected random
streams. Original `ram`, `damage`, `damaged` and `schedule` ran against an
instrumented copy of web's internal collision-damage function. Casualties,
shield lowering, draw counts and corresponding ordinary-device repair dates
matched. C retained a negative crew count in 44 cases where web clamped it
to zero (M13). Across the replacement-ship cases, C scheduled 672 individual
cloak or shuttle repairs that web intentionally omitted (M32). These counts
include separate runs for each target; they are not independent probability
estimates. C target destruction, loss, sleeping and movement were stubbed,
and web's collision target handling was not part of this comparison.

Two additional isolated cases hit an ordinary star and an inhabited system.
The original `ram` routine and web `ram` command both took the fatal star
path before collision damage or random draws; the original loss exit was
stubbed. This does not cover target cleanup, a final-enemy victory, existing
damage, docked damage scaling, event interaction or full navigation
transcripts. See [ram.c:63](../debian-source/bsdgames-2.17/trek/ram.c#L63)
and [game.ts:795](src/game.ts#L795).

An additional 80 synthetic movement cases compared a non-final or final
Klingon, base, ordinary star or inhabited system, using warp with an
explicit ram or impulse with a damaged computer. Each target and engine was
tested with healthy/damaged navigation and radio, at novice and impossible
skill, using a constant 0.5 random stream. The original ran actual movement,
ramming, target destruction, damage scheduling, scoring and `win`/`lose`
exits. Web event advancement was stubbed; the original game loop and combat
were not run. For the compared fields, target counts, penalties, casualties,
energy, shields, repair dates, positions and random-draw counts agreed.
Forty-eight terminal cases had an empty original starting sector but retained
the web ship marker (M71); in the 32 nonterminal cases, the two compared map
cells and travel time agreed. This does not cover other random streams,
intervening events, retaliation, full transcripts or ordinary-play
reachability of every configured state.

The reusable [collision.test.mjs](test/parity/collision.test.mjs) compares
3,768 synthetic collisions across both ships, both original target branches
and all six skills. It includes every discrete casualty result with no
device damage, plus each of the 16 original device slots at selection rolls
19, 20 and 99, with eligible devices initially healthy or already damaged.
Each selected repair uses the same two duration draws; the test checks
casualties, crew, shields, individual repair dates, draw counts and selected
collision messages. C recorded negative crew in 408 cases where web clamped
it (M13), and scheduled 48 cloak/shuttle repairs for the replacement ship
that web omitted (M32). No repair-date rounding differences occurred in
these particular draws. The original target-destruction and loss routines
are stubbed and the web collision-damage function is isolated, so this is not
a comparison of actual movement, target cleanup, victory, timed events,
retaliation or complete transcripts.

The retained [ram-target.test.mjs](test/parity/ram-target.test.mjs) compares
ten additional impacts against the actual original `ram`, `killk` and `killb`
routines: a Klingon with and without a remote survivor, a base, a star and
an inhabited system, each with healthy and damaged navigation. It checks
target and population counts, base penalties, casualties, shields, terminal
outcomes, random draws and selected wording. The final Klingon ends the
mission before collision damage in both. C enters `ram` directly, while web
runs a movement command; C terminal exits and both combat paths are stubbed.
It does not compare the complete original movement turn, event history,
retaliation, all damage streams or full transcripts.

Another 192 base-collision cases used both engines and every skill, with
healthy/damaged navigation and radio, minimum/maximum casualty draws, and
device-selection draws 19 and 20 around the 20-percent no-damage boundary.
All selected-field comparisons above, including the 14 real device repair
dates and draw counts, matched. The impulse cases began with a damaged
computer, so its existing repair was also extended when selected. Each
selected damage duration used the same two 0.5 draws; other durations,
event-slot interactions and full combat were not exhausted.

Finally, six base-collision cases used both engines and crews of nine, ten
and eleven with ten casualties. Original `checkcond` and the real loss exit
were invoked after the move; the web checked the corresponding condition
after stubbed time advancement. Both lost at nine and ten and survived at
eleven; casualties, base penalty and other compared fields agreed. With nine
crew, C recorded -1 while web recorded zero (M13). Event handling and
retaliation were not exercised.

#### Rescue and collision output branches

This source-level map identifies the conditional output sites in the three
routines; it is not a set of complete event-bearing transcripts.

| Branch | Original output | Web output |
| --- | --- | --- |
| Help while docked | Uhura says the ship is already docked. | A concise already-docked sentence. |
| Help with damaged radio | `out` names Uhura and the damaged subspace radio. | `Subspace radio is damaged.` |
| Help with no base | Uhura reports no response from starbase. | `No starbase responds to the call for help.` |
| Help response | Names the responding quadrant; a remote destination is initialized before the response. | Names the responding quadrant, with punctuation. |
| Help attempts | Names each ordinal attempt, then `succeeds` or `fails`; success docks silently, aside from possible radio reports. | Numbers each attempt and includes the docking/supplies sentence and any queued reports. |
| Help exhausted | Reports the rematerialization loss and original score. | Reports the rematerialization loss and web score; the ended map differs (M35). |
| Abandon refused | Refuses the replacement ship or reports damaged shuttlecraft through `out`. | A concise Fairie Queene or shuttlecraft refusal. |
| Undocked abandonment | Announces officers' shuttle escape, then either crew deaths with the count or beaming to the named system. | Announces the same fate in shorter sentences; the recorded crew differs on capture (M23). |
| Abandonment captured | Prints the capture loss and original score, without replacement narration. | Prints the capture loss and web score, without replacement narration. |
| Abandonment exchanged | Announces the antiquated replacement ship; successful docking itself is silent except for possible radio reports. | Announces assignment and appends the docking/supplies sentence and queued reports. |
| Klingon collision | Alert and ramming line precede the Klingon-destroyed announcement. A final kill enters the original victory path before collision damage. | Ramming and destroyed lines precede the web victory path for the last enemy; no original alert. |
| Base collision | Alert, collision and base-destroyed lines precede the damage messages. Base penalties depend on navigation damage. | Base-destroyed line and aggregate damage message; a reported distress may additionally be nullified (M24). |
| Star or inhabited-system collision | Alert and two heat warnings precede the star-loss and score; collision damage is not applied. | Star-collision loss and score, without heat warnings. |
| Nonfatal collision damage | Announces heavy damage and casualties, then a line for each damaged device; shields are lowered without a separate success line. | A single heavy-damage/casualty/shields-down line; individual collision-device notices are omitted. |

See [help.c:79](../debian-source/bsdgames-2.17/trek/help.c#L79),
[abandon.c:76](../debian-source/bsdgames-2.17/trek/abandon.c#L76),
[ram.c:63](../debian-source/bsdgames-2.17/trek/ram.c#L63),
[game.ts:628](src/game.ts#L628) and [game.ts:1985](src/game.ts#L1985).

### Timed resource and repair-boundary comparison

The retained [deadline.test.mjs](test/parity/deadline.test.mjs) compares 400
short rests with binary-exact durations, remaining times and scheduled dates.
It covers a phaser repair, a snapshot, both events in either C slot order,
and no event. Original `events` and the web command agree on the time-loss
flag, stopping stardate, remaining time, repair status and notice, snapshot
flag and random-draw count in these cases. An event at or beyond the resource
deadline is not dispatched before loss; an event exactly at a short-rest
endpoint is also deferred. The test stubs original loss and unrelated
handlers, omits local enemies, and does not compare the full original
rest/score transcript, long-rest attacks or other fatal event effects.
Five further synthetic cases check nonpositive elapsed time and zero starting
resources. Original `events` does not lose for a nonpositive elapsed time;
web rejects the corresponding rest duration. With zero remaining resources
and a positive duration, C loses after advancing to the endpoint, whereas
web rejects the rest and its save validator rejects the starting live state.
The C fixture calls `events` directly, not the original `rest` parser.

The retained [occupation-tie.test.mjs](test/parity/occupation-tie.test.mjs)
compares a hidden system-occupation event and radio repair at dates before,
at and after each other and at a rest endpoint, with both C slot orders and
both web stop-on-distress choices. Among 24 synthetic cases, four runs
exhibited a stale original distress-slot reference (M38), eight web rests
were interrupted by a newly received report (M03/M05), and four differed in
whether a lost-contact message appeared. The C fixture is repeated for each
web stop choice; those repetitions are not independent original behaviors.
The test checks repair and selected report wording/order, occupation and
report flags, scheduled dates, remaining time and random draws. Original
events, radio dump and scheduling are real, but unrelated event handlers and
combat are stubbed. Other concurrent events, full transcripts and normal-play
reachability are not established.

An original `events` harness and web visual-scan commands compared 1,536
synthetic 0.05-stardate actions across all six skills; cloaked/uncloaked and
docked/undocked states; four initial energy and shield levels each; and
life support healthy or scheduled to repair before, exactly at, or after the
action endpoint. Energy, shield charge, reserves, repair status, cloak
readiness and the conditional repair-message branch matched. A repair before
the endpoint completed; one exactly at or after it remained pending.

Remaining-time values differed at the last bits in all 1,536 cases, consistent
with M34. For example, with initial stardate 3200, ten enemies and eight
stardates remaining, C computed `7.9499999999998181` after the action while
web retained the binary value printed as `7.9500000000000002`. Four further
near-deadline cases with five enemies showed the original loss versus web
survival at `0.0500000000001` time left, as described in M34. Both lost at
`0.0499999999999` and `0.05`, and both survived at `0.0500000000003`. The
corresponding web states were validated and round-tripped as saves; the
original loss routine was stubbed and ordinary-play reachability was not
established. The original harness ran `events`, `schedule` and `damaged` but
stubbed unrelated event handlers and attacks; the web had no local enemies
or due events other than the tested repair. Some cloak/docking and reserve
combinations are synthetic. Other event types, other lethal boundaries,
regeneration across multiple actions and full rest transcripts remain open. See
[events.c:91](../debian-source/bsdgames-2.17/trek/events.c#L91),
[events.c:444](../debian-source/bsdgames-2.17/trek/events.c#L444) and
[game.ts:1257](src/game.ts#L1257).

### Computer and short-scan controlled comparisons

The original `computer` routine and the web command produced the same
displayed phaser-effectiveness percentage for 1,501 ranges from 0 to 15 in
0.01 increments. Impulse energy estimates matched for distances 0, 0.001,
0.1, 0.5, 1 and 15; warp energy estimates, including the shields-up amount,
matched for those distances with factors 0, 1, 5, 6, 9 and 10 (zero uses the
ship's warp factor of 5). This comparison extracted the percentage and energy
values, not the displayed time or complete wording. The C harness used the
original parser and `computer`, with `score` and movement stubbed.

From the fixed starting position `3,3/4,5`, the displayed course and distance
matched for all 6,400 valid quadrant/sector destinations. This covers one
origin and direct absolute targets, not all origins, slash syntax, movement,
invalid inputs or effects. Nine synthetic charts rotating unknown, ordinary
and special scan values through the galaxy matched all 576 displayed cells,
including the current-position marker. Some assigned values are synthetic;
chart headings, scanner actions and chart-history reachability were not tested.
See [computer.c:109](../debian-source/bsdgames-2.17/trek/computer.c#L109)
and [game.ts:457](src/game.ts#L457).

Twenty-four explicit short-scan cases combined a healthy or damaged scanner,
docked or undocked, the previous status-display choice, and no option, yes or
no. Chart updates, scan availability and the persistent status choice matched;
docked damaged scanners used the respective starbase substitute. An additional
160 synthetic status-only states combined four assigned original conditions
and corresponding web states, five shield levels, shields raised/lowered,
shield damage and life-support damage. The
condition, displayed shield state and percentage, and life-support damage
indicator matched; both left the chart unchanged. These comparisons do not
establish original condition transitions, complete transcripts, all status
fields, automatic startup scans, event interactions or behavior for every
numeric boundary. See W04–W05, W07,
M14, M37, [srscan.c:61](../debian-source/bsdgames-2.17/trek/srscan.c#L61)
and [game.ts:387](src/game.ts#L387).

An additional 808 isolated trajectory cases combined each computer and
short-scanner damage state with docked/undocked operation and either no enemy
or one enemy at each sector, from ship sector `4,5`. The blocked device or
empty-list branch matched, and every permitted one-enemy case displayed the
same course and three-decimal distance. The overlapping ship/enemy case and
directly assigned equipment states are synthetic. This does not cover several
enemies, ordering after movement, events, or a full command transcript.

Fifteen synthetic values from 0 to 10.05 were assigned independently to
stardate, warp factor, remaining time and life-support reserves in a status-only
harness. On the audited libc and Node runtime, stardate formatting differed in
two cases, warp formatting in eleven, and time and reserves formatting in
four each. For example, at 0.125 C displayed 0.12 for the three two-decimal
fields while web displayed 0.13; at 0.001, C displayed 0.00 for time and
reserves while web displayed `<0.01`. Some assigned values are invalid mission
states; the experiment isolates formatting, not play reachability.

The same harness compared printed time estimates for eleven distances
(`0`, `0.00001`, `0.001`, `0.004`, `0.005`, `0.006`, `0.0125`, `0.125`,
`1.005`, `2.19`, `15`), once for impulse and with five warp factors
(`0`, `1`, `2.5`, `5`, `10`) for warp. Twenty-one of 66 formatted
time values differed: twenty used web's small-nonzero notation instead of
the original zero, and one displayed a midpoint differently. Energy estimates,
other numeric boundaries and full transcripts are separate comparisons (M59,
W06, W21).

#### Scan and computer output-field mapping

The following describes output sites and field rules, not proof of every
numeric input or event-bearing transcript.

| Original output branch or field | Web counterpart and distinction |
| --- | --- |
| Short scan device failure, base substitution, optional status and automatic fast/slow return | `shortScan` and command validation report unavailable equipment or substitution; the web has an explicit status option and different startup behavior (M14, W03). Original checking precedes the automatic fast-mode return. |
| Short scan row/column coordinates and sector symbols | Web supplies a compact grid without the original right-side row labels and footer; status is below rather than beside the grid. The current ship symbol is selected separately in web. |
| Short scan local inhabited system and distress indicator | `localSystemStatus` emits the system and distress label; original obtains the name through a quadrant/event reference, whereas web searches its distress array. Hidden-report behavior is covered by M05; stale or invalid references remain separately open. |
| Stardate and condition | Original prints a two-decimal date and condition, adding a cloaked indicator to that condition. Web displays date and condition together, and cloak on its own line; the respective rounding rules can differ (W21). |
| Position and warp | Both show quadrant/sector coordinates. Original displays warp to one decimal; web preserves a fractional value or adds one decimal for integers. |
| Energy, torpedoes and shield state | Both show energy, ammunition, damaged/up/down shield state and integer shield percentage. Web additionally shows shield units and capacity; original shield damage takes precedence over up/down in its panel. |
| Remaining enemies and mission time | Both show enemy count and remaining time. Original prints time to two decimals; web uses `formatStardates`, which distinguishes a nonzero value rounding to zero. |
| Life support | Both distinguish functional and damaged life support; only damaged support shows reserves. Web uses its small-nonzero time formatting for reserves. |
| Status-only extra fields | Original adds crew, available brig space, original enemy power, length and skill. Web includes those fields along with ship, equipment, navigation, cloak, casualty, captive and, when available, seed details. |
| Long scan title, grid, margins, edge cells and supernova marker | Web presents the same three-by-three content and updates scanned quadrants but omits the original framing and coordinate margins (W04). Scanner substitution and chart history are separate branches. |
| Visual scan direction, cell symbols and edge markers | Web describes each of three cells and coordinates rather than the original compact symbol sequence; both use `?` for out-of-bounds cells. A hole receives descriptive web text (W05). |
| Computer chart | Both show current position, unknown, supernova, known-base and numeric records; title and spacing differ, and records can diverge before display (M14, M25). |
| Computer trajectory | Both list target position, calculated course and distance, or say no target is present. Scanner and computer device checks occur before target output; wording and docked substitution differ. Multi-target order depends on enemy history (M45). |
| Computer course and move | Both calculate target course and distance; web's move adds a calculation line and confirmation options. Zero-distance, coordinate validation and multi-request action boundaries differ (M12, M36, M41). |
| Computer score | Both delegate to their respective score reports; score categories, precision and end-state access are covered separately (M67, W19, W21). |
| Computer phaser effectiveness | Both report an integer percentage for nonnegative finite ranges; web adds punctuation and explicit invalid-input feedback. Extreme numeric conversion and platform behavior are not inferred from ordinary probes. |
| Computer impulse and warp estimates | Both report estimated time and energy, including the shielded warp amount; input precision, tiny values, prompts and text differ. Floating-point association can also change the estimated integer energy (M59). |
| Computer distress list | Original prints visible events in slot order; web lists reported base calls followed by reported system calls. Empty-list and individual-call wording differ, and radio/ghost visibility is a separate mechanics difference (M05–M06, W06). |

#### Scanner and computer numeric and line-format rules

The scanner and computer routines' direct output sites were also compared
against their web counterparts, including the following details. This is a
source-level mapping, not a claim that every floating-point value or complete
event-bearing transcript has been executed.

| Output | Original | Web |
| --- | --- | --- |
| Device unavailable or substituted | `out` names the reporting officer and device, chooses `is`/`are`, then says `damaged`; when docked, `check_out` additionally prints `Using starbase` and the original device name. | The undocked failure is a single device-specific sentence. A docked substitute has a `Using starbase ...` line without the original officer report. Status and visual scans do not require the scanner. |
| Short-scan grid | A blank line and heading precede ten numbered columns; each numbered row ends with its row number, optional status appears alongside it, and the numbered footer follows the grid. A system or distressed-system line follows the footer. | Heading and numbered columns precede rows without right-hand numbers or footer. The system line and optional multi-line status follow the grid. |
| Status lines | Ten rows print date, condition and optional `CLOAKED`, position, warp, energy, torpedoes, shields, Klingons, time and life support in that order. Status-only adds crew, brig space, Klingon power, length and skill. | `status` groups date/condition, position/warp and energy/torpedoes/shields, rearranges life support and remaining enemies/time, and adds equipment, ship, casualties, captives and optional seed lines. The scan invokes the same expanded status when enabled. |
| Long scan | The heading and quadrant column numbers precede three bordered rows; missing quadrants use `*`, supernovas `///`, and ordinary values a width-three integer. | The heading precedes three ` | `-separated rows, with `*`, `///` and width-three ordinary values; original margins, border and quadrant labels are absent. |
| Visual | Original prints the first coordinate, three raw symbols (including a space for a hole), and the last coordinate. | Web prints `Visual scan:` and each of the three coordinates and values; it names a hole `black hole`. Both use `?` outside the sector map. |
| Chart | Original prints the full `Computer record of galaxy for all long range sensor scans` title, blank line, numbered margins and footer; current, unknown, supernova and known-base markers are `$$$`, `...`, `///` and `.1.`. | Web shortens the title to `Computer record of galaxy`, uses the same four markers and numbered margins, and omits the original blank line and trailing spaces. |
| Trajectory and course | Original prints each `Klingon at x,y` or origin/destination followed by `: course N  dist D`; an empty list says `No Klingons in this quadrant`. | Web uses the same course/distance labels, adds a period to the empty-list message, and uses its own device notices. Move also prepends a computer-course line or reports an already-reached target (M36). |
| Estimates | For zero distance and warp factor 0 with ship warp 5, original prints `Phasers are 98% effective at that range`, `Warp 5.00 distance 0.00 cost 0.00 stardates 6 (12 w/ shlds up) units`, or `Distance 0.00 cost 0.00 stardates 20 units`. | The corresponding lines are `Phasers are 98% effective at that range.`, `Warp 5.00 distance 0.00 costs 0.00 stardates and 6 energy units (12 with shields up).`, and `Impulse distance 0.00 costs 0.00 stardates and 20 energy units.` |
| Distress and score | Original begins the distress list with a blank line and iterates visible event slots; individual base/system notices and the empty-list line have no final period. Score delegates to `score`. | Web lists reported base attacks before reported system calls, uses rewritten notices with final periods, and delegates score to the web score routine. |

For numeric formatting, original scanner date/time/reserves and computer
estimate inputs/times use `%.2f`, scanner warp uses `%.1f`, and computer
course distance uses `%.3f`. Original energy, ammunition, shield percentage,
counts, course and estimate costs are integer conversions/`%d`. Web uses
`toFixed(2)` for date, `formatWarpFactor` for warp, `toFixed(3)` for course
distance, and `formatStardates` for time/reserves; the latter substitutes
`<0.01` or `>-0.01` when a nonzero value rounds to zero. Estimate inputs use
two decimals only if that represents the input exactly, otherwise their
JavaScript number string. Integer fields use the port's integer operations;
estimate cost and time formulas and their floating-point association can
differ (M59). Web rejects non-finite, excessively large or unsafe estimate
inputs in applicable branches. C float-to-integer overflow and non-finite
input must not be assigned a portable result (M69).

On the audited libc and Node 24.24.0, an isolated formatter compared 120,624
binary-double inputs: values immediately below, at and above each generated
positive and negative decimal half-step for one decimal in 0–10, two
decimals in 0–50, and three decimals in 0–15, plus signed zero, smallest
subnormals, `1e21` and `Number.MAX_VALUE`. It compared C `printf` directly
to JavaScript `toFixed`, not whole game commands or the additional
`formatStardates`/estimate-input wrappers. Differences occurred in 20
one-decimal, 203 two-decimal and 120 three-decimal cases. Exact binary
midpoints include `0.25` (`0.2` versus `0.3`), `0.125` (`0.12` versus
`0.13`) and `0.0625` (`0.062` versus `0.063`); signed zero and very large
values add distinct formatting differences. Results are runtime- and
rounding-mode-dependent and do not exhaust all doubles or prove gameplay
reachability. An original `computer`/parser harness and web commands separately
confirmed the three zero-distance estimate lines above and the small-distance
`0.0001` estimate branch; movement and score were stubbed in C. The web
prints the small input explicitly and shows `<0.01` for its time, whereas C
prints `0.00` for both.

## Scoped branch-coverage tracker

The existing findings and output index are not proof that the following
branches have been exhaustively compared. Mark an item complete only after
checking both mechanics and wording, including failures and conditional
output; record any uncertainty and any newly discovered differences. “Open”
and “excluded” text in completed rows is retained to distinguish scoped
completion from exhaustive coverage.

- [x] **Setup and world:** difficulty and length input; tournament and random
  setup; galaxy/system/base placement; initial quadrant and opening attack;
  quadrant re-entry, empty-sector selection, random endpoints, snapshots,
  portals, restart, and mission state. Completed for the retained setup,
  placement, entry, replay and sector-comparison matrices. Full interactive
  tournament transcripts and every event-bearing replay remain excluded.
- [x] **Navigation and recovery:** course and distance input; warp and impulse
  thresholds; warnings and confirmations; travel, interruption, boundaries,
  black holes, collisions, ram, emergency override; help and abandonment,
  including docked, damaged-device, success and loss branches. Completed for
  the controlled source, route, warning, recovery and landed-state matrices;
  unsampled distances and complete hostile travel histories remain excluded.
- [x] **Combat and hazards:** attack eligibility and damage; shield absorption,
  casualties, enemy movement and escape; automatic and manual phasers;
  torpedo trajectories and hit targets; capture; nova and supernova chains.
  Completed for the retained controlled comparisons and hazard branches;
  mixed random streams and complete hostile turns remain excluded.
- [x] **Events and resources:** event selection, scheduling and simultaneous
  deadlines; rest and interruption; base and system distress; reproduction,
  tractor beams, snapshots, repairs, radio reports, docking and regeneration.
  Completed for retained pair, deadline, distress, reproduction and resource
  matrices; complete interleavings and all event histories remain excluded.
- [x] **Commands and terminal output:** command parsing and prompts; scans,
  status, visual and computer subcommands; damage reports, shields and cloak;
  score, win, loss, process errors, EOF and every conditional output fragment.
  Completed for the retained source inventory and executable branch probes;
  complete transcript coverage and every floating-point input remain excluded.
- [x] **Browser and saves:** every web-only message, control and confirmation;
  serialization, validation and each migration version; intentional adaptations
  and incompatible states, including interactions with event history.
  Completed for the retained browser smoke checks and migration matrices;
  real legacy files and full accessibility/browser-device coverage remain
  excluded.
- [x] **Evidence and review:** verified local link and anchor bounds and
  indexed named direct output and prompt sites; retained controlled-draw
  reproductions and identified unverified reachability, unsafe original
  behavior and product decisions. Semantic support for every citation,
  indirect output and complete conditional transcripts remain open under
  commands and terminal output.

### Branch-level progress

`Compared` means the listed paths were compared in source, not that every
combination has a differential test. `Open` identifies specific remaining
coverage. Do not infer completion of a whole subsystem from one row.

#### Weapon source-branch comparison

These rows classify the direct weapon routines and their conditional output;
the ordering of guards determines the result when several conditions hold.
They do not establish exhaustive numeric, random-stream or full-turn coverage.

| Branch | Source comparison |
| --- | --- |
| Phaser availability and mode | C checks docking, phaser damage, shields and cloak in that order. With no supplied mode it selects manual for damaged computer or short scan; explicit automatic also falls back on computer damage. Web validates the complete manual argument list first, then checks docking, shields, cloak, phasers and automatic-computer damage, rejecting automatic mode rather than reprompting (M19, M73). C reports the first guard and any fallback; web returns its own guard or usage message. |
| Manual phaser input | C accepts up to six banks: negative units cancel, zero ends entry, and course outside 0–360 or spread outside 0–1 returns. Excess allocation retries after deducting the accumulated amount, and previous banks remain populated (M20, M21, M50). Web requires one to six complete triples with positive safe-integer units, integer course and finite spread; it rejects the entire list or excessive total. C prints available energy and bank prompts; web returns usage or a specific validation error. C's non-finite floating input and out-of-range integer conversions are platform-dependent and are not represented as valid web inputs. |
| Automatic phaser input and allocation | Both require local enemies and positive affordable units, then allocate at most six banks in distance order, cap allocations at estimated requirements and redistribute the remainder. C retries an excessive amount and announces lock-on and overkill before firing; web rejects excessive input and folds undistributed energy into the later empty-space message. C uses stored distances while web recomputes them; order and arithmetic can differ (M34, M45). |
| Phaser firing and kills | Both iterate banks then enemies, consume a draw per considered target, skip a negative angular factor, round hits, subtract hit from enemy power and bank energy, and continue at the compacted index after a kill. Both stop on a final-enemy win. Each prints bank and hit messages and shows hit coordinates only with functioning short scan; wording, an additional web total-fired line, destruction, empty-space and win output differ. Retaliation is outside C `phaser` but invoked by web after a non-winning shot. |
| Torpedo availability and input | Both reject cloaking and allow docked starbase tube substitution when the ship's tubes are damaged. C reports tube damage before substitution and checks ammunition before reading a course; web reports substitution only and validates course and supplied burst angle before ammunition (M22, M73). C silently cancels invalid course or nonpositive burst angle and reports an excessive angle; web gives validation messages. With fewer than three torpedoes C selects single-shot mode without reading an angle, while web validates a supplied angle first. |
| Torpedo deviation and burst | Both draw two deviations, treat absolute deviation over 12 as a misfire, optionally damage tubes, apply the further deviation draw and scale for shields or docking. Undocked shots consume one torpedo; docked shots do not. A burst fires at course minus angle, course, then course plus angle and stops on tube damage or local supernova; a final kill can end it earlier. Track layout, shot numbering, repair and burst-stop narration differ. Floating rounding and repair-date association remain subject to M61 and W21. |
| Torpedo impacts | Empty sectors continue the track; leaving the map misses. A black hole absorbs the shot, a Klingon takes 500–1000 damage and may be destroyed, an inhabited system or base is destroyed, and an ordinary star invokes nova. Both may end on the final enemy. C destroys an unknown sector symbol; web throws on inconsistent collision state. Impact text and hazard-chain behavior differ as recorded in W13 and M26/M29/M46/M53. |
| Capture | Both check cloak, radio and local enemies in that order; choose a random enemy only if more than one exists; compare a random threshold with the truncated power/energy/count surrender calculation; cap surviving captives by brig space; and remove a surrendering enemy, winning immediately if it was last. C increments a request counter not stored by web. C conditionally reports crew losses and reports captives; web reports available crew and captured count. A refusal or non-final surrender consumes time and permits retaliation; last-enemy victory exits before that continuation. |

Original sources are [phaser.c](../debian-source/bsdgames-2.17/trek/phaser.c),
[torped.c](../debian-source/bsdgames-2.17/trek/torped.c),
[capture.c](../debian-source/bsdgames-2.17/trek/capture.c) and
[kill.c](../debian-source/bsdgames-2.17/trek/kill.c); the corresponding web
paths begin at [game.ts:1660](src/game.ts#L1660). W12–W14 and the weapon
message rows above record the conditional wording. Controlled cases and
their limits are documented in the reproduction evidence.

#### Space-warp and emergency-override source branches

| Branch | Source comparison |
| --- | --- |
| Hole or barrier | A hole is entered on collision; a barrier is avoided with a working computer, otherwise it causes loss. Both choose destination quadrant and sector, draw a delay up to 1.5 stardates, defer repair dates, process elapsed events without normal resource regeneration, and announce the warp and destination. Navigation, departure combat and result wording are handled by the enclosing movement routine. C processes jump events before destination initialization; web initializes first (M31). |
| Events during the jump | C calls the ordinary event dispatcher with its warp flag; web calls `advanceTime` with `spaceWarp`. Snapshot, tractor, base attack/destruction, system issue/occupation/reproduction, supernova and repair branches therefore remain relevant. Repairs are postponed by the jump delay; ordinary non-rest movement does not schedule periodic rest attacks. A tractor can interrupt and relocate; C may initialize its destination twice (M72). A local supernova or other handler can see C's stale map/list before initialization, unlike web (M31, M53). Radio visibility, event order, fatal time and event effects retain their separately documented differences (M03–M07, M34). Controlled jump cases cover selected events and dates, not all supernova or event histories. |
| Override selection and warnings | Both announce a red alert, choose warp `6 + 2 * draw`, cap distance at `1.4142` using remaining energy and raised shields, and choose a course in 0–359. C calls ordinary warp, including independent energy and time confirmations; web supplies confirmation automatically (M30). A damaged warp engine prevents escape and the destroyed-quadrant check loses the ship. C's zero/invalid-energy arithmetic and web's guarded nonpositive-distance path are not equivalent valid-input guarantees. |
| Override movement and combat | C marks the enemy count negative during override, then invokes ordinary warp and an attack; web uses emergency navigation and invokes its attack after movement. Both can shorten high-warp travel on engine damage, encounter obstacles or a hole, and initialize a hostile destination. C can encounter retained post-supernova cells while web clears them (M29, M48); departure/entry combat and distance history retain the differences in M02, M39 and M42. An override that remains in a destroyed quadrant loses; success, damage, shield-choice and loss messages differ (W09, W20). Controlled warning cases stub combat, so complete attacks and event-bearing histories remain unverified. |

See [dumpme.c:60](../debian-source/bsdgames-2.17/trek/dumpme.c#L60),
[autover.c:66](../debian-source/bsdgames-2.17/trek/autover.c#L66),
[move.c:154](../debian-source/bsdgames-2.17/trek/move.c#L154),
[events.c:57](../debian-source/bsdgames-2.17/trek/events.c#L57) and
[game.ts:2013](src/game.ts#L2013).

#### Event and rest source branches

| Branch | Source comparison |
| --- | --- |
| Schedule and deadline | C allocates one of 25 shared slots, reschedules by event pointer, skips ghosts and selects the earliest date strictly before the action endpoint. Web uses fields and collections, validates random samples and guarantees forward scheduling progress (M07, M17, M28). C decrements stored resources and divides by the current enemy count; web decrements time directly (M34). Both can lose before dispatch at a time deadline. C returns early for nonpositive `Move.time`; web rejects nonpositive rest input. A zero-resource live web save is invalid; the synthetic direct-state comparison is described above. |
| Equal dates | C's first occupied slot wins. Web's eight category priorities, array-entry tie behavior and separate repair/rest-attack boundaries are described below; reproduction and occupation share a collection. The retained pair tests cover category selection, device repairs and periodic-attack boundaries, not all subsequent handler side effects (M07). |
| Supernova | Both choose a stellar quadrant, report a local alert or radio-visible remote event, update the affected galaxy, handle bases and final-enemy victory, and reschedule when play continues. Selection, stale-map cleanup, distress handling and conditional messages differ (M26, M29, M53, M64; W20). |
| Tractor beam | Both reschedule first and suppress relocation while docked or when the chosen enemy quadrant is current; otherwise they choose a new sector, initialize the quadrant, announce relocation and truncate the action. Entry-shield handling and jump-time initialization differ (M02, M31, M72). |
| Base attack and destruction | With no bases, the recurring attack is removed; with no eligible base it is postponed. Otherwise both select the first eligible base, schedule its destruction and report or hide the distress according to radio status. Destruction does nothing if the base or enemies are gone; otherwise it destroys the local or remote base. Output and cancellation/ghost behavior differ (M05, M06, M24). |
| System issue, occupation and reproduction | Both reschedule issue, limit distress, try up to 100 candidate quadrants, create an occupation event and conditionally report it. Occupation cancels without enemies or schedules reproduction and reports loss of contact if radio works. Reproduction cancels without enemies, otherwise reschedules, respects the global and per-quadrant limits, searches neighboring quadrants when necessary, places a local enemy and updates remaining time. Distress counting, slot references, sector capacity, scheduling progress and wording differ (M04, M27, M38). |
| Snapshot | C reschedules, copies galaxy, event array and `Now` to its snapshot, and marks one available; web records availability and reschedules. The original negative-portal path does not restore that snapshot, as documented above. Neither snapshot event produces a direct notice. |
| Repairs and radio | Both complete due device repairs, restore life-support reserves, mark undocked navigation uncalibrated and handle radio reports. C prints an officer/device completion and navigation warning; web uses its own device message. Event-slot ordering, docking timing, hidden and ghost reports differ (M05–M07, M61; W07, W15). |
| Rest and attacks | C ignores nonpositive rest requests, asks for confirmation at 70% of remaining time, truncates undocked rest at a tractor beam, schedules attacks every 0.5 stardates and asks at each significant report whether to cancel. Web validates duration, requires a confirmation option, applies the tractor boundary and runs half-stardate attack segments; it uses a preselected stop policy. Final attack, expiry and equal-date effects remain subject to M03, M07 and M42; wording differs (W16–W17). |

This is a source-branch comparison, not a claim that every interleaving or
rest transcript has been dynamically exercised. See
[events.c:57](../debian-source/bsdgames-2.17/trek/events.c#L57),
[schedule.c:53](../debian-source/bsdgames-2.17/trek/schedule.c#L53),
[rest.c:63](../debian-source/bsdgames-2.17/trek/rest.c#L63) and
[game.ts:1314](src/game.ts#L1314).

For equal, finite event dates strictly before an action endpoint, the web
selection order is the list below. For **every pair** of distinct listed
categories, the earlier item wins the initial web selection; C instead picks
the lower occupied event slot, so either order is possible depending on slot
allocation. This compares selection rules, not all downstream effects: a
first event can cancel or alter the second, end the mission, or interrupt the
action. Same-category collections use first matching array entry on ties.

1. Scheduled supernova.
2. Tractor beam.
3. New base attack.
4. New system distress.
5. Snapshot.
6. Radio repair, **only** when stopping for distress and an unreported active
   call exists.
7. Pending base destruction.
8. System occupation or reproduction.

Other device repairs are processed by `advanceTimeSegment`, not by this
priority list. Earlier-than-segment-end repairs can therefore run before the
selected event; an equal-date repair is not completed by that segment. Exact
action endpoints and periodic rest attacks have separate boundary handling;
the time-expiry check can preempt an event. C also orders repair and rest-attack
events by slot. See [events.c:90](../debian-source/bsdgames-2.17/trek/events.c#L90)
and [game.ts:1276](src/game.ts#L1276). A dynamic comparison of every pair
of every pair of ordinary device repairs is recorded above.

The retained [event-selection.test.mjs](test/parity/event-selection.test.mjs)
tests all 56 ordered pairs of these categories during a 0.5-stardate rest.
It checks tied dates at stardate 3200.25, each event occurring earlier, and
both at the action endpoint: 224 synthetic cases. For radio repair, the web
has an unreported call and stop-on-distress enabled. C selects the first
allocated slot in all 56 tied cases; web selects the earlier category in the
list, producing a different first selection in 28 cases. Neither selects an
event at the endpoint in these cases. Another 48 docked, 0.75-stardate rest
cases compare each category just before, at and just after the periodic
attack date, in both C slot orders. At equal dates C selects the lower slot,
while web selects the event before the periodic attack: eight differences.
An additional 624 comparisons cover each of the 13 non-radio device repairs
against each listed category, with both slot orders and equal or unequal
dates. On ties, C selects the first slot and web selects the listed event:
104 different first selections. Another 78 cases compare these repairs just
before, at and after a docked rest attack; on ties web selects the repair
first, unlike C when the attack has the lower slot, producing 13 differences.
The C fixture uses original attack scheduling; the test truncates C before
event dispatch and instruments web handler and repair entry. It checks
selection only, not event or repair effects, actual attacks, rest prompts,
subsequent ordering, reachability or every boundary (M07).

| Branch or transition | Status and result |
| --- | --- |
| Shield/cloak: explicit valid up/down, same-state, unavailable device and docking | Compared in source: check order and state changes correspond for these direct calls; prompts, success/no-op wording and entry-time behavior differ (M02, W08 and the shield/cloak rows above). Retaliation and shield effectiveness need the separate combat comparison. [shield.c:79](../debian-source/bsdgames-2.17/trek/shield.c#L79), [game.ts:826](src/game.ts#L826). |
| Score terms and promotion predicates | Compared in source: kill value, minimum elapsed-time denominator, remaining-enemy penalty, win and killed bonuses/penalties, base/help/star/system/casualty penalties, ship penalty and captive bonus use corresponding ordinary-state formulas. Promotion requires the same ship, score, help, destruction and casualty conditions. Signed-char overflow, exceptional state corruption and output formatting differ (M13, M23, M33, M46, W21); reachability and platform-specific arithmetic still require separate tests. [score.c:50](../debian-source/bsdgames-2.17/trek/score.c#L50), [win.c:72](../debian-source/bsdgames-2.17/trek/win.c#L72), [game.ts:866](src/game.ts#L866). |
| Loss reasons and self-destruct outcome | Compared in source: time alone avoids the killed penalty; each original reason has a web equivalent and separately recorded wording; self-destruct checks computer and scores casualties, then destroys in-range Klingons or loses. A controlled C/web comparison covered enemy power immediately below, at and above the blast threshold, and last-enemy victory versus a remaining remote enemy. Authentication, final crew state and restart flow differ (M11, M23). **Open:** unusual stale-distance and event-history effects at the blast boundary and complete loss transcripts. [lose.c:55](../debian-source/bsdgames-2.17/trek/lose.c#L55), [destruct.c:72](../debian-source/bsdgames-2.17/trek/destruct.c#L72), [game.ts:848](src/game.ts#L848). |
| Setup: skill/length selection and tournament | Compared: choices and setup flow differ (M08, M10–M11, W01); deterministic C RNG interoperability remains a product decision. [setup.c:95](../debian-source/bsdgames-2.17/trek/setup.c#L95), [game.ts:273](src/game.ts#L273). |
| Setup: bases, mission time, enemy count and ship defaults | Compared: ordinary counts and resource formulas correspond; signed-char enemy overflow differs (M44). RNG endpoints and ordering differ (M08, M17). [setup.c:118](../debian-source/bsdgames-2.17/trek/setup.c#L118), [game.ts:273](src/game.ts#L273). |
| Setup: sector, stars, holes, systems, bases and Klingon groups | Compared: placement order within sectors and ordinary placement constraints correspond; rejection/fallback behavior differs (M16), as does initial RNG ordering (M08). All 31 system-name strings and their ordering matched in a direct comparison. [setup.c:224](../debian-source/bsdgames-2.17/trek/setup.c#L224), [initquad.c:90](../debian-source/bsdgames-2.17/trek/initquad.c#L90), [externs.c:67](../debian-source/bsdgames-2.17/trek/externs.c#L67), [game.ts:175](src/game.ts#L175). |
| Setup: scan, opening attack and startup messages | Compared: M01, M14 and W01; separately test hostile/non-hostile starts, fast/slow original mode and both web opening settings. [setup.c:304](../debian-source/bsdgames-2.17/trek/setup.c#L304), [game.ts:351](src/game.ts#L351). |
| Setup: replay in the same process, event pointers and static state | Source inventory: `Ship.distressed` persists (M04); uncleared `E_ATTACK` pointer can address a reused slot (M47); uncleared `Move.shldchg` affects the opening attack (M58). `Ship.cloakgood` also persists but the ship starts uncloaked, and raising cloak resets it; `Move.time`/`resting` are reset at the next command. `Etc.fast` is process presentation mode; opening `srscan(1)` sets `Etc.statreport`. Setup clears event slots and schedules new recurring events, but does not clear all event pointers; the directly read pointers are `E_LRTB` and `E_ATTACK`. **Open:** full same-process transcripts and errors/restart branch interactions. [setup.c:211](../debian-source/bsdgames-2.17/trek/setup.c#L211), [main.c:238](../debian-source/bsdgames-2.17/trek/main.c#L238), [play.c:101](../debian-source/bsdgames-2.17/trek/play.c#L101). |
| Quadrant entry: normal, hostile, shields and destroyed destination | Compared: M02, M48 and hostile-entry wording; **open:** combinations with all scheduled events and docking transitions. [initquad.c:69](../debian-source/bsdgames-2.17/trek/initquad.c#L69), [game.ts:2013](src/game.ts#L2013). |
| Navigation: course, distance and independent energy/time warnings | Compared: M10, M12, M30, M36, M51 and W09; **open:** matched cases for simultaneous warnings, invalid values and high-warp damage draws. [getcodi.c:50](../debian-source/bsdgames-2.17/trek/getcodi.c#L50), [warp.c:103](../debian-source/bsdgames-2.17/trek/warp.c#L103), [game.ts:1889](src/game.ts#L1889). |
| Navigation: movement, departure/entry, barriers and black holes | Partly compared: M29, M31, M39, M48 and the separate arithmetic findings M54, M60 and M62. Empty-map and single-star avoidance grids covered 324,900 and 35,739 controlled cases respectively; their results and exclusions are documented in the reproduction evidence. **Open:** unsampled distances and obstacles, ramming, damaged-navigation deviations, tractor interruption and boundary cases with matched transcripts. [move.c:95](../debian-source/bsdgames-2.17/trek/move.c#L95), [dumpme.c:60](../debian-source/bsdgames-2.17/trek/dumpme.c#L60), [game.ts:1889](src/game.ts#L1889). |
| Recovery: collision, help and abandonment | Partly compared: M09, M13, M23, M32–M33, M35, M39, M57 and related message rows; **open:** complete controlled failure/success and repair/docking sequences. [ram.c:63](../debian-source/bsdgames-2.17/trek/ram.c#L63), [help.c:79](../debian-source/bsdgames-2.17/trek/help.c#L79), [abandon.c:76](../debian-source/bsdgames-2.17/trek/abandon.c#L76). |
| Combat: attack, movement and historical distances | Partly compared: M13, M39, M42, M45 and M52; **open:** all damage, shield, sorting, escape and rest-attack combinations. [attack.c:83](../debian-source/bsdgames-2.17/trek/attack.c#L83), [klmove.c:90](../debian-source/bsdgames-2.17/trek/klmove.c#L90), [game.ts:1514](src/game.ts#L1514). |
| Capture: direct request and surrender | Source compared: cloak, radio and no-enemy preconditions have the same ordering; a single enemy requires no selection draw, multiple enemies use a random index, and the surrender probability, captive draw and brig cap correspond for ordinary integer power. Controlled C/web comparisons include threshold boundaries, multiple targets, brig capacities and final-enemy wins; one time-rounding difference is M34. A successful surrender removes the enemy and a final-enemy success wins before timed events; refusal or non-final success advances 0.05 stardates and permits retaliation. W14 covers different messages; M02, M07 and M45 cover entry interaction, scheduling and selected-enemy ordering. C increments an unused per-enemy request counter that web does not store. **Open:** full event-bearing transcripts, other powers and enemy histories. [capture.c:65](../debian-source/bsdgames-2.17/trek/capture.c#L65), [game.ts:1660](src/game.ts#L1660). |
| Visual and long-range scan | Source compared: visual scan's eight wrapped direction groups, 0–360 inclusive, three adjacent positions and out-of-bounds markers correspond; it consumes 0.05 stardates without a scanner-device check. An original-C harness and web commands compared all 36,100 combinations of integer direction and ship sector on the same synthetic symbol map: all three symbols and both printed endpoints matched, and C marked each action non-free with time 0.05. This isolates scan output without events or enemies; C does not print the middle coordinate. A separate C/web comparison covered all 64 quadrants with operational, damaged-undocked and damaged-docked long-range scanners (192 cases), including synthetic supernova quadrants: all chart updates matched, C marked the actions free with zero time, and web stardates did not change. W04–W05 cover layout, prompt and substitution wording; event and retaliation behavior remains subject to M02 and M07. **Open:** matched event-bearing transcripts and other formatting boundaries. [visual.c:55](../debian-source/bsdgames-2.17/trek/visual.c#L55), [lrscan.c:61](../debian-source/bsdgames-2.17/trek/lrscan.c#L61), [game.ts:434](src/game.ts#L434), [game.ts:1642](src/game.ts#L1642). |
| Dock, undock and ordinary repair durations | Source compared: docking requires a neighboring base, refills ship supplies and crew, delivers captives, lowers defenses, recalibrates navigation and halves remaining repair durations; undocking doubles remaining durations and triggers the ordinary attack. New docked torpedo-misfire damage is also halved in both. C lists repair events in slot order and web uses fixed device order; accumulating new damage can round differently (M61), and time formatting and radio delivery also differ (M05–M06, M07, W07, W15). **Open:** matched sequences with occupied event slots, hidden/ghost reports and all device-use substitutions. [dock.c:65](../debian-source/bsdgames-2.17/trek/dock.c#L65), [damage.c:58](../debian-source/bsdgames-2.17/trek/damage.c#L58), [torped.c:242](../debian-source/bsdgames-2.17/trek/torped.c#L242), [game.ts:575](src/game.ts#L575), [game.ts:1780](src/game.ts#L1780). |
| Combat: weapons, surrender and hazard chains | Partly compared: M18–M22, M26, M29, M40, M46, M50 and M53; isolated phaser, torpedo and capture matrices include impacts, burst interruption and final-enemy wins. **Open:** other input and target combinations, multi-bank retries, mixed random streams, nested hazard and full-turn output branches. [phaser.c:115](../debian-source/bsdgames-2.17/trek/phaser.c#L115), [torped.c:83](../debian-source/bsdgames-2.17/trek/torped.c#L83), [nova.c:65](../debian-source/bsdgames-2.17/trek/nova.c#L65). |
| Event scheduler, resources and repair | Partly compared: M03–M07, M28, M34, M42, M47 and M64; controlled comparisons cover 14-device repair pairs and a remote supernova/radio tie in both slot orders and at rest endpoints. **Open:** other event-pair ties, interruption and fatal-boundary combinations. [events.c:57](../debian-source/bsdgames-2.17/trek/events.c#L57), [schedule.c:53](../debian-source/bsdgames-2.17/trek/schedule.c#L53), [game.ts:1314](src/game.ts#L1314). |
| Reports, parsing and output | Partly compared: W01–W20 and message/parameter indexes above; **open:** exact output-to-output mapping for every branch, fragments, debug build, parser retry and error. [play.c:59](../debian-source/bsdgames-2.17/trek/play.c#L59), [getpar.c:130](../debian-source/bsdgames-2.17/trek/getpar.c#L130), [game.ts:2196](src/game.ts#L2196). |
| Persistence and browser interface | Source-inventoried web validation predicates, migration defaults and browser controls above; controlled checks cover individual validation mutations, migration boundaries and selected serialization failures. **Open:** remaining validation combinations and serialization errors, migration interactions and each UI conditional. [save.ts:49](src/save.ts#L49), [App.vue:1](src/App.vue#L1). |

### Next concrete comparison cases

These are unchecked even where a related finding above already exists.
Record a case as complete only after comparing its state transitions and
conditional messages, not merely locating the source files.

- [x] `shield`: direct explicit up/down requests for shields and cloak,
  including already-set, unavailable-device and docked branches. Direct
  attack follow-up remains under the combat checklist.
- [x] `score`/`win`/`lose`: compare ordinary-state score terms, promotion
  predicates and each loss reason with the corresponding web functions.
  Numeric overflow, full transcripts and unusual state combinations remain
  separately open.
- [x] `score`/`win`/`lose`: compare controlled promotion boundaries across
  six skills, help-counter wrap points on this build, and the scoring penalty
  for all 13 loss reasons. Full gameplay reachability and transcripts remain
  open.
- [x] `destruct`: compare one controlled enemy below, at and above blast
  threshold, including a final-enemy victory and a remaining-enemy loss.
  Stale distances, authentication and complete transcripts remain open.
- [x] `capture`: compare one controlled surrender threshold and zero, limited
  and sufficient brig capacity. Multi-enemy selection and final-enemy victory
  were subsequently compared in isolation below; full event/retaliation
  transcripts remain open.
- [x] `capture`/selection: compare guarded requests, every selected index for
  up to three enemies, threshold-adjacent draws, multiple brig capacities and
  isolated final-enemy wins. Full event-bearing turns and enemy histories
  remain open.
- [x] `phaser`: compare isolated guards and firing in both modes, including
  multi-enemy kill order, scanner-dependent hit locations, selected multi-bank
  configurations and final-enemy wins. Retain the zero-bank and excessive
  allocation/retry differences, including isolated original retaliation.
  Other bank inputs, retry sequences and complete hostile turns remain open.
- [x] `torped`: compare isolated trajectories, guards, four impact types,
  misfire repairs, low-ammunition fallback and selected burst interruptions.
  Ordinary-star chains, mixed random streams and full hostile turns remain open.
- [x] `events`/repair: compare every pair of device repairs in both slot
  orders, before, at and after a short rest endpoint. Other event types,
  interrupted rests and other fatal deadlines remain open.
- [x] `events`/deadline: compare short-rest time loss around phaser repair
  and snapshot dates, including their ties in both C slot orders. Other
  event effects, non-binary boundaries and long-rest attacks remain open.
- [x] `events`/selection: retain all ordered pairs of the eight listed
  event categories with equal, unequal and endpoint dates, plus their
  selection against periodic attacks during docked rest. Compare all
  non-radio repair types against those categories and periodic rest attacks
  as well. Handler effects and actual attacks remain open.
- [x] `events`/supernova: reproduce a radio-repair and remote-supernova tie,
  both slot orders and selected surrounding dates. Distress, interruption
  and other event-pair effects remain open.
- [x] `events`/occupation: compare a hidden system call with radio repair,
  both slot orders, selected surrounding dates and both web rest policies;
  reproduce one stale-slot system-destruction follow-up. Other event pairs,
  interactive reachability and complete transcripts remain open.
- [x] `gridNavigation`: source-compare modifier keys, arrow/Home/End movement,
  clamping and focus versus selection; the C terminal has no corresponding
  grid control. Browser rendering and assistive-technology testing remain open.
- [x] `save`: inspect version-specific field defaults and smoke-test each
  version number on one fresh seeded mission. Individual validation predicates,
  boundary values and migration interactions remain open.
- [x] `save`/migration: retain executable checks of field introduction across
  versions 1–20, invalid-field serialization and selected non-default values.
  Other validation combinations and real legacy files remain open.
- [x] `visual`: compare all legal integer directions and ship coordinates on
  a synthetic symbol map, including edges and non-free duration. Timed-event
  and hostile-attack interactions remain open.
- [x] `move`: compare arrival and elapsed time for every legal integer course
  and starting sector at nine distances on an empty synthetic map. Unsampled
  distances, energy, obstacles, interruptions and transcripts remain open.
- [x] `move`: compare operational-computer avoidance for every integer course
  and single-star position from sector `4,5` at distance 0.5, including
  destination, elapsed time and energy. Ramming and other states remain open.
- [x] `events`/`damage`: compare equal-date repair completion order for all
  91 pairs of ordinary devices in both original slot orders. Repair ties
  with other event categories and downstream interactions remain open.
- [x] `events`/radio: compare equal-date radio repair against a remote
  supernova, a new system distress, and a new base attack in both original
  slot orders. Other event pairs, hidden/ghost variants and interrupted rests
  remain open.
- [x] `main`: compare source branches for initial command-line flags,
  positional-argument errors and the absent browser equivalent. Terminal
  setup/replay, signal handling and broader process errors remain open.
- [x] `getcodpar`/command dispatch: compare every prefix of each original
  top-level and computer keyword, plus uppercase and one suffix per keyword.
  Command parameters, delimiters, retry sequences and EOF remain open.
- [x] `getpar`/EOF: test empty input, newline then EOF, completed inputs and
  selected partial tokens across keyword, numeric, yes/no and string readers,
  plus `skiptonl`; verify inline versus prompted `?` in the executable.
  Other buffering and malformed-input cases remain open.
- [x] `ranf`/`schedule`: compare injected integer RNG boundaries and
  supernova-scheduling draws of zero, one and representative interior values.
  Other random-dependent commands and full event sequences remain open.
- [x] `systemname`/local scan: compare every valid name and distressed slot,
  including reported/unreported local labels and the absent-system case.
  Stale or invalid references and complete scanner transcripts remain open.
- [x] `attack`/critical damage: compare all 1,000 selection draws for both
  ships in a stationary, unshielded guaranteed-hit scenario; compare each
  skill/roll threshold one unit below, at and above. Movement, absorption,
  prior damage and casualty interactions remain open.
- [x] `attack`/shields: compare down, up, raising and lowering across seven
  shield levels and three changing-shield draws in a single noncritical hit.
  Multiple enemies, control damage, movement and casualty thresholds remain
  open.
- [x] `dock`/`undock`: compare all distinct ship/base sector pairs, including
  already-docked guards, refills and all 14 repair dates. Radio reports and
  enemy retaliation remain open.
- [x] `check_out`: compare healthy/damaged and docked/undocked outcomes for
  all four substitution devices. Complete command transcripts, bursts and
  checks that bypass `check_out` remain open.
- [x] Browser persistence smoke: exercise seed validation, save/load
  confirmation, valid/invalid/size-limited imports, delayed-import races with
  new game, load and a newer invalid import, and delete confirmation. Other
  storage errors and races remain open.
- [x] Browser error notices: inject storage read/write/removal, file-read and
  object-URL exceptions and compare the resulting browser-only notices.
  Real quota exhaustion, native file selection and remaining races are open.
- [x] Browser controls: exercise selected grid and history keyboard paths,
  mission termination/replay, helm targeting, bank limits and damaged-device
  versus docked-substitution visibility on a production preview. Remaining
  controls, responsive layouts and assistive-technology combinations are open.
- [x] Browser command controls: check 26 command echoes, five option/reset
  paths, four confirmations, 17 invalid numeric inputs, four imported outcome
  states and selected distress, chart and weapon targeting paths. Other
  states, conditional labels, accessibility combinations and interactions
  remain open.
- [x] Browser status labels: check 16 synthetic equipment/ship states and
  seven seed-metadata states against displayed labels and replay visibility.
  Other conditional labels, real legacy files and accessibility remain open.
- [x] `gridNavigation`: test all 15,744 combinations of both map sizes,
  every valid cell, the six navigation keys and all 16 modifier combinations.
  Other keys have selected tests. Browser focus, activation and accessibility
  behavior remain in the broader browser entry.
- [x] `save`: check each migrated field's invalid-value boundary for every
  version and skill, plus synthetic combined event/ship/termination states.
  Other valid values, historical files and event histories remain open.
- [x] `save`/events: continue a synthetic multi-event mission after migration
  from each version, comparing outputs and states with and without repeated
  save/reload. Other event histories and historical files remain open.
- [x] Historical `save`/events: reproduce four formerly valid saves rejected
  for overdue event dates (S01), and isolate the active-date validation
  boundary. A browser pass also checked their load/import errors and preserved
  state. Other writer revisions and event histories remain open.
- [x] Historical seeded browser continuation: load or import versions 18 and
  19, check unknown metadata and replay visibility, then compare event-bearing
  continuation and saved RNG state with the current engine. Other historical
  inputs, UI paths and event histories remain open.
- [x] `events`/reproduction: compare source and adjacent quadrant capacity
  boundaries and blocked destinations against the original dispatcher (M27).
  Local spawning and normal-play reachability remain open.
- [x] `klmove`/escape: compare the sector-capacity threshold, scanner
  condition, chart updates and movement output (M27). Full attacks and
  normal-play reachability remain open.
- [x] `dumpgame`: test truncation and address corruption for all nine dump
  areas and an extra trailing byte in a same-process synthetic-state harness.
  Subsequent playable state and other I/O errors remain open.
- [x] Output-site inventory: cross-check direct original `printf`, `errx`
  and `warn` calls against the source index and map the five non-`printf`
  diagnostics. Conditional transcript and non-call string coverage remain open.
- [x] `lrscan`: compare chart updates at every quadrant for operational,
  damaged-undocked and damaged-docked scanners, including supernova markers and
  free-action timing. Exact transcript formatting is separately open.
- [x] `computer`: compare displayed phaser percentages, selected energy
  estimates, all valid destinations from one origin, and synthetic chart
  markers. Time estimates, other origins and full transcripts remain open.
- [x] `srscan`/status: compare explicit status-choice persistence, scanner
  availability and chart updates, plus selected condition, shield and
  life-support fields. Other fields, numeric boundaries and transcripts
  remain open.
- [x] `computer`/status: compare isolated trajectory device guards and
  selected time/status formatting boundaries. Multiple targets, other
  numeric inputs and event-bearing transcripts remain open.
- [x] `abandon`: compare ship, docking, equipment, crew-fate and exchange
  guards around every skill's captive threshold in synthetic states.
  Destination initialization, placement and replay remain open.
- [x] `help`: compare same-quadrant guard and landing sequences and selected
  remote-base choices, including ties. Other occupied-destination layouts,
  random sequences and subsequent combat remain open.
- [x] `help`: retain full transcripts for occupied landing retries and three
  rematerialization outcomes, including a one-enemy remote destination; compare
  its map and enemy state. Other layouts, subsequent combat and events remain open.
- [x] `ram`: compare collision-damage streams for six skills and both ships,
  plus fatal star and inhabited-system impacts. Target destruction, other
  preexisting-damage combinations and full movement interactions remain open.
- [x] `ram`/damage: retain a differential matrix for every discrete casualty
  result and each device's selected/not-selected boundary, including existing
  repairs. Other duration draws and full movement and event interactions remain
  open.
- [x] `ram`/targets: retain base, Klingon, star and inhabited-system impact
  comparisons with both navigation states and a final-enemy win. Full
  movement, distress history, retaliation and other damage streams remain open.
- [x] `events`/resources: compare short timed actions across skill, cloak,
  docking, energy and shield samples, and life-support repair boundaries.
  Other events, fatal thresholds and repeated actions remain open.
- [x] `nova`/`snova`: source-compare the individual neighbor-object and
  local/remote supernova branches, including conditional reporting and
  immediate win/loss; see the branch map above. Full matched transcripts,
  unsafe original combinations and event-history interactions remain open.
- [x] `setup`/`initquad`: inventoried fresh-setup globals, exercised forced
  same-process replay after every loss reason and compared placement,
  including a delayed reproduction event. Full interactive replay and other
  delayed-event sequences remain in the broader entries.
- [x] `setup`/`initquad` retained comparisons: check 288 fresh parameter and
  briefing combinations and 128 entry/defense combinations, including device
  damage and preselected answers. Opening combat and full entry histories
  remain in the broader entries.
- [x] `move`/`warp`/`impulse`: source-compared course, rounding, stopping and
  navigation branches; controlled zero-sector, obstacle, deviation and
  tractor-crossing cases are recorded above. Full combat, portal and event
  combinations remain in the broader entries.
- [x] `dumpme`/events: compare snapshot, base-destruction, base-attack and
  system-distress, remote occupation and reproduction events at selected
  dates during and after hole and barrier jumps, including the M31 hostile
  destination case, plus tractor events with both shield choices during and
  just after jumps (M72). Other events, combat and warning choices remain open.
- [x] `autover`/warnings: retain no-warning, single-warning and two-warning
  choices against original override and movement (M30). Real supernova setup,
  obstacles, event history and combat remain open.
- [x] `dumpme`/`autover`: source-compared hole/barrier, repair delay, jump
  event dispatch, override warnings, movement, combat and conditional output.
  Controlled cases and their limits are recorded above; supernova/event
  histories and full combat remain in the broader entries.
- [x] `help`/`abandon`/`ram`: source-compared landing failure/success,
  changing bases, captured and exchanged crew, each collision target,
  casualty and individual repair decisions, destination initialization and
  their conditional output. Controlled cases and their limits are recorded
  above; mixed damage streams, event histories, retaliation and full gameplay
  remain in the broader entries.
- [x] `attack`/`klmove`/`compkl`: source-compared eligibility, movement phases,
  escape, distance history, shielding, critical hits and casualties; controlled
  boundary and history cases are recorded above. Multi-enemy/event interactions,
  full transcripts and unproved reachability remain in the broader entries.
- [x] `phaser`/`torped`/`capture`: source-compared guard and input branches,
  targets, kill order, energy/ammunition, burst interruption, surrender and
  final-enemy win, including conditional wording. Controlled comparisons and
  their limits are recorded above; other numeric values, retry histories,
  mixed random streams and complete hostile turns remain in broader entries.
- [x] `nova`/`snova`/`kill`: source-compared neighboring objects, scans,
  nested chains, local/remote bases, distress, losses and final-enemy wins;
  controlled cases and unsafe-original limits are recorded above. Full chains,
  event histories and interactive reachability remain in the broader entries.
- [x] `events`/`schedule`/`rest`: source-compared individual event branches,
  same-date selection rules, time/resource boundaries, interrupted rests,
  attacks, radio repair, tractor beam and local/remote supernova, including
  conditional output. Controlled cases and limits are above; complete
  interleavings and full rest transcripts remain in the broader entries.
- [x] `dock`/`damage`/`dcrept`/`dumpssradio`: compared docking guards,
  repair accumulation and rescheduling, docking substitutes, radio flags
  and source-level output ordering; controlled cases and their limits are
  recorded above. Event creation, rest interruption and combat interactions
  remain in their corresponding entries.
- [x] `computer`/`lrscan`/`srscan`/`visual`: source-compared subcommands,
  device states, edge cells, chart markers, status fields and output/number
  formatting rules; controlled branch and boundary cases are recorded above.
  Complete event-bearing transcripts, unsafe C numeric conversions and all
  floating-point inputs remain under the broader command/evidence entries.
- [x] `play`/`getpar`/`getcodi`/`cgetc`/`check_out`/`out`: source-compared
  dispatch, abbreviations, delimiters, retries, EOF and device failures;
  controlled probes and platform/interactive limits are recorded above.
  Complete command transcripts and downstream event interactions remain
  under their broader entries.
- [x] `score`/`win`/`lose`/`destruct`: compared score and promotion branches,
  all loss reasons, overflow boundaries and controlled complete routine
  transcripts for self-destruct outcomes; blast thresholds, stale-distance
  uncertainty and state differences are recorded above. Full interactive
  replay and ordinary-play reachability remain in their broader entries.
- [x] `main`/`dumpgame`/`ranf`/`externs`/`systemname`: source-compare options,
  process errors, dump corruption/restart, RNG endpoints and name/distress
  lookup; controlled cases and platform and reachability limits are recorded
  above. Full replay, terminal and signal interactions remain under their
  respective broader entries.
- [x] `App.vue`/`save.ts`/`gridNavigation.ts`: source-inventoried controls,
  conditional labels and announcements, confirmations, storage/import
  errors and keyboard branches; compared all version 1–20 migration rules
  and consistency predicates. Controlled checks and their limits are
  recorded above. Real legacy files, full browser/accessibility coverage
  and combined state histories remain in the broader entries.

## Reusable differential harness

The initial harness at [test/parity/run.mjs](test/parity/run.mjs) compiles
[original.c](test/parity/original.c) against the unpacked Debian Trek source
and runs a fixed synthetic, non-hostile starbase fixture in both engines.
An optional `--remote-hostile` fixture uses a remote base with one Klingon.
For each `help`, `dock`, `undock`, `abandon`, `status`, `lrscan`, `srscan`,
`srscan yes` or `srscan no` command it emits a JSON line containing both
captured transcripts, selected normalized state fields, random-draw counts
and the names of differing fields. A shared, explicitly supplied stream feeds
both programs; C integer choices use `floor(draw * limit)`, not the original
C library RNG. Values must be finite and in `[0, 1)`.

From the repository root, with Node 24, a C compiler and the unpacked
`debian-source/bsdgames-2.17/trek` sources available:

```sh
node trek-web/test/parity/run.mjs 0.5,0.5,0.9 help undock dock undock
node trek-web/test/parity/run.mjs 0,0,0 help
node trek-web/test/parity/run.mjs '' abandon
node trek-web/test/parity/run.mjs 0.5,0.45,0.45,0.1,0.5 dock undock abandon
node trek-web/test/parity/run.mjs '' status 'srscan no' srscan 'srscan yes' lrscan
node --test trek-web/test/parity/harness.test.mjs
node --test trek-web/test/parity/capture.test.mjs trek-web/test/parity/phaser.test.mjs trek-web/test/parity/torpedo.test.mjs
node --test trek-web/test/parity/repairs.test.mjs trek-web/test/parity/supernova-tie.test.mjs trek-web/test/parity/save-migrations.test.mjs
node --test trek-web/test/parity/occupation-tie.test.mjs trek-web/test/parity/collision.test.mjs
node --test trek-web/test/parity/event-selection.test.mjs trek-web/test/parity/deadline.test.mjs
node --test trek-web/test/parity/ram-target.test.mjs
node --test trek-web/test/parity/override-warning.test.mjs
node --test trek-web/test/parity/audit-index.test.mjs
node --test trek-web/test/parity/spacewarp.test.mjs
```

The first sequence compares rescue and repair rescheduling; the next three
reproduce M35, M23 and M09, and the final one compares scan settings and chart
updates. The replacement ship's `Q` map symbol is normalized to the web's
`E`, while ship identity is compared separately. Unsupported commands,
compiler failures and exhausted random streams fail explicitly. The harness
compiles original rescue, abandonment, docking, scanning, placement,
damage-query, scoring and supporting routines, but it does not run the
original `play` loop, timed events, enemy attacks or full interactive prompts;
sleep, input cleanup and scan-answer input are stubbed. It covers only the
fixture and the reported state fields, not every command, transcript, C state
or event interaction. The general-purpose harness described below remains
incomplete.

## Work still required to call this complete

1. Perform a branch-by-branch comparison of **every** C subsystem and every
   TypeScript path, including placement, movement/interruption, damage and
   repair, casualty/loss ordering, all scheduled event combinations, rescue,
   abandonment, scoring, and save migration. M15 is established for an
   accepted imported state, but ordinary interactive reachability and other
   free-command condition paths remain unproved. Other undiscovered
   differences may exist.
2. Produce an individual original-output-to-web mapping for **every** output
   and input-prompt branch, including tables, wrappers, errors, conditional
   fragments, debug/build variants, and web-only Vue text. W01–W20 and the
   mechanical index are a starting checklist, not proof that all wording
   differences have been recorded.
3. Extend the initial differential harness to cover controlled initial states,
   commands, prompts and events across both programs, with normalized state
   after each command. Isolate unsafe original cases in a separate process.
   Do not assume one numeric seed produces comparable draws.
4. Reproduce source findings where useful, validate reachability and exact
   thresholds where possible, and specify regression cases for the fixing
   agent. Cover timing ties, input boundaries, radio flags, every loss/win,
   formatting precision, and old saves. Report disagreements separately from
   intended adaptations. Adding application regression tests belongs to the
   subsequent fix, not to this documentation-only audit.
5. Mark each branch individually compared and identify evidence limits before
   claiming the audit is complete. A product decision about original bugs,
   tournament RNG, interactive prompts, presentation, or persistence is not
   required to document a difference; those decisions are prerequisites for
   implementing the chosen compatibility profile, not for completing the
   audit itself.
