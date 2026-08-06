# 그날 아침 — The Last Morning

A first-person walkable memorial scene in the browser, recreating the morning of
March 26, 1991 in Seongseo, Daegu — the "Frog Boys" case (개구리 소년 사건).

This is a **memorial, not a game**: no violence, no jump scares, no perpetrator,
no faces. The weight is carried by space, weather, and restraint.

## Run

```bash
npm install
npm run dev
```

Open the printed localhost URL. Click **들어가기** to enter (this also grants
pointer lock and unlocks audio).

**Controls:** WASD — walk (slowly, on purpose) · mouse — look around · Esc — pause.

## The experience

You spawn in a village alley on election morning, 1991. Five silhouettes walk
ahead of you through the fog — always ahead, never catchable. At the village
edge a mother's voice calls one boy home. Then the choice is yours, made with
your feet: follow the sixth boy back into the village, or follow the five onto
the mountain path. Both paths end in the same place: a black screen, music,
and the facts of the case.

## Audio (all optional)

The scene runs correctly in **total silence** — every missing file is skipped
with a console note. To enable sound, drop mp3 files into `public/audio/`:

| File | Content |
| --- | --- |
| `ending-this-bitter-earth.mp3` | Ending music (e.g. This Bitter Earth / On the Nature of Daylight) — **you provide this** |
| `ambient-village.mp3` | Distant town, crows, wet street (loop) |
| `rain-loop.mp3` | Soft drizzle (loop) |
| `footsteps-wet.mp3` | One wet footstep (played with pitch/volume variance) |
| `children-distant.mp3` | Faint children's voices far ahead (loop) |
| `mother-call.mp3` | The mother's call — if absent, the moment plays as subtitle + the rain going quiet, which is also intentional |
| `village-warmth.mp3` | A door, breakfast sounds (village ending) |

## Facts embodied in the scene

- March 26, 1991 was a public holiday for South Korea's first local elections
  in 30 years — hence the banners, posters, and the polling-station queue.
- The boys went to collect **salamander eggs** (the "frog" name was a press error).
- The sixth boy, Kim Tae-ryong, was called home to breakfast and survived.
- 300,000 searchers; Mt. Waryong searched 500+ times; found September 26, 2002,
  ~2 km from home. The case remains unsolved; the statute of limitations lapsed
  in 2006.
- The two faint clothing tints among the five silhouettes (red, purple) are the
  only documented garment colors — Park Chan-in and Kim Jong-sik.

## Tech

Vite + React + TypeScript · three.js via @react-three/fiber ·
postprocessing (DoF, grade, chromatic aberration, vignette, grain) ·
zustand narrative state machine · howler audio. All textures are procedural
canvas textures; no external assets required.
