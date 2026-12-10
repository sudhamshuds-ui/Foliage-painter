# Foliage painter

A small three.js tool for painting gardens onto a painted lawn: 30 trees, shrubs, flowers, grasses and stones, five seasons with weather, and birds and butterflies. Everything casts soft sun shadows and sways in the wind.

Built with React, [Base UI](https://base-ui.com), zustand, Sonner and three.js, bundled by Vite.

## Run it

```bash
npm install
```

```bash
npm run dev
```

`npm run build` writes the static site to `dist/`. `vercel.json` tells Vercel to build with Vite and serve `dist/`.

## Layout

| File | What it holds |
| --- | --- |
| `src/engine.js` | The scene, placing and erasing, seasons, the panel thumbnails, the frame loop |
| `src/gl/atlas.js` | The leaf atlas: sixteen tiles painted on a canvas at load |
| `src/gl/materials.js` | Shaders for leaf cards, wind, grow-in, seasons, snow and the painted light ramp; the instanced pools |
| `src/gl/assets.js` | One builder per asset |
| `src/weather.js` | Rain with splashes, snow, falling leaves and petals |
| `src/critters.js` | Butterflies, flying birds and robins |
| `src/data.js` | The asset catalogue and the five seasons |
| `src/store.js` | The zustand store: chosen asset, season, eraser |
| `src/App.jsx` | Asset panel, season switch and dock |

## Using it

- Pick an asset in the panel, then click or drag on the ground. Small plants paint a patch, trees and stones go one per spot, hedges and stepping stones lay a row along the stroke.
- **Erase** in the dock turns strokes into an eraser. **Undo**, **Clear** and **Reset view** sit beside it.
- The season switch eases the whole garden into Spring, Summer, Monsoon, Autumn or Winter.

## Assets

| Group | Assets |
| --- | --- |
| Trees | Oak, Apple, Cherry, Birch, Willow, Cedar, Pine, Cypress |
| Shrubs | Bush, Hedge, Rose, Lavender, Fern |
| Flowers | Foxglove, Sunflower, Tulips, Daisies, Wildflowers |
| Grasses | Grass, Reeds, Moss |
| Stones | Boulders, Tall stone, Outcrop, Cairn, Pebbles, Stepping stones, Log, Stump, Mushrooms |

## Seasons

| Season | What changes |
| --- | --- |
| Spring | Fresher, yellower greens; petals drift down; most butterflies |
| Summer | The base look |
| Monsoon | Overcast light and soft shadows, deeper wet greens, rain streaks and splash rings, stronger wind; butterflies shelter |
| Autumn | Deciduous leaves turn gold, orange and red, grasses go to straw, flowers thin out, leaves tumble down |
| Winter | Snow settles on every upward face, deciduous crowns lose most leaves, flowers die back, snow falls |

Evergreens (cedar, pine, cypress, hedge, moss) keep their colour all year.

## Controls

- Left drag: place the chosen asset
- Right drag: orbit. Shift + right drag: pan. Scroll: zoom
- Hold Space and left drag: orbit
- Ctrl/Cmd + Z: undo
- On a touchscreen: one finger places, two fingers orbit and zoom

## How the painterly style is drawn

- **Leaf cards.** Crowns, bushes and ground cover are clouds of small square cards. Each card shows a leaf cluster or flower cut from one texture atlas that is painted on a canvas when the page loads. All cards of one kind are a single `InstancedMesh`.
- **Facing the viewer.** The vertex shader turns every card toward the camera, spins it by a per-card random angle and lets it flutter in the wind. Grass tufts and spikes only turn about the vertical axis. When the shadow map is drawn the same cards face the sun, so shadows are full leaf silhouettes.
- **Soft volume.** A card's lighting normal is not the card's own: it points out from the clump it belongs to, blended with the whole crown, and is stored as the instance rotation. Light falls across a crown as if it were one soft shape.
- **Painted ramp.** After three.js lighting and shadows, the fragment shader measures how lit the pixel is and repaints it from a cool, darker shadow colour to a warm yellow highlight. A per-leaf value baked into the atlas nudges that ramp, so the light breaks up stroke by stroke.
- **Lawn.** The ground and a field of short grass blades share one colour field read from world position: large light and dark green patches, short slanted brush streaks, darker clumps and rare yellow flecks. Each blade takes the colour of the ground under its root, so close up the lawn is blades and far away it is the painted ground alone, with no seam. Blades are curved (a quad and a tip), about 20 to 45 cm tall, nine to a clump. Wind comes in gusts: wide bands roll across the garden, bending the blades over and lighting their tips so each wave is visible, and bushes and plants sway with the same gusts. The blades are one instanced grid of clumps that moves with the camera target in whole cells (so they never swim) and fades out at its edge. Stones, logs and stepping stones write into a small mask texture that shortens the grass under them. Seasons tint the field, and winter buries it under snow.
- **Rocks.** Each rock is a noisy sphere with a few flat planes sliced off, so it has broad faces and soft edges; four shapes (rounded, chunky, slab, pebble) are built once and reused. Their fragment shader paints mottling, faint strata and pale speckles from 3D noise in world space, darkens the base where it meets the ground, and grows moss in patches on faces that point up. How much moss is a per-rock value.
- **Wood and mushrooms.** Bark gets vertical grooves (and dark marks on pale birch), cut ends show growth rings, and logs carry moss on top. Mushroom caps get pale spots on red caps and gills underneath.
- **Distance.** The card's alpha is raised on smaller mip levels so far-away crowns keep their body, and alpha-to-coverage smooths the cut edges where the browser has multisampling.
- **Seasons in the shader.** Each card carries a kind (deciduous, evergreen, flower, grass) next to its tile number. The fragment shader recolours by kind, and adds snow where the world normal points up. The vertex shader drops cards to zero size to thin crowns in winter, hashing flowers on the plant's base so a head and its stalk go together.
- **Weather and thumbnails.** Rain, snow and leaves are particles whose position is a function of time, wrapped into a box around the view. The panel thumbnails are each asset rendered alone into a corner of the same canvas and copied out, always in summer so every asset stays recognisable.
