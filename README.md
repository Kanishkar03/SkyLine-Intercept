# Skyline Intercept 7.0 · Aurora Sound

A top-down free-flight arcade game built with strict TypeScript, Canvas 2D, Vite, React, Tailwind CSS and Web Audio. Fly three aircraft across twelve missions and seven regions. Challenge a second pilot or defend a relay together over Cinder Basin. Race over Nova City or disable the Helix reactor. Attack a moving naval convoy, defend a transport in the mountains and challenge the Valkyrie over a rain-soaked harbor.

![F-22A over the Pacific, photographed by Staff Sgt. Jessi Roth, U.S. Air Force](public/specter-photo.webp)

## Play immediately

If you downloaded the release ZIP, extract it and open **Play.html** in a modern desktop browser. It includes the game, fonts, art and audio synthesis code. No server or downloads are needed for that copy. Storage for local files varies by browser. Use the hosted build for a consistent origin.

Open **Missions** and pick **Polar Siege**, **Skyball**, **Rival Wings** or **Last Stand** for shared play. Select your two jets and choose **Local 2P** for a shared match or **Rookie AI** or **Veteran AI** to fly alone. Select **Watch flight demo** for an example run or use **Select** and then **Launch mission** to fly. On an existing installation your previous selection is preserved.

For the naval mission, choose **Missions → Fleet Strike** and **Hangar → Specter → Wingmen → Railgun**. Confirm each selection, then press Enter or select **Launch mission**. Existing pilots keep their last mission. Your aircraft starts moving automatically. Move your pointer toward an enemy and aim at the cyan lead circle. Hold left click in short bursts. When you see green lock brackets, fire a missile with E or right click. Red indicators locate enemies outside the view.

## Choose a mission

| Mission | Objective | Bonus |
| --- | --- | --- |
| Polar Siege | Destroy four shield nodes, two cannons and Borealis. Each pilot must fly through their own ring to expose the core. | Earn 300 points per ring, 150 per link burst and 50 per remaining second on victory. |
| Skyball | Attack the opposite goal with your jet. P1 scores on the right. | P1 earns 25 per touch, 200 per save and 1,000 per goal. Winning earns 500 plus 10 per full second remaining. |
| Rival Wings | Win two rounds against another pilot or an AI rival. | P1 earns damage and round points plus 1,000 for winning the match |
| Last Stand | Defend the relay and destroy the Warden in the final wave. | Both pilots contribute to the score. Earn five points per remaining relay HP on victory. |
| Blackout | Fly through three relays, dodge the pulses and destroy Helix. | 500 per relay and 3,500 for victory plus kill scores |
| Neon Circuit | Finish two laps of nine gates each in under 150 seconds. Beat both rivals for a win. | 150 per gate or 300 for a clean line. First place earns 1,800 plus 20 points per unused second. |
| Fleet Strike | Sink two destroyers, then attack the exposed carrier. | 3,000 for victory plus the ship and fighter scores |
| Stormfront | Fly the rings, defend the transport for 30 seconds and defeat the Valkyrie. | 400 per signal, stage bonuses and 4,000 for victory |
| Sky Siege | Start directly in the two-phase fortress fight. | 2,000 for victory plus clear and kill rewards |
| Endless Patrol | Survive as many waves as possible. An Ace joins every third wave. | 250 × wave number for each clear |
| Ace Hunt | Clear three waves. The final Ace fires paired missiles at half health. | 1,500 points on completion plus wave bonuses |
| Blitz | Destroy eight aircraft within 90 seconds of flight time. | 25 points per second left, rounded up, plus wave bonuses |

Try the F-27 Specter for quick missile locks, the XF-9 Kestrel for tight turns or the A-12 Atlas for armor and firepower. Switch directly with the three bars beside the aircraft name or compare the full specifications in the hangar.

In standard combat, every second kill drops a supply marker for 14 seconds. Fly through violet lightning for ten seconds of twin cannon fire, a green cross to repair hull and shields or a blue ammunition symbol to reload and refresh boost and flares. Large desktop layouts include a radar in the lower left. The pale blue wedge shows your lock cone. Red dots track hostiles, gold marks the Ace and pale yellow dots warn of enemy missiles.

## Flying over Aurora Sound

**Polar Siege** gives the team 80 seconds of active flight. The motorized shield nodes have orange health arcs. Face a node to fire, then turn away from the yellow warning lane before the red beam sweeps. A roll protects you during the crossing. Stay near your partner for a combined 2.6 seconds to charge the green link. Every burst removes hostile rounds, refills boost and gives both pilots four seconds of twin fire. When the final rings appear, cyan flies through the ring on the upper left and magenta flies through the one on the lower right. If someone goes down, fly over their marker for an early revival. They return automatically after five seconds.

