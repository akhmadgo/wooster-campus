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
- `js/exterior.js`, `js/interior.js`, `js/world.js`: geometry
- `js/trees.js`: grown tree and shrub models, in three levels of detail
- `js/render.js`, `js/sky.js`: shadows, shared lighting, sky, seasons and times of day
- `js/stream.js`: builds interiors a little per frame as you approach
- `js/main.js`: loading, player, collision, map, tour
- `tools/build-campus.py`: how `campus.json` was compiled. For reference only: its survey inputs are not in this repo.
- `tools/reachability.js`: test snippet that walks every room from the front doors. Run it inside an async function with `c = window.campus` and `KEYS` set to a list of building keys.

## Accuracy

Ground, heights and trees come from a laser survey, outlines and paths from map data. Rooms in 12 residence halls follow the college's published plans. The interiors of Douglass, Bornhuetter and all non-dorm buildings are guesses, as are furniture and colours. The orientation of Armington and Stevenson is assumed. Tree positions, heights and crown sizes are surveyed, but species, branch shapes and fall colours are invented, as are shrubs, planting beds and the trees beyond the edge of the survey.

## Data credits

- © OpenStreetMap contributors, ODbL
- Overture Maps Foundation, buildings
- USGS 3D Elevation Program lidar and NAIP imagery

## License

Code: [MIT](LICENSE). `campus.json` is derived from OpenStreetMap and is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).

Corrections from people who lived there are welcome: open an issue or edit `js/plans.js`.

Unofficial. Not made or endorsed by the college.
