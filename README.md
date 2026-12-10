# Foliage painter

A small three.js tool for painting gardens onto a grid ground: low-poly planting beds, curved beds that follow a chain of rings, leafy trees and stone groupings. Everything casts soft sun shadows and sways in the wind.

It is a single `index.html` with no build step. three.js loads from the jsDelivr CDN.

## Run it

Open `index.html` through any static server, for example:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000.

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
- **Scene:** sun angle, sun height, wind strength.

## Controls

- Left drag: paint with the current tool
- Right drag: orbit. Shift + right drag: pan. Scroll: zoom
- Hold Space and left drag: orbit
- Ctrl/Cmd + Z: undo
- On a touchscreen: one finger paints, two fingers orbit and zoom

The garden and settings are saved in the browser's localStorage.

## How it is built

- Each kind of part (blob, small chunk, cone, trunk, stone) is one `InstancedMesh`, so thousands of plants draw in a handful of draw calls.
- Each plant, tree or stone is stored as a small record with a random seed, and its parts are rebuilt from that seed. This keeps the saved garden small.
- A patched vertex shader adds wind sway and the grow-in animation, and the shadow depth material gets the same patch.
- A spatial hash stops plants from overlapping when you paint.
- The ground grid is drawn in the ground shader and fades with distance.
