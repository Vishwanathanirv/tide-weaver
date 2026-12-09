# Wind-Weaver

A hooded rider crosses broken worlds on a glowing board. Hold to dive down a slope, let go to fly off the crest. Every dive, ring and apex plays a note, so every run composes its own score. Something follows by the sound of your board.

A coralctrl game. Free, in the browser, no sign-up. Play: https://wind-weaver.coralctrl.workers.dev/

## Feedback and stats

A coralctrl opening plays first. The speech-bubble button on the left edge sends written feedback, and the next button toggles full screen (phones go full screen on the first tap). Play counts, minutes and country are counted anonymously: no names, cookies or IP addresses, and Do Not Track is respected. Cloudflare Web Analytics is also enabled.

## Play

| Input | Action |
| --- | --- |
| Hold Space, click or touch | Dive down a slope; let go to fly off the crest |
| Hold in the air | Backflip; let go and the board settles. Land flat to bank the flips |
| Right Arrow, Shift, X, E or right-click | Surge: a burst of speed and a ring magnet |
| Touch: Surge button, swipe up, double-tap or a second finger | Surge |
| V | The Voyage log |
| C | Save the last 10 seconds as a clip |
| P or Esc, M, R, H | Pause, sound, hide the interface, how to play |

- **Your light** fades as you ride. Perfect dives and rings refill it. When it goes out the run ends and says why.
- **Perfect dive:** land along a downslope. It builds your streak and your speed.
- **Under the sand:** hold down a steep slope at speed and the board dives under. Collect buried gems, ride warm vents, let go to burst out skyward.
- **Flow tiers:** ride without a rough landing to climb from Calm to Flowing, Radiant and Transcendent.
- **Idle costs light:** about 3 seconds without a press and the light drains faster.
- **Zen** has no light and no ending. **Journey** is the long ride. **Today's ride** is the same dune for everyone until midnight UTC.

The first two runs are quiet: just the controls on screen. Cards and asks begin on the third.

## In time

The music keeps a steady beat. Land a clean dive on it and the ride answers: a little extra light and score, and a quiet "in time" mark. There is no metronome on screen. You hear it.

## Art styles

Fifteen traditional ways to see the dunes, plus Natural and Noir: Sumi-e, Ukiyo-e, Persian Miniature, Madhubani, Gond, Paper-Cut, Codex, Tomb Painting, Batik, Dot Painting, Illuminated, Tapestry, Tarot, Shadow Theatre and Celtic Knot. The lens button cycles them. The default, Surprise, draws a different one for every ride.

## The Lamp Road

Every 500 m as far as you have ever ridden, a lamp stands on the road. It is dim until you pass it, then it burns and returns a little light. Your road grows every time you ride further, and it is only yours: it lives on your device.

## The Realms

The ground changes character every 1.6 km and melts into the next, so no two stretches ride alike. Each realm has its own hills, palette, weather and skyline.

- **The Tides:** long swells, spray and lighthouses.
- **The Dunes:** a gentle climb and a steep lee, blowing sand, a Worm's ringed back.
- **The Rain City:** terraced rooftops and ramps, neon on wet air, towers and masts.
- **The Glass Reach:** sharp ridges of ice, snow, spires and bergs.
- **The Hollow:** caverns and lantern light under the world.

Five skies cross every realm (Dusk, Night, Haze, Noon, Storm). Set-pieces ride on top: sand vortices, stone gates, sky-rails, storm updrafts, the storm wall at 3 km, the Worm at 5 km and every 5, the eclipse at 8 km. At the end of each kilometre an oasis: calm, no traps, extra rings and gems.

## Creatures to ride

Huge creatures lie in each realm. Dive onto one and the board locks on; hold to run faster along its back, let go to leap off. Their places come from the seed, so a ghost rides the same ones.

- **Sea Dragon:** on the sea bed in the Tides, 1,600 m long.
- **Sharks and boats:** on the waves. Ride them, or take care: swim into a shark or fly into a mast and the ride is lost (not in Zen).
- **Sand Worm** in the Dunes, **Airship** in the Rain City, **Ice Whale** in the Glass Reach, **Lantern Ray** in the Hollow.

Skim a shark or a mast without touching it and it pays a close-call bonus. Each creature has its own sound.

## Beacons and fading light

