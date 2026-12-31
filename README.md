# Derrumbe

Draw a slope, make it rain and see whether it holds.

> [!WARNING]
> This is a toy for playing and learning. **Do not use it for real projects**, for calculations that matter, or to judge whether a real slope is safe. That takes a qualified engineer and tests of the ground.

![Rain raises the water table until the slope slides and takes the house with it](docs/slide.gif)

*Derrumbe* is Spanish for a landslide. The number in the corner is the factor of safety: what holds the ground up divided by what pushes it down. It changes while you draw, and when it drops below 1 the ground comes down.

**[Open it in your browser](https://tsubakikamado.github.io/derrumbe/)**

## Use it

Use it [online](https://tsubakikamado.github.io/derrumbe/), or download [`index.html`](index.html) and open it. That one file is the whole program. It works offline, in English and Spanish.

- **Draw the ground** with the mouse or a finger, or drag its points.
- **Make it rain.** The water table rises and the slope loses strength.
- **Put a building on top**, of up to eight floors, and drag it closer to the edge.
- **Try to save it**: flatten the slope, add weight at its foot, or put in a drain.
- **Up to three layers** of sand, gravel, silt, clay or weathered rock, with your own c, φ and γ.
- **Type a height and an angle** to check a textbook exercise.
- **Copy the link** to share your slope.

## How it works

The analysis is the simplified Bishop method. It tries several thousand circles, takes the weakest and improves it. The water table follows Dupuit's equation over a watertight base, with rain soaking in from above.

It gets close to the published results in the simple cases below, which does not make it a design tool. `node --test` checks these, and six more slopes against [PySlope](https://github.com/JesseBonanno/PySlope):

| Case | Published | Derrumbe |
|---|---|---|
| ACADS 1(a), simple slope | 0.987 | 0.985 |
| ACADS 1(c), three soils | 1.405 | 1.393 |
| Taylor, undrained clay, 60° | 0.873 | 0.864 |
| Taylor, undrained clay, 75° | 0.761 | 0.760 |

What it leaves out:

- Surfaces that are not circles, tension cracks and earthquakes.
- Water flowing upwards or standing above the ground, and suction in soil that is not soaked.
- Very thin skins of soil. They would always slip first and hide the slide that matters.

The fall is a simulation with thousands of grains (the material point method). It is there to be seen: it does not predict how far a real slide would travel. The amount of rain has no units either, because what matters is how it compares with the permeability of the ground.

## Change it

The source is in `src/`. After editing, run `node scripts/build.mjs` to put `index.html` together and `node --test` to run the tests. There are no dependencies.

| File | What it does |
|---|---|
| `core.js` | Factor of safety and water |
| `slide.js` | The falling ground |
| `view.js` | Drawing |
| `app.js` | Mouse, panel and links |

## Licence

MIT