**Skyball** replaces cannons with contact shots. Approach from behind the gold ball to send it forward. Use boost for a harder hit. In close range, point the nose at a goal and use the roll button for a power shot. Strike recharges in four seconds. A match ends at three goals or after 90 seconds of active play. A tie opens larger goals for up to 25 seconds. The next goal wins, with a draw if time runs out. Kickoffs and celebrations pause the clock.

**Practice here** lets you take control during your previous flight or a demo. Use the timeline or **Highlights** to jump to moments such as a goal setup, the shield locks or a link burst. Choose **Practice here**, then fly normally. Pause and select **Retry checkpoint** to try the same moment again. Practice uses the recorded aircraft and crew. Your original recording, XP, best times and score records remain unchanged. Select **Main menu** to return to normal flight. Practice is available during flight, before the final results and outside the upgrade selection screen.

## Shared arena controls

All four shared modes use one screen. Local 2P requires both pilots on the same device. Turn once each to start the countdown. In combat your cannon fires automatically at a target inside your forward cone. The small arrow ahead of the nose shows your heading. The orange strip under the hull bar is boost fuel. Turn sharply at cruise speed and accelerate to escape. Roll through incoming fire to avoid damage and recover fuel.

| Pilot | Turn | Boost | Roll |
| --- | --- | --- | --- |
| P1 in cyan | A / D or mouse | W | S |
| P2 in magenta | Left / Right | Up | Down |
| Standard gamepads in browser order | Left stick | Left trigger | Right bumper |

Arena keys are fixed. On touchscreens each local pilot has a stick and a roll or strike button. Drag a stick to its outer edge to boost. Use landscape orientation on larger phones or a tablet. Press a button on each connected gamepad to let the browser detect it. Some keyboards limit simultaneous keys. P or Esc pauses the match.

The arena uses its own cruise speeds, automatic guns and wing colors. You keep the selected aircraft's hull and handling differences. Choose jets from the two dropdowns in Missions. Cannon, missile, support, custom paint and Focus settings apply to the other missions. Orange twin-gun pickups double your shots for 4.8 seconds. Green crosses repair up to 32 hull points and also repair the relay during Last Stand.

**Rival Wings** closes the safe ring after 22 seconds. Outside it, your hull drains. At 42 seconds damage applies everywhere. Simultaneous knockouts trigger a one-hit tiebreak. A second simultaneous knockout ends the match in a draw. Career scores and wins belong to P1. The match summary compares both pilots.

**Last Stand** has three waves. Body-block incoming shots or roll through a projectile to intercept it. Fly through the marked location of a downed partner to revive them before their five-second automatic return. Each clear restores the jets and repairs up to 35 relay HP between waves. In wave three, intercept the Warden's direct fire and evade the radial bursts. Losing the relay ends the mission.

All four modes support silent replays, seek, speed control and frame export. Chase follows P1 in the arena. The guided demos use Specter and Kestrel. Aurora Sound and Cinder Basin also appear in the zone picker for Sky Siege, Endless Patrol, Ace Hunt and Blitz.

## Night flights in 5.0

**Blackout** starts on a straight approach to relay A. Cross B and C in either order. Every link restores boost, resets the roll cooldown and adds up to 20 shield points and a missile. The third link grants five seconds of twin fire. Aim for the exposed center of the reactor and watch the red pulse as it travels outward. The fight accelerates below half integrity.

**Roll** with R just before impact. A roll protects you for 0.62 seconds and takes four seconds to recharge. An actual dodge clears heat and a jam, and restores up to 35% boost once per roll. If R already has a function in your profile, check Controls for the free key assigned during migration.

**Neon Circuit** uses steering, throttle, boost and Focus. Aim down the cyan route, release boost before each bend and line up your velocity through the gold center as you enter the outer ring. A clean line adds 52% fuel. Any other crossing adds 14%. Focus slows the entire race, including the race clock. Finish even if you drop behind. Your fastest finish stores a ghost jet and all 18 gate times locally for the next flight. Negative split times mean you are ahead. Disable the ghost in Settings. Your personal time is separate from your high score.

Use **Watch flight demo** under either mission for a real simulated run. During a replay, select **Flight cam** to cycle between normal flight, a rotating nose-up chase view and a wider view. **Save frame** pauses playback and downloads a PNG of the Canvas without the menu. Demos preserve the previous player recording and earn no points or XP. Match aircraft and equipment in Hangar to practice the demo's line. The demo uses Specter with Arc Storm and Railgun.

## Combat equipment

