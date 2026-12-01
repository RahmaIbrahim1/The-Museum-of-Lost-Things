# Asset ledger

Every external asset used by the museum is recorded here: where it came from,
its license, where it lives in the project, and whether it has actually been
downloaded. Nothing is listed as "in project" unless the file exists.

Folder layout (served as-is by Vite from `public/`):

```
public/assets/
  models/    .glb models            (Sketchfab, Poly Haven)
  textures/  PBR texture sets        (AmbientCG, Poly Haven)
  hdri/      environment maps (.hdr) (Poly Haven)
```

## Milestone 1 — The Entrance

No external assets. The entrance is built from light, dust, fog and
typography only (all generated in shaders/CSS).

## Milestone 2 — The Forgotten Object

| Asset | Used for | Source page | Author | License | Path in project | Status |
| ----- | -------- | ----------- | ------ | ------- | --------------- | ------ |
| Hanging Picture Frame 03 | The floating photograph | https://polyhaven.com/a/hanging_picture_frame_03 | James Ray Cock | CC0 | `public/assets/models/photograph-frame.glb` | ✅ in project (optimised) |
| Studio Small 09 (HDRI) | Reflections on wood & glass (never shown) | https://polyhaven.com/a/studio_small_09 | Poly Haven | CC0 | `public/assets/hdri/studio_small_09_1k.hdr` | ✅ in project (1k) |

CC0 = public domain: free for any use, no attribution required (credited here anyway).

### How the model was optimised

Downloaded the **2k glTF** from Poly Haven (3.13 MB, 8 JPG textures at 2048px), then:

```powershell
npx gltf-transform optimize hanging_picture_frame_03.gltf public/assets/models/photograph-frame.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify false --instance false
```

Result: **one 411 KB `.glb`** — textures re-encoded to WebP at 1024px,
geometry compressed with meshopt (decoded in the browser by
`MeshoptDecoder`, see `src/world/loaders.js`). Geometry is not simplified:
the carved details are what make it look real.

## Milestone 3 — The Room of Letters

| Asset | Used for | Source page | Author | License | Path in project | Status |
| ----- | -------- | ----------- | ------ | ------- | --------------- | ------ |
| Postcard Set 01 | 20 floating postcards (photos on the front, real handwriting on some backs) | https://polyhaven.com/a/postcard_set_01 | James Ray Cock (model, textures), Jurita Burger (graphic design) | CC0 | `public/assets/models/postcards.glb` | ✅ in project (optimised) |
| Paper 006 | Colour of the unsent letters (aged beige paper scan) | https://ambientcg.com/a/Paper006 | ambientCG | CC0 | `public/assets/textures/paper/paper_color.webp` | ✅ in project |
| Paper 003 | Crease normal map + roughness of the letters | https://ambientcg.com/a/Paper003 | ambientCG | CC0 | `public/assets/textures/paper/paper_normal.webp`, `paper_roughness.webp` | ✅ in project |
| La Belle Aurore (font) | Handwriting drawn onto the letters | https://fonts.google.com/specimen/La+Belle+Aurore | Kimberly Geswein | SIL Open Font License | loaded from Google Fonts | ✅ |

Postcards: downloaded the 2k glTF (1.68 MB), optimised to **814 KB** with
`--join false` so the 20 cards stay separate objects, and `--texture-size 2048`
because one texture atlas is shared by all 20 cards:

```powershell
npx gltf-transform optimize postcard_set_01.gltf public/assets/models/postcards.glb --compress meshopt --texture-compress webp --texture-size 2048 --simplify false --instance false --join false
```

Paper maps: the 1K JPG sets were downloaded and re-encoded to WebP
(86 KB + 14 KB + 7 KB). Only the three maps actually used were kept.

### Optional — envelopes (needs your manual download)

No envelope model exists on Poly Haven or AmbientCG. Sketchfab has
downloadable ones, but downloading requires your Sketchfab login, so they
are **not** in the project. Candidates found via Sketchfab's search
(downloadable, license **CC Attribution** → credit the author here if used;
I have not inspected them visually):

- "Letter & Envelope Assets" — https://sketchfab.com/3d-models/bb05f9a28e2b455da934a0b2ea2fc444
- "Stamp Envelope" — https://sketchfab.com/3d-models/b2be990d9e93441d939631c49738f591
- "Paper envelope" — https://sketchfab.com/3d-models/796bd8289a544a8bad02d016cc23b3b2