A lantern tower stands every 2 km from 1.5 km. Passing one relights you and saves your place. If the light dies before the next, the last beacon pulls you back once with light (Journey only). The HUD shows the next beacon and whether you are safe. On a miss the picture holds for a moment and shows how far the next beacon is.

## Interface

The title keeps the sky clear for the name and the prompt, with sound and full screen in the corner and everything else behind More. In a run the top bar is sound, pause and full screen. The light gauge sits under the flow count and pulses below 25%. The progress bar shows realm and Beacon ticks with a glowing position dot. Zone banners wait above Canto cards.

## Pacing

Every 65 seconds the last 20 are an open glide: the Hunter falls back and no new hunt starts. Trials keep their own rules.

## Streak and sharing

Riding on consecutive days builds a streak; every third day earns a Streak Freeze, which covers one missed day (two kept at most). Flow tiers are Drifter, Lucid, Mythic and Ascendant. The end screen can copy the result, and when you beat a ghost you raced from a link it offers a revenge link that carries your ride back. Links also carry the art style and the rider's skin and scarf, worn for that link only. No account, no server.

## The Hunter

From 1.2 km something tracks you by the vibration of your board. It follows a gap behind you. While you ride on the ground it speeds up to your pace and a little beyond; in the air it hears nothing and falls back; under the surface it loses you, and if you stay down long enough it passes over. Ride slow and it gains. If the gap closes, it has you.

It takes the form of the realm: a fin through the swell, a ringed maw in the dunes, a searchlight drone over the city, a pale wolf in the ice. The edges darken as it nears, a heartbeat grows, and the desert whispers what to do. It is off in Zen and in your first three runs, and Settings can turn it off for a calm ride.

## Looks