**Fleet Strike** opens over Rift Coast. Follow the two cyan links from the carrier to its destroyers. The carrier blocks locks and damage until both destroyers sink. Breaking the shield restores up to two missiles and 30 shield points. Your jet can fly over ships. Watch for the shrinking circles inside red flak zones and bank clear before the timer reaches zero.

**Focus** slows the action to 38% for about three seconds of real time under normal frame pacing. Press C once to activate it. If C is already bound, check Controls for the assigned key. It needs 16 seconds of normal flight to recharge. Each kill restores 15% of the meter.

In **Hangar**, equip a primary weapon on any of the three aircraft. The panel shows damage for the selected jet. All three weapons use heat and support Twin cannon pickups.

| Weapon | Best use |
| --- | --- |
| Vulcan | Rapid bursts while following a moving fighter |
| Scatter | Five projectiles per barrel in a short, widening fan |
| Railgun | A fast, high-damage round on a long approach |

Select **Watch replay** after a flight, or **Pilot log → Watch last flight** after retiring from pause. Seek on the timeline, play at 0.5×, 1× or 2×, and press Esc to return to the menu. Replays are silent and use flight time. They skip pauses and upgrade selection. Only the latest flight in this tab is stored, up to its first 15 minutes. A new flight or a page reload replaces it. Playback earns no XP and writes no scores.

## Campaign and equipment

**Stormfront** takes you through Coral Strait in daylight, North Fjord at dusk and Port Meridian at night. Follow the cyan direction marker to find the rings. Defend the green transport while the timer counts down. The Valkyrie tracks you in amber, then commits to the red lane. Turn across it before the cannon fires. Sky Siege, Endless Patrol, Ace Hunt and Blitz let you choose any of six zones.

Between campaign legs, choose one upgrade. Heavy rounds hit harder, Fast lock halves lock time and adds two missile slots, Rapid recharge shortens the special cooldown and Heat sinks let you fire longer. Pick two different upgrades per run. Each stop restores shields, fuel and ammunition, refreshes the special system and repairs up to 25 hull points.

In the **Hangar**, pick Solar, Glacier or Orchid wing markings and one support system. Activate it with **Q** by default. If you already used that key, check Controls for your new binding.

| System | Effect | Recharge |
| --- | --- | --- |
| Arc storm | Three electrical bursts spaced 0.8 seconds apart. Each deals 48 damage to up to four targets. Begin within 650 m and chain up to 480 m between targets. | 21 s |
| Wingmen | Two autonomous drones follow you and fire for 10 seconds | 26 s |
| EMP burst | Clears nearby hostile rounds and silences enemy weapons within 680 m for 5 seconds | 17 s |
| Aegis shield | Absorbs all damage to your jet for 4 seconds | 19 s |

**Pilot log** tracks seven ranks and fourteen medals, flight time, kills, pickups and your best combo. Each completed or retired flight earns 1 XP per 10 points, rounded down, plus 250 XP for a victory. Career tracking began with version 3. Scores and previous wins are retained in the same browser on the same site.

In **Settings**, turn off **Weather, lighting and city detail** for a lighter rendering load. You can also toggle camera shake and the FPS counter.

## Run the source

Use a current Node.js 22 release (22.12 or later) or Node.js 24 with npm. In VS Code, open the extracted folder containing package.json and run the following in a new terminal.

```sh
npm ci
npm run dev
```

Open the local address Vite prints. Edit the TypeScript and CSS under `src/`. Vite reloads the page as you work. The offline export is a generated copy. Run `npm run offline` after editing to refresh it.

| Command | Purpose |
| --- | --- |
| `npm test` | Run headless unit and integration tests with Vitest |
| `npm run stress` | Benchmark the simulation over 1,200 ticks |
| `npm run build` | Type-check source and tests, then build the deployable dist folder |
| `npm run preview` | Preview the latest dist build locally |
| `npm run check` | Run unit tests and the production build |
| `npm run offline` | Build and export a portable Play.html |
| `npm run city` | Rebuild the included Nova City street layer with the seeded Canvas map generator |
| `npm run arena` | Render a 720p arena preview with automated pilots and synthesized effects. Requires FFmpeg. Use SKY_MOVIE for a fresh output path. |
| `npm run polar` | Render a short Skyball and Polar Siege video from simulated flight with synthesized effects. Requires FFmpeg and a new output file path. |
| `npm run caldera` | Recreate the Cinder Basin volcanic terrain locally |
| `npm run measure` | Compare CPU Canvas frame times in the city and arena missions with full and adaptive low detail |
| `npm run showcase` | Render a 720p Nova City showcase with the demo pilot and synthesized effects. Requires FFmpeg. Set SKY_MOVIE to a new output filename. |
| `npm run capture` | Optional developer tool that renders a silent 720p Fleet Strike demonstration with an automated pilot and a preview overlay. Requires FFmpeg with libx264 on PATH. Set SKY_MOVIE to choose a fresh MP4 path. |

