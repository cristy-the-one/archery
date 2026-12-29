# Petalshot

Double-click **[Petalshot.html](Petalshot.html)** to play in a desktop browser with WebGL 2 enabled. You can copy that single file to another computer. The game works offline, including the artwork, fonts and sounds.

![The enchanted meadow in Petalshot, with Pip the fox and a winged archery target](art/preview.jpg)

## How to play

Aim for the gold star. Hold until the bar fills, then let go. On moving targets, try releasing just before the target reaches your glowing dot.

| Action | Mouse | Keyboard |
| --- | --- | --- |
| Aim | Move | Arrow keys or W A S D |
| Draw | Hold the left button | Hold Space |
| Shoot | Release | Release Space |
| Cancel a draw | Right-click | Escape to pause |
| Help | Question mark | H |
| Pause | Pause button | Escape or P |
| Sound | Speaker | M |

A hit anywhere on the disk earns one star. Light three stars per level to travel through nine ranges. A bullseye earns 100 points. Rings farther out earn 75, 50 or 25. Arrows are unlimited, and misses never take away points. You can start again from the pause menu.

Your browser saves progress, sound and comfort settings locally when it allows storage. Moving the file or changing browsers may start a fresh game. The game has no accounts, tracking or network requests to outside services.

### A gentle start

- The first two ranges have stationary targets. Later stages add longer distances, sideways motion, bobbing and crosswinds.
- After every two consecutive misses the sight helps a little more and the target slows down, up to three steps. This resets when you land a shot.
- Select **Extra aim help** from Help or Pause for a stronger minimum draw, sight correction and slower targets from the beginning.
- **Less motion** reduces target speed and turns off idle sway, drifting particles, background movement, reward bursts and menu animations. The arrow still flies.

## How flight works

[The simulation](src/physics.js) advances the arrow tip in 1/120-second steps using midpoint integration. It uses metres, seconds, 9.81 m/s² gravity, a 20 g arrow, quadratic drag relative to moving air, and a short alignment lag for the shaft. Swept contact tests compare ground contact with the disk at the instant the tip crosses its plane. A miss continues beyond that plane.

The bow has a partial draw for a tap. Holding for 680 ms reaches full draw, increasing launch speed from 17 to 32 m/s. The sight is zeroed for a full draw at each range. The glowing dot traces the same model as the shot. Aim assistance acts before release. In flight, the arrow and moving target run at 63% speed so the player can watch the arc.

This is a first-person game from a fixed shooting position. The model approximates the arrow as a point mass for translation and uses a separate visual shaft orientation. The illustrated landscapes provide the distant scenery. The bow, arrow, winged targets, near trees, bushes and effects are rendered in 3D.

## Development

Use Node.js 22.12 or newer and npm. The repository includes the playable build for convenience.

- Run `npm ci` to install dependencies and `npm run dev` for the local Vite server.
- Run `npm test` for physics and level checks.
- Run `npm run build` to refresh both `dist/index.html` and the identical standalone `Petalshot.html`. Commit the refreshed game with source changes.
- Run `npx playwright install chromium` once or set `CHROMIUM_PATH` to an existing Chromium executable. Run `npm run playtest` for the offline browser playthrough. Set `EXTRA_HELP=1` for the assisted, reduced-motion run.

The [level definitions](src/levels.js) control distance, radius, movement, wind and tips. [The grove](src/trees.js) grows trees and shrubs from deterministic seeds with [Dan Greenheck’s EZ Tree](https://www.eztree.dev/) using its [official library](https://github.com/dgreenheck/ez-tree). Custom blossom and leaf art replaces the default textures. The build skips those unused stock textures and embeds dependency notices.

The [four illustrations and prompts](art/README.md) were created using the built-in image generation tool. The woodland ambience, arrow release and star sounds were made with Sound and edited for the game. Other effects use Web Audio. The typefaces are Fredoka and Nunito.
