# Roadmap

Also not built: spatial stereo panning of sounds, baked offscreen light sprites, a velocity-lean tilt, pre-hazard pitch cues, and a warning for gates (spikes have one).

Built: four realms with their own ground, palette, weather and skyline; the Hunter, one form per realm; the Voyage (eleven public-domain Cantos); a new rider and six board shapes; six lenses (Pixel fixes a coarse render scale the governor leaves alone) and three camera views; a handful of secrets; boosts (Gale, Veil, Echo: orbs that act on the Hunter and the light, never on the physics); the seven Nights of Journey mode (one ask per night, three endings: Unseen, Outrun, Found).

Also built: adaptive ground (a temper of -1, 0 or 1, stored in ghosts, never in Today's ride) and a fifth realm, the Hollow, past 6.4 km.

Per-realm music: one chord progression and brightness per realm, taking over at the next chord.

Trials: nine one-task courses (rings, air time, under the surface, perfect streak, boosts, a close Hunter, gems, a long ride) with a par and one to three stars.

Hollow secrets: three Lamps hang high in every Hollow stretch, worth 1,500 flow and counted in the save.

Next: a campaign of Nights beyond seven, more secrets in the other realms.

Ideas for each come from public-domain stories and from how games like Granny build fear out of sound, a simple loop and a pursuer you can hide from. Nothing here copies a character, a line or a map.

Also built: a new rider (bare head, ponytail, split coat, sash) with jump moves (stretch, grab, star, flip) and knee-bend landings; nine camera angles (Chase, Close, Epic, Low, Drone, Track, Dutch, Ahead, Cinema; G cycles); and a swell per realm, so the base waves differ from realm to realm. Ghost version 12.

Smoothness: `src/ease.ts` (easing curves, a critically damped follower, a spring, flowing noise). The camera's height and zoom follow with critical damping instead of an exponential ease, the shake flows instead of flickering, and the rider's board angle is filtered.

The Lamp Road (`src/story.ts`): one original story across the five realms. A prologue, five chapter cards (a wide shot with letterbox bars), short captions from Ember (the voice in the lamp), and a finale in the Hollow that lights the lamp (+100 gems the first time). Journey mode only; a beat counts as told only once its lines have played; Settings can switch it off or tell it again. Never pauses the ride, never touches physics.
