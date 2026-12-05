# Wind-Weaver

A hooded rider carves endless dunes. Hold to dive down a slope, let go to fly off the crest. Every dive, ring and apex plays a note, so every run composes its own score.

A coralctrl game. Free, in the browser, no sign-up. Play: https://tide-weaver.vishwanathanirv.workers.dev/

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
- **Zen** has no light and no ending. **Journey** is the long ride. **Today's dune** is the same dune for everyone until midnight UTC.

The first two runs are quiet: just the controls on screen. Cards and asks begin on the third.

## The desert

Five skies, one a minute, crossfading: **Amber Dusk**, **Blue Hour**, **Ember Night**, **Noon Gold** and **Dust Storm**. The dunes have a long windward slope and a steep lee, lit on the crest and shaded behind it.

- **The Dune Sea** (0 to 1 km), **The Mirage Flats** (1 to 2 km: split rings, collapsing crests) and **The Glass Storm** (2 km on: crystal spikes, stone gates that move on the beat).
- **Sand vortices** throw you out faster than you went in. **Stone gates**, three in a row, bring a blessing. **Sky-rails** carry you across the air. **Storm updrafts** lift you above the clouds.
- **Oases** at the end of every kilometre: calm, no traps, extra rings and gems.
- **The storm wall** rises behind you at 3 km. Stay ahead of it and it falls away.
- **The Worm** at 5 km and every 5: its ringed back is a ramp, with a ring of runes to thread.
- **The eclipse** at 8 km: gravity eases and jumps become long leaps.
- Ornithopters cross the far sky, and a squadron flies alongside a streak of perfect dives.

## The Voyage

Eleven Cantos across the sand, each an old story retold where the game already has a matching moment. A Canto opens with a card (title, a line, its source), puts one ask in the top-left corner and pays a relic when you do it. Relics are kept for good and listed in the log (V, or the Voyage button), with the story behind each Canto once reached. A lantern marks where each Canto begins. After the Fourth a white bird follows you. The desert whispers a line the first time you burst out of the sand, ride a vortex, land a perfect dive and so on. Finish all eleven for 25 gems and a last line. Zen shows the cards but asks nothing. The end screen shows how far you got and the next relic to go for.

| Canto | From | Title | Story | Ask | Relic |
| --- | --- | --- | --- | --- | --- |
| I | 0 km | The Last Well | FitzGerald, Rubaiyat of Omar Khayyam | Land 2 perfect dives | Well Lamp |
| II | 0.3 km | The Sand Vortex | after The Thousand and One Nights, the Fisherman and the Jinni | Ride a sand vortex | Vortex Glass |
| III | 0.9 km | The Singing Sands | after Marco Polo, The Travels | Fly through 5 rings | Silent Bead |
| IV | 1.5 km | The Thirty Birds | after Attar, The Conference of the Birds | Surge through 2 rings | Simurgh Quill |
| V | 2.1 km | The Buried King | Shelley, Ozymandias | Burst out of the sand twice | King's Coin |
| VI | 2.7 km | The Storm Wall | after Herodotus, Histories III | Outrun the storm wall | Storm Veil |
| VII | 4 km | The Bird of the Valley | after The Thousand and One Nights, Sinbad the Sailor | Ride a storm updraft | Roc Plume |
| VIII | 5 km | The Barrow Worm | after Beowulf, the dragon of the barrow | Thread the rune ring | Worm Tooth |
| IX | 6.4 km | The Centre of the Earth | after Verne, Journey to the Centre of the Earth | Burst out of the sand 3 times | Deep Lantern |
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
npm test           # physics, run rules, terrain, saves, music, the Voyage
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
| Frame pace, new build against the sea build | 29.0 ms against 30.7 ms average over 10 s, same machine, same run | production builds, `requestAnimationFrame` deltas |
| Audio level | median -24 to -26 dBFS RMS, peaks between -3.6 and -2.6 dBFS, no clipping | analyser on the master mix, three skies, 12 s each |

The software renderer runs well below a real graphics card's frame rate, so the figures are for comparison only.

## Licence

All rights reserved.