- **The rider:** a hooded rider with goggles whose lens catches the light, a cloak and scarf that follow your speed, and a lantern at the hip that burns with your light. Three skins.
- **The boards:** each of the six is its own shape (length, thickness, rocker) with a lit strip and a tail jet that grows with speed.
- **Lenses:** Natural, Noir, Neon, Storybook and VHS, in Settings.
- **Camera:** Chase, Close or Epic.
- **Signature:** every perfect landing plants a glowing bloom in the ground that stays behind you, so your momentum visibly wakes the world. A clean ride also widens the view a little, and spikes glint a quarter of a second before they rise.
- **Tuning:** the numbers that decide the feel (camera, warnings, shadow, blooms, the Hunter's start) live in `src/config.ts`.
- **Secrets:** a few things on the horizon should not be there. The Voyage log counts the sights you have seen. Some old habits still work on the title.

## The Voyage

Eleven Cantos across the realms, each an old story retold where the game already has a matching moment. A Canto opens with a card (title, a line, its source), puts one ask in the top-left corner and pays a relic when you do it. Relics are kept for good and listed in the log (V, or the Voyage button), with the story behind each Canto once reached. A lantern marks where each Canto begins. After the Fourth a white bird follows you. The desert whispers a line the first time you burst out of the sand, ride a vortex, land a perfect dive and so on. Finish all eleven for 25 gems and a last line. Zen shows the cards but asks nothing. The end screen shows how far you got and the next relic to go for.

| Canto | From | Title | Story | Ask | Relic |
| --- | --- | --- | --- | --- | --- |
| I | 0 km | The Last Lamp | Tennyson, Ulysses | Land 2 perfect dives | Harbour Lamp |
| II | 0.3 km | The Open Mouth | after Homer, Odyssey XII | Ride a whirlpool | Whirlpool Glass |
| III | 0.9 km | The Singing Reef | after Homer, Odyssey XII | Fly through 5 rings | Wax Seal |
| IV | 1.5 km | The White Bird | Coleridge, The Rime of the Ancient Mariner | Surge through 2 rings | Albatross Quill |
| V | 2.1 km | The Buried King | Shelley, Ozymandias | Burst out of the sand twice | King's Coin |
| VI | 2.7 km | The Storm Wall | after Herodotus, Histories III | Outrun the storm wall | Storm Veil |
| VII | 4 km | The Heart Machine | Lang, Metropolis | Ride a storm updraft | Heart Gear |
| VIII | 5 km | The Barrow Worm | after Beowulf, the dragon of the barrow | Thread the rune ring | Worm Tooth |
| IX | 6.4 km | The Moving Element | Verne, Twenty Thousand Leagues Under the Sea | Burst out three times | Nautilus Shell |
| X | 8 km | The Feather Robe | after The Tale of the Bamboo Cutter | Fly through the eclipse | Robe Thread |
| XI | 10 km | The Sunless Sea | Coleridge, Kubla Khan | Reach 12 km | Sea-Glass |

Every source is in the public domain. A line in quotation marks is the author's own; a source that starts with "after" means the line is new, written for the game. A relic pays 3 gems the first time. Nothing in the Voyage touches the physics, so ghosts and daily dunes are unchanged.

## The music

Everything is synthesised at run time. The score sits in D minor: a slow four-chord bed (Dm9, Bbmaj7, Fmaj9, Cadd9) that crossfades with how you ride, and your moves play a D minor pentatonic melody on a reed, harp, glass or strings, quantised to an eighth-note grid so a run always sounds like music.

- Always: soft piano chords and a low drone.
- With speed: a harp arpeggio. From ×1.5: a deep frame drum.
- Above the clouds: glass bells and air. Under the sand: a low-pass sweep and a cello swell.
- At ×3.0, LOCKED IN: a deep drop, then drum and bass, and the dunes breathe with it.
- A rising pitch chain on rings and clean landings. Sand hisses under the board as you speed up.

## Also

- **Goals, boards, upgrades:** three goals at a time and a rank that rises; gems buy boards and three upgrades (Light Vessel, Pull Magnet, Surge Core). Rider skins, a daily chest, Second Wind.
- **Ghost races:** the Challenge link carries your whole run in a few hundred bytes; whoever opens it races a copy of you. No server.
- **Clips and postcards:** the last ten seconds as a 9:16 video with sound, or any moment as an image.
- **Offline:** after the first visit it plays with no connection and installs to the home screen.
- **Comfort:** a screen-shake slider, flashes off, calm motion, lighter particles.
- **Stats and portals:** anonymous play stats are off unless the build has `VITE_POSTHOG_KEY`, and players can switch them off. On Poki or CrazyGames the portal SDK adds a free rewarded Second Wind.

## How it works

- Vanilla TypeScript, Canvas 2D and the Web Audio API. No images, fonts or audio files: everything is drawn and synthesised.
- **Physics:** a fixed 60 Hz step with two sub-steps and render interpolation. Terrain is an analytic sum of seeded sines. Same seed and same input give the same run.
- **Rendering:** each layer is drawn per sky and blended by weight. Particles live in a fixed pool, so nothing is allocated per frame.
- **Saves:** two localStorage slots with checksums and schema validation, plus a copyable save code.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # physics, run rules, terrain, creatures, beacons, streak, saves, music, the Voyage (232 tests)
npm run build      # type-check and build to dist/
```

`dist/` is a static site. It deploys as is to Cloudflare Pages, GitHub Pages, itch.io (zip the folder) or a web-game portal.

## Hosting for income

GitHub Pages and Vercel Hobby are for non-commercial use. For a monetised build use Cloudflare Pages (free, commercial use allowed): build command `npm run build`, output `dist`. `public/_headers` already carries the security headers. Set `VITE_POSTHOG_KEY` as a build variable to switch stats on.

## Limits

- Browser only. Progress lives in localStorage on one device; a save code moves it between devices.
- Nothing is verified server-side, so a player can edit their own save or ghost. There are no leaderboards or purchases for that to matter.
- Difficulty was tuned by simulation against scripted riders, not yet by many real players.
- Touch features were checked on emulated phones and one real one. Safari clip recording is untested.
- The music and the look were measured and viewed in a browser, not yet judged by other players.

## Measured

Machine: a Windows developer laptop, Chrome driven by Playwright with software rendering (no graphics card), 1280x720, Node 22.

| What | Result | How |
| --- | --- | --- |
| Tests | all passing, deterministic physics replayed exactly | `npm test` |
| Frame pace (before the realms and the Hunter), new build against the sea build | 29.0 ms against 30.7 ms average over 10 s, same machine, same run | production builds, `requestAnimationFrame` deltas |
| Audio level | median -24 to -26 dBFS RMS, peaks between -3.6 and -2.6 dBFS, no clipping | analyser on the master mix, three skies, 12 s each |

The software renderer runs well below a real graphics card's frame rate, so the figures are for comparison only.

## Licence

All rights reserved.