## Standard flight controls

| Action | Keyboard or mouse | Standard gamepad |
| --- | --- | --- |
| Start or fly again | Enter | A |
| Point the nose | Move mouse | Left stick |
| Turn left or right | A / D or left / right arrows | Left stick |
| Increase or decrease throttle | W / S or up / down arrows | D-pad up / down |
| Fire cannon | Space or left mouse | Right trigger |
| Fire locked missile | E or right mouse | A |
| Release flares | F | B |
| Special system | Q | X |
| Focus | C | Y |
| Evasive roll | R | Right bumper |
| Pause replay or exit | Space or Esc | A or Start |
| Choose upgrade | Click a card or press its number | D-pad then A |
| Afterburner | Hold Shift | Left trigger |
| Pause or resume | P or Esc | Start |

Keyboard turns take priority until the pointer moves again. You can disable mouse steering under Settings. Select a key in Controls to rebind it. Reusing an assigned key swaps the two assignments. The arrow keys, P, Esc and right Shift remain shortcuts. Gamepad availability depends on the browser and the controller's standard mapping. Press a controller button once to let the browser discover it. If audio stays silent, interact with the page using a keyboard or pointer.

Touch controls appear on coarse pointers and small screens. Drag the stick to steer. Pull near the center to slow down or push to the outer edge to accelerate. The right cluster fires the cannon, launches missiles, releases flares, boosts, rolls, slows time and activates the selected system. Landscape gives more room for the HUD.

## Publish your own copy

The project is static and uses relative asset URLs. There is no API server, database, account setup, environment file or secret required.

- For a Git deployment, push the source folder to your repository and import it in Netlify or Vercel. Use `npm run build` and output directory `dist`. A Netlify configuration is included.
- For a manual deployment, upload the contents of the built `dist/` directory to a static web host. Keep index.html next to the assets directory.
- For a simple offline demo, distribute the generated Play.html. Keep the third-party notices included.
- GitHub Actions runs the checks on pushes and pull requests. The workflow does not publish your game.

## Project guide

| Location | Responsibility |
| --- | --- |
| `src/core/` | Fixed clock, state transitions, typed event bus, input adapter and object pools |
| `src/config/` | Keyboard defaults and device-independent commands |
| `src/data/balance.json` | Aircraft stats, weapons, map, wave pacing and score constants |
| `src/simulation/arena.ts` | Two-pilot controls, team rules, wave director and rival AI |
| `src/simulation/polar.ts` and `skyball.ts` | Three-stage raid, formation charge, contact rules and sudden death |
| `src/rendering/aurora.ts` | Ice, polar light, pitch, animated reactor and warning lanes |
| `src/rendering/arena-view.ts` | Shared camera, relay and Warden visuals |
| `src/rendering/volcano.ts` | Cached terrain, lava pulses and embers |
| `src/data/flight.ts` | Airframe tuning, mission objectives, countdown and Ace health |
| `src/data/operations.ts` | Campaign, support systems, paints, upgrades and objective tuning |
| `src/data/strike.ts` | Loadouts, Focus, ship integrity and flak timing |
| `src/simulation/` | Flight, steering, collision detection, scoring and wave lifecycle |
| `src/rendering/` | Camera, cached sky layers, aircraft, ordnance, guidance markers and particle effects |
| `src/audio/` | Synthesized sound effects, engine modulation and stereo voice pool |
| `src/ui/` | React menus, settings, HUD, touch controls and the engine bridge |
| `src/persistence/` | Validated local records and preferences |
| `tests/` | Unit, gameplay replay, architecture and load tests |
| `docs/` | Game design and engineering notes |

The game stores the selected airframe and mission, per-mode scores, best patrol wave, mission wins and settings under `skyline-intercept.v1` in browser storage. The original score and wave remain with Endless Patrol on the same site and browser profile. A new record saves when a flight ends, restarts or returns to the main menu. Scores do not sync across browsers, devices or domains. If storage is blocked, the game keeps records in memory for the tab.

The title screen uses three original U.S. Air Force photographs of real aircraft to illustrate the fictional fleet. The hangar and the arena draw each jet from the same vector paths. Nova City uses a procedural Canvas street map with projected towers and moving traffic. Cinder Basin uses procedural terrain. The other five terrain textures, including Aurora Sound, use generated imagery. Anton, IBM Plex Mono, Barlow, Barlow Condensed and Lucide icons are bundled. See [third-party notices](public/THIRD-PARTY-NOTICES.txt).
