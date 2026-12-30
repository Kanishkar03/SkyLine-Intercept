# Engineering notes

## Dependency direction

The simulation uses only local simulation modules, pure core primitives, command types and balance data. It never imports React, the browser input adapter, Canvas, audio or persistence. Tests enforce this boundary. The UI bridge owns application lifecycle and wires one world, renderer, input adapter and sound manager. Resetting a flight reuses the event subscriptions and pool storage.

The browser supplies animation timestamps. An accumulator advances the world in 1/60 second steps and caps catch-up at six ticks. An interpolation fraction blends the prior and current transforms before drawing. The render cadence follows the display. Long stalls discard excess time to avoid teleporting. Losing focus pauses the run and clears pressed buttons. React receives snapshots at up to 20 Hz plus immediate lifecycle and settings changes.

## Two-pilot simulation

Arena is an independent branch of World. It fixes both pilots in a single playfield so viewport size cannot change a replay. Its short roster uses a direct swept-circle pass over at most six drones or the two pilots and the relay. The other combat missions retain the quadtree. Recorded inputs copy the second seat's heading and button state. Playback regenerates the CPU pilot from the selected crew level. The defense relay uses a shared damage pool. A shot intercepted by a rolling pilot is consumed before reaching the relay.

The Cinder Basin generator bakes shaded height, rock, snow and branching lava into one texture. Canvas samples the hottest areas to generate a 16-frame glow sequence at low resolution. The normal shared view caches its graded terrain at the current backing size. Resizing or switching to the wider lens rebuilds that plate. Chase mode scrolls the source texture directly. Aircraft panels are cached at three times local resolution. Headless contexts without a document draw the vector geometry directly.

## Flight tuning

Speed is measured in world units per second. Angles are radians, clockwise from the positive horizontal axis. Available turn rate peaks at 206 m/s, falls toward stall speed and falls again during boost. The flight integrator uses forward thrust proportional to the square of the requested equilibrium speed, quadratic drag and lateral damping. Throttle remains set when released. The camera follows a velocity-offset point with a damped spring, widens under boost and adds optional trauma shake.

Aim prediction solves the first positive flight time from the distance between the muzzle and target, accounting for relative motion and partial velocity inheritance. The cyan marker is a steering point. Small aim errors inside 0.155 radians receive assistance. Hostile pilots use predicted intercepts plus separation, attack passes, break turns and Ace evasion.

## Collision and reuse

The world rebuilds a preallocated quadtree each tick using each enemy's swept bounds. A shape crossing a partition stays in the parent node. Player rounds query only intersecting branches. Narrow phase finds first contact in relative motion, even if a round crosses a target completely within one tick. Hostile fire tests the player and, during escort, the transport. The earlier contact wins. Glancing contact with another jet incurs shield or hull damage with a short grace window.

The projectile and effect pools have capacities of 768 and 2,304. Removal swaps in the last live slot. Audio reuses 28 gain/pan voices and precomputed buffers. Web Audio source nodes are single-use. No external audio files are fetched. Decorative randomness stays in rendering and sound. Replaying the same normalized commands at the same fixed timestep produces the same simulation on the tested runtime.

## Flight state and presentation

A reset takes an airframe, a mission, a region and a support system. The operation owns the route, transport, upgrades and boss. A refit freezes the simulation, clears old projectiles and resumes only after a valid upgrade. A short final impact animation advances particles after combat and scoring stop. Each mission ends with one terminal result and one score event. The world ignores further ticks until reset. The bridge commits the chosen mission's best score and victories from the end state. The storage decoder retains the previous profile key so older saves open as Specter pilots in Endless Patrol.

The renderer caches vector paths for the three airframes and draws them directly on Canvas using separate player and enemy colors. Hits glow behind each opaque hull. Camera zoom and banking transform the airframe, afterburner and wingtip trail origins together. Aircraft are ready on the first frame even if every image request fails. Only scenery uses raster textures, including three cached clouds. The terrain and cloud banks track the camera at different depths. Off-screen aircraft use direction markers. The large-screen radar displays the same world in a 1,360-unit scan radius, clipping distant contacts to the rim. The rendering layer handles all decorative effects. The pickup simulation broadcasts a supply event so the audio and effect listeners can react independently.

## Flight recorder and naval targets

The bridge keeps a memory-only sequence of up to 54,000 input frames and stores refit choices at their frame indices. Playback reinitializes the deterministic world with its recorded mission, map, aircraft, paint, cannon and special system. Seeking backwards rewinds and simulates forward. Decorative effects are reset on seek. Playback uses a separate lifecycle phase with no rewards. The simulation still runs at 60 fixed updates per flight second, including during Focus.