To add one: Download → glTF (.glb) → optimise it with the same
`gltf-transform optimize` command (texture size 1024) → save as
`public/assets/models/envelope.glb` → in `src/scenes/lettersScene.js` set
`OPTIONAL_ENVELOPE = { path: 'models/envelope.glb', count: 8, size: 0.3 }`.

## Milestone 4 — The Room of Time

No new downloads (by request: skip further asset research). The clock is a
sculpted object built in code (`src/world/clock.js`) that reuses assets
already in the project:

- dial printed on the **Paper 006 / Paper 003** scans (AmbientCG, CC0)
- brass and steel reflect the **Studio Small 09** HDRI (Poly Haven, CC0)
- numerals in **Cormorant Garamond** (Google Fonts, SIL Open Font License)

The optional envelope for Room 03 (see above) was not added.

## Milestone 5 — The Things We Never Said

| Asset | Used for | Source page | Author | License | Path in project | Status |
| ----- | -------- | ----------- | ------ | ------- | --------------- | ------ |
| Painted Wooden Chair 02 | The empty chair | https://polyhaven.com/a/painted_wooden_chair_02 | Kirill Sannikov | CC0 | `public/assets/models/empty-chair.glb` | ✅ in project (2.4 MB → 405 KB) |
| Flower Gazania | The flower (the fullest of the 8 scanned plants is used) | https://polyhaven.com/a/flower_gazania | James Ray Cock (model), Jenelle van Heerden (photography) | CC0 | `public/assets/models/flowers.glb` | ✅ in project (2.85 MB → 532 KB) |
| Postcard Set 01 (reused) | The photograph (one card: a beach at sunset) | see Milestone 3 | | CC0 | `public/assets/models/postcards.glb` | ✅ reused |
| Paper 006 / 003 (reused) | The folded note | see Milestone 3 | | CC0 | `public/assets/textures/paper/` | ✅ reused |
| — | The key: built in code (`src/world/key.js`), no CC0 key model available | | | | | ✅ |

Both downloads: 1k glTF from Poly Haven, optimised with the usual command
(`--texture-size 1024`; the flowers also with `--join false` so the plants
stay separate). The flower's vertex colours (baked ground shadow) are
switched off at runtime — see `neverSaidScene.js`.

## Room 06 — Unfinished Stories (added after the original six)

No new assets. The book is built in code (`src/world/book.js`): pages are
the **Paper 006 / 003** scans (AmbientCG, CC0) with text typeset in
**Cormorant Garamond**; the cover reuses the paper normal map for texture.
The stories themselves live in `src/config/stories.js`.

## Room 07 — Forgotten Memories (added)

No new assets. The photograph made of light reads its pixels straight out
of the **Postcard Set 01** texture atlas (Poly Haven, CC0) — the Amsterdam
canal card — and redraws them as ~24,000 sepia points
(`src/world/memoryImage.js`).

## Room 08 — Lost Property (added)

No new assets. ~1,400 luggage tags drawn with one InstancedMesh
(`src/world/tags.js`); their labels are a 4×4 texture atlas drawn on a
canvas over the **Paper 006** scan (AmbientCG, CC0), in **La Belle Aurore**
and **Inter Tight** (Google Fonts, SIL OFL). Label texts: `src/config/lostProperty.js`.

## Room 09 — Paths Not Taken (added)

No new assets. The floor's grain is the **Paper 003** normal map (AmbientCG,
CC0), tiled; the footprints are a shoe print drawn on a canvas and
instanced ~200 times (`src/world/footprints.js`).

## Room 10 — Letting Go (added)

No new assets. The paper boats are folded in code (`src/world/paperBoat.js`)
from the handwritten letter textures of Room 03 (**Paper 006 / 003**,
AmbientCG, CC0); the water is three.js's `Reflector` with a custom ripple
shader (`src/world/water.js`); the candle glow is a canvas gradient.

## Room 11 — The Exit (was Milestone 6), with its finale

The finale (`src/scenes/finaleScene.js`) gathers one echo of every room
around the last beam. No new assets: each echo is rebuilt from the assets
and builders listed above (frame, postcards, chair, flowers, HDRI, paper
scans, fonts) — nothing is downloaded twice beyond the browser's cache.

No new assets. The last room is deliberately almost empty: one beam of
light, its pool on the floor and dust — the entrance's own building blocks
(`lightShaft.js`, `dust.js`), with nothing in the light.
