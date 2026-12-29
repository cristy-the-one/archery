# Petalshot

Double-click **[Petalshot.html](Petalshot.html)** to play in a desktop browser with WebGL 2 enabled. You can copy that single file to another computer. The game works offline, including the artwork, fonts and sounds.

![A first-person view of Balloon Festival with three winged targets, two surprise balloons and a flaming arrow](art/preview.jpg)

## How to play

Aim for the gold star. Hold until the bar fills, then let go. On moving targets, try releasing just before the target reaches your glowing dot.

| Action | Mouse | Keyboard |
| --- | --- | --- |
| Aim | Move | Arrow keys or W A S D |
| Draw | Hold the left button | Hold Space |
| Shoot | Release | Release Space |
| Toggle Rapid fire | Three arrows | R |
| Toggle Slow time | Hourglass | F |
| Cancel a draw | Right-click | Escape to pause |
| Help | Question mark | H |
| Pause | Pause button | Escape or P |
| Sound | Speaker | M |

A hit anywhere on the disk earns one star. Light three stars per level to travel through nine ranges. A bullseye earns 100 points. Rings farther out earn 75, 50 or 25. Arrows are unlimited, and misses never take away points. You can start again from the pause menu.

Your browser saves progress, sound and comfort settings locally when it allows storage. Moving the file or changing browsers may start a fresh game. The game has no accounts, tracking or network requests to outside services.

### Try the magic

Try **Escape → Practice → Balloon Festival** for endless play. Each of the three targets flies its own path and comes back after a hit. Try popping a blue balloon to hold them still, then sweeping across all three with Rapid fire. Your tally keeps climbing for as long as you like.

Practice also lets you visit any of the nine regular levels. Pick **Back to journey** from the pause menu to return to your original stars and score. Closing the game during practice also keeps your journey safe.

- **Rapid fire** gives every arrow a full draw. Hold the mouse button or Space and steer as you shoot. A volley can earn one star per target, in any order.
- **Slow time** slows arrows, targets, balloons, butterflies and rain to 30% of their usual speed. Aiming and drawing stay responsive. Switch it on mid-flight to watch an arrow curve.
- Turn either power on or off anytime. They work together and start switched off when you reopen the game.

### Balloon surprises

Each pop earns **50 points** and a little magic. You can have all three powers at once. The bars show how long they last in game time. Slow time stretches them out and pausing stops the clock. Balloons are optional. Letting one float away costs nothing, and only the winged targets count toward stars.

| Balloon | Surprise | Duration |
| --- | --- | --- |
| Coral | **Rainbow aim** helps line up each shot before release. | 9 seconds |
| Blue | **Freeze** stops the moving targets while balloons continue rising. | 6 seconds |
| Violet | **Double points** makes a bullseye worth 200 and doubles every other ring too. | 12 seconds |

### Along the journey

The first two ranges have one stationary target at a time. Level 3 introduces two independently moving targets, and Level 6 brings in all three together. Pick whichever one you like first.

| Level | What to look for |
| --- | --- |
| 1 · Blossom Glade | Butterflies dance above the flowers when you score. |
| 2 · Petal Path and 7 · Moonrise Garden | Hit the rings to free a butterfly caught in a cobweb. |
| 3 · Breezy Brook | Watch raindrops fall and splash around the moving targets. |
| 4 · Honey Falls and 6 · Amber Hollow | Flaming arrows leave trails of sparks, even in a sun shower. |
| 5 · Sunbeam Spring and 9 · Aurora Castle | Shatter the ice with fire arrows. |
| 8 · Starlight Crossing | Watch the crosswind carry rain past the ice crystals. |

### A gentle start

- Later stages add longer distances, sideways motion, bobbing and crosswinds.
- After every two consecutive misses the sight helps a little more and the target slows down, up to three steps. This resets when you land a shot.
- Select **Extra aim help** from Help or Pause for a stronger minimum draw, sight correction and slower targets from the beginning.
- **Less motion** slows targets and keeps the balloons, butterflies and flames still. It removes the falling rain, idle sway, trails, moving backgrounds, shattering fragments, flying sparks and menu animations. The arrow still flies.

## How flight works

[The simulation](src/physics.js) advances the arrow tip in 1/120-second steps using midpoint integration. It uses metres, seconds, 9.81 m/s² gravity, a 20 g arrow, quadratic drag relative to moving air, and a short alignment lag for the shaft. Swept contact tests compare ground contact with the disk at the instant the tip crosses its plane. A miss continues beyond that plane.

The bow has a partial draw for a tap. Holding for 680 ms reaches full draw, increasing launch speed from 17 to 32 m/s. The sight is zeroed for a full draw at each range. It gives a small correction when aimed directly at a balloon to help with the longer diagonal flight. The glowing dot traces the same model as the shot. All aim assistance acts before release.

Single shots play at 63% speed in flight so the player can watch the arc. Rapid fire uses a 235 ms reload in game time. [Each arrow](src/volley.js) follows its own trajectory. [The range](src/field.js) checks the moving targets and balloons in order of impact. A disk scores once per appearance. Other arrows continue flying, so a balloon popped just before a hit can freeze a target or double the score.

This is a first-person game from a fixed shooting position. The model approximates the arrow as a point mass for translation and uses a separate visual shaft orientation. The illustrated landscapes provide the distant scenery. The bow, arrow, winged targets, near trees, bushes and effects are rendered in 3D.

## Development

Use Node.js 22.12 or newer and npm. The repository includes the playable build for convenience.

- Run `npm ci` to install dependencies and `npm run dev` for the local Vite server.
- Run `npm test` for physics and level checks.
- Run `npm run build` to refresh both `dist/index.html` and the identical standalone `Petalshot.html`. Commit the refreshed game with source changes.
- Run `npx playwright install chromium` once or set `CHROMIUM_PATH` to an existing Chromium executable. Run `npm run playtest` for the offline browser playthrough. Set `EXTRA_HELP=1` for the assisted, reduced-motion run.
- Run `node tools/powers.mjs` to check the powers, practice rounds and save isolation in the standalone file.
- Run `node tools/festival.mjs` to check independent paths, balloon effects, continuous shooting, respawns and returning to the journey.

The [level definitions](src/levels.js) control distance, radius, movement, wind and tips. [The grove](src/trees.js) grows trees and shrubs from deterministic seeds with [Dan Greenheck’s EZ Tree](https://www.eztree.dev/) using its [official library](https://github.com/dgreenheck/ez-tree). Custom blossom and leaf art replaces the default textures. The build skips those unused stock textures and embeds dependency notices.

The [four illustrations and prompts](art/README.md) were created using the built-in image generation tool. The woodland ambience, arrow release and star sounds were made with Sound and edited for the game. Other effects use Web Audio. The typefaces are Fredoka and Nunito.