Ships share the quadtree with aircraft. Surface targets do not cause midair collision damage. Protected targets are excluded from player locks, drone selection and friendly hit tests. The escort and carrier use different health values. The renderer draws the convoy, wakes, shield links and flak before particles and jets so that the player remains readable on deck passes.

## Verification

Use `npm run check` for strict compilation, the production build and deterministic tests. A headless steering pilot flies Stormfront, Sky Siege, Ace Hunt and Blitz with each airframe. An unattended transport must fail the escort. A second test suite loads the actual terrain and tests player contrast with weapons, boost and support effects active. It also checks that the final explosion animates after scoring stops. The aircraft checks render all six liveries on a headless canvas with no image assets. They verify wing and hull pixels and confirm the core stays opaque during hit flashes at full bank. Other tests cover both Ace attack phases, the time limit, rewards, loadout limits, pickup expiry and migration of old records. Use `npm run stress` for a reproducible heavy workload with 50 aircraft and at least 500 active projectiles at the start of each of 1,200 ticks. The first 120 ticks warm up the runtime. The report shows median, 95th and 99th percentile tick time. Host CPU and runtime scheduling affect those numbers.

The benchmark excludes drawing, audio and the DOM. Use **Settings → Show frame rate** to evaluate a particular browser. Resolution adapts after sustained slow or fast frames and keeps the logical viewport and flight model unchanged. The 60 FPS presentation goal depends on display refresh, hardware, load and browser throttling.

For a manual release check, fly at both low throttle and afterburner, point outward at the arena edge, fire until the cannon jams, time a flare against an Ace, clear a wave, pause with weapons held, rebind one key, restart and confirm a new record survives a reload. Test portrait and landscape touch input on a device before a mobile release.

## Version 5 flight and rendering

The race and reactor share the fixed-step World and reuse flight commands. Circuit holds timing and opponents. Blackout holds power links, an enemy core and expanding pulse fronts. Roll intercepts damage centrally. EMP and Arc Storm reuse the same target state as the gun and seeker systems. Arc discharges do not count as cannon hits. The score log differentiates a completed race without victory from a timeout. The demo runs ordinary commands in a separate World before playing back the resulting tape. The player tape is retained and restored on exit.

The circuit ghost stores rounded position and heading at 10 Hz, plus the starting sample, gate times and airframe under skyline.circuit.course1. It is purely visual. The loader bounds the recording and validates its shape, timestamps and sample count. Wrapped-angle interpolation keeps turns smooth across the heading seam. Storing the ghost separately keeps the profile usable when a ghost is missing or malformed.

The city map generator and renderer share road and river math. Tall buildings project their walls toward displaced roofs using an affine transform and cached lit windows. Fog and traffic move separately. In a slow browser the renderer reduces pixel density, then suspends expensive scenery and uses cached aircraft art. Target indicators, collision timing, HUD size and controls are preserved. The replay cameras alter presentation only. A rotating camera draws additional terrain around the corners.

Run npm run measure to compare two CPU Canvas paths using a 960 by 540 logical viewport. The script simulates each flight for 105 ticks, draws every third tick and reads back a small patch to flush the draw. It drops three warm-up frames and reports median and 95th percentile milliseconds for the remaining 32 frames. It exercises the low tier by reporting two slow measurement windows. These timings exclude browser compositing, audio, simulation and the DOM.

## Polar stages, Skyball and practice

The two new arena rulesets share movement, second-seat inputs and fixed camera transforms with the original arena. The 80-second raid clock advances only during a live stage. A sweep records both pilots independently, including invulnerable crossings, to avoid repeated beam damage. On the pitch a single fixed tick computes both contact vectors before assigning ball velocity. A common kickoff sequence and per-player contact cooldowns make contested hits reproducible.

The recorder builds an ordered highlight index as the simulation advances. Its seek positions lead the scoring events so the player can intervene. A practice session reconstructs the selected world from the start of the original tape. Further input and refit choices bypass the recorder and all career, score and ghost writes. Retry restores the same tick. Returning to the menu restores any recording that a demo temporarily displaced. Seeking late into a long recording can take more time than a short seek.

The ice map and sun falloff are baked into a display-sized buffer in normal arena view. Full detail adds aurora contours and drifting snow. The beam warning, collision plane, lock locations, ball, jet bodies and shield arcs are visible on both quality tiers.
