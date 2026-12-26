# Wooster campus walk

A 3D walk around the College of Wooster in the browser. Three.js, no build step.

**[Play it in your browser](https://akhmadgo.github.io/wooster-campus/)**

[![Kauke Hall from the brick walk](docs/kauke.jpg)](https://akhmadgo.github.io/wooster-campus/)

Walk through Kauke arch, into 14 residence halls and up the stairs, and find a room by number. Drive a golf cart, choose how you look, change the season and the time of day, or take the guided tour.

| | |
|---|---|
| ![Driving a golf cart towards Kauke Hall](docs/cart.jpg) | ![Fall, late afternoon](docs/fall.jpg) |
| ![Kauke Hall in snow](docs/winter.jpg) | ![Driving at night](docs/night.jpg) |
| ![Kenarden Lodge](docs/kenarden.jpg) | ![Holden Hall](docs/holden.jpg) |
| ![A single room in Babcock Hall](docs/room.jpg) | ![The lounge in Babcock Hall](docs/lounge.jpg) |

![Campus map with building and room picker](docs/map.jpg)

## Controls

Arrow keys or WASD walk, Shift runs, drag or click to look, M opens the map, V switches between seeing yourself and seeing through your own eyes, H lists the controls. Next to a golf cart press E to get in: up goes, down brakes and backs up, left and right steer, Space brakes, B sounds the horn. N turns the sound off. Crashes dent the cart, break its lamps and slow it down until it stops; R fixes it. On a phone, walk or drive with the left thumb, look with the right, and tap the button to get in or out.

## Files

- `campus.json`: terrain, buildings, trees and paths, in local metres (x east, z south)
- `js/plans.js`: room lists, doors and notes for each building. Fix a wrong room here.
- `js/facades.js`: what each building looks like outside (brick, windows, gables, doors). Fix a wrong facade here.
- `js/layout.js`: turns plans into rooms, stairs, windows and doors
- `js/interior.js`: walls, doors, stairs from the plan; `js/rooms.js` and `js/halls.js` furnish rooms and large spaces
- `js/interior-kit.js`: building blocks and the look of each hall; `js/furniture.js`, `js/interior-textures.js`: models and materials
- `js/exterior.js`, `js/world.js`: geometry outside
- `js/main.js`: loading, light, map, frame loop
- `js/player.js`: movement, input, prompts, choosing your look
- `js/person.js`, `js/avatar.js`: the person's body (made in code from blended shapes in `js/surface.js`) and how it moves
- `js/cart.js`: golf carts, how they drive, sound; `js/crash.js`: dents, broken lamps, flying pieces, smoke
- `js/camera.js`, `js/collide.js`, `js/tour.js`: follow camera, collision, guided tour
- `js/sound.js`: every sound (steps, doors, carts, birds, wind), made in code
- `js/trees.js`: grown tree and shrub models, in three levels of detail
- `js/props.js`: where benches, signs, bikes, cars, sculptures and road markings stand; `js/parts.js`: their models; `js/life.js`: fallen leaves, birds, squirrels
- `js/render.js`, `js/sky.js`: shadows, shared lighting, sky, seasons and times of day
- `js/stream.js`: builds interiors a little per frame as you approach
- `tools/build-campus.py`: how `campus.json` was compiled. For reference only: its survey inputs are not in this repo.
- `tools/reachability.js`: test snippet that walks every room from the front doors. Run it inside an async function with `c = window.campus` and `KEYS` set to a list of building keys.

## Accuracy

Ground, heights and trees come from a laser survey, outlines and paths from map data. Rooms in 12 residence halls follow the college's published plans: order, number, side of the hallway and relative width. How each plan lies on the map was checked against the paths outside, the compass on the drawings and the laser survey. The interiors of Douglass and Bornhuetter and of all non-dorm buildings are guesses. Trees stand where the survey found them, at their surveyed height and width; species, branch shapes and fall colours are invented, as are shrubs, planting beds and the trees beyond the edge of the survey.

The outdoor sculptures, the sundial, the emergency phones and the young black gums on the south walk are placed from the college's own guide, safety map and news, to within a few metres; parking rows and crossings follow a 2023 aerial photo. The sculptures are simplified. Benches, bikes, bins, hydrants, stop signs, name boards, finger posts and cabinets stand where such things usually stand, not where they were recorded, and the look of the boards and phones is a guess.

Finishes and furniture styles in Andrews, Armington, Babcock, Compton, Douglass and Wagner follow published photos. In the other halls, and in the arrangement of every single room, they are guesses.

Known gaps: curved, corner and spiral stairs are drawn as straight ones (Brush, Babcock's north stair, Luce); the attic and ground floor of Gault Manor, the Compton rooms above Kittredge and a few of its corner rooms are missing; Bissman's rooms are shown as singles although an older plan marks many for two.

## Data credits

- © OpenStreetMap contributors, ODbL
- Overture Maps Foundation, buildings
- USGS 3D Elevation Program lidar and NAIP imagery

## License

Code: [MIT](LICENSE). `campus.json` is derived from OpenStreetMap and is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).

Corrections from people who lived there are welcome: open an issue or edit `js/plans.js`.

Unofficial. Not made or endorsed by the college.
