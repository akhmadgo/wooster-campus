# Wooster campus walk

A first-person 3D walk around the College of Wooster in the browser. Three.js, no build step.

**[Play it in your browser](https://akhmadgo.github.io/wooster-campus/)**

[![Kauke Hall from the brick walk](docs/kauke.jpg)](https://akhmadgo.github.io/wooster-campus/)

Walk through Kauke arch, into 14 residence halls and up the stairs, and find a room by number. Change the season and the time of day, or take the guided tour.

| | |
|---|---|
| ![Fall, late afternoon](docs/fall.jpg) | ![Kauke Hall in snow](docs/winter.jpg) |
| ![Kauke Hall at night](docs/night.jpg) | ![Kenarden Lodge](docs/kenarden.jpg) |
| ![Holden Hall](docs/holden.jpg) | ![A double room in Babcock Hall](docs/room.jpg) |

![Campus map with building and room picker](docs/map.jpg)

## Controls

Arrow keys or WASD walk, Shift runs, drag or click to look, M opens the map. On a phone, walk with the left thumb and look with the right.

## Files

- `campus.json`: terrain, buildings, trees and paths, in local metres (x east, z south)
- `js/plans.js`: room lists, doors and styles for each building. Fix a wrong room here.
- `js/layout.js`: turns plans into rooms, stairs, windows and doors
- `js/interior.js`: walls, doors, stairs from the plan; `js/rooms.js` and `js/halls.js` furnish rooms and large spaces
- `js/interior-kit.js`: building blocks and the look of each hall; `js/furniture.js`, `js/interior-textures.js`: models and materials
- `js/exterior.js`, `js/world.js`: geometry outside
- `js/main.js`: loading, player, collision, map, tour
- `tools/build-campus.py`: how `campus.json` was compiled. For reference only: its survey inputs are not in this repo.
- `tools/reachability.js`: test snippet that walks every room from the front doors. Run it inside an async function with `c = window.campus` and `KEYS` set to a list of building keys.

## Accuracy

Ground, heights and trees come from a laser survey, outlines and paths from map data. Rooms in 12 residence halls follow the college's published plans: order, number, side of the hallway and relative width. How each plan lies on the map was checked against the paths outside, the compass on the drawings and the laser survey. The interiors of Douglass and Bornhuetter and of all non-dorm buildings are guesses.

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
