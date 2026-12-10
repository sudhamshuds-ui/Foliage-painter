# Foliage painter

A small three.js tool for painting gardens onto a grid ground: painterly planting beds, curved beds that follow a chain of rings, leafy trees and stone groupings. Everything casts soft sun shadows and sways in the wind.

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
| `src/engine.js` | The three.js scene, instanced foliage, painting tools and keyboard shortcuts |
| `src/data.js` | Palettes, plant footprints, tree species and stone sizes |
| `src/store.js` | The zustand store: every parameter, its slider range, and saving to localStorage |
| `src/App.jsx` | Tool bar, settings panel, saved versions, dock and toasts |
| `src/ui/controls.jsx` | Fill-bar slider, segmented and Off/On controls, collapsible sections (all Base UI) |

## Panel

- **Copy parameters** copies every setting as JSON.
- **Save version** stores the garden and settings with a thumbnail. Click a thumbnail to load it; loading can be undone.
- Sections change with the tool, and Scene (sun, shadows, grid, wind) is always there.

## Tools

Press 1 to 5 to switch tools.

| Tool | How it works |
| --- | --- |
| Bed | Drag to paint a dense bed. Painting over a bed again fills its gaps. |
| Path | Click to drop rings, drag a ring to move it, `[` `]` to resize the selected one, Enter to plant along the curve. |
| Trees | Click or drag to plant Malus, Quercus, Cedrus, Pinus, or a random mix. |
| Stones | Standing, Trio, Heap or Pebbles in sizes S, M and L. |
| Erase | Drag to remove everything, or only plants, trees or stones. |

## Parameters

- **Bed:** palette (Cottage, Meadow, Shade, Prairie), brush size, density, plant size, height, colour variation, and a mix weight for shrubs, flowers, grasses, spires and groundcover.
- **Trees:** minimum and maximum height, crown size, spacing, scatter radius.
- **Scene:** style (Painterly or Low-poly), sun angle, sun height, shadows, grid, wind on or off and its strength.

## Controls

- Left drag: paint with the current tool
- Right drag: orbit. Shift + right drag: pan. Scroll: zoom
- Hold Space and left drag: orbit
- Ctrl/Cmd + Z: undo
- On a touchscreen: one finger paints, two fingers orbit and zoom

The garden, settings and saved versions are kept in the browser's localStorage.

## How it is built

- Each kind of part (blob, small chunk, cone, trunk, stone) is one `InstancedMesh`, so thousands of plants draw in a handful of draw calls.
- Each plant, tree or stone is stored as a small record with a random seed, and its parts are rebuilt from that seed. This keeps the saved garden small.
- A patched vertex shader adds wind sway and the grow-in animation, and the shadow depth material gets the same patch.
- A spatial hash stops plants from overlapping when you paint.
- The ground grid is drawn in the ground shader and fades with distance.

## How the painterly style is drawn

- **Leaf cards.** Crowns, bushes and ground cover are clouds of small square cards. Each card shows a leaf cluster cut from one texture atlas that is painted on a canvas when the page loads (four leaf clusters, a blossom, a grass tuft, a flower spike and reeds). All cards of one kind are a single `InstancedMesh`.
- **Facing the viewer.** The vertex shader turns every card toward the camera, spins it by a per-card random angle and lets it flutter in the wind. Grass tufts and spikes only turn about the vertical axis. When the shadow map is drawn the same cards face the sun, so shadows are full leaf silhouettes.
- **Soft volume.** A card's lighting normal is not the card's own: it points out from the clump it belongs to, blended with the whole crown, and is stored as the instance rotation. Light falls across a crown as if it were one soft shape.
- **Painted ramp.** After three.js lighting and shadows, the fragment shader measures how lit the pixel is and repaints it from a cool, darker shadow colour to a warm yellow highlight. A per-leaf value baked into the atlas nudges that ramp, so the light breaks up stroke by stroke.
- **Distance.** The card's alpha is raised on smaller mip levels so far-away crowns keep their body, and alpha-to-coverage smooths the cut edges where the browser has multisampling.
