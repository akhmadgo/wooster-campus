# Wooster campus walk

A first-person 3D walk around the College of Wooster in the browser. Three.js, no build step.

## Run

    python3 -m http.server 8000

Then open http://localhost:8000. Three.js loads from a CDN, so you need to be online.

Arrow keys or WASD walk, Shift runs, drag or click to look, M opens the map.

## Files

- `campus.json`: terrain, buildings, trees and paths, in local metres (x east, z south)
- `js/plans.js`: room lists, doors and styles for each building. Fix a wrong room here.
- `js/layout.js`: turns plans into rooms, stairs, windows and doors
- `js/exterior.js`, `js/interior.js`, `js/world.js`: geometry
- `js/main.js`: loading, player, collision, map, tour
- `tools/build-campus.py`: how `campus.json` was compiled. For reference only: its survey inputs are not in this repo.
- `tools/reachability.js`: test snippet that walks every room from the front doors. Run it inside an async function with `c = window.campus` and `KEYS` set to a list of building keys.

## Accuracy

Ground, heights and trees come from a laser survey, outlines and paths from map data. Rooms in 12 residence halls follow the college's published plans. The interiors of Douglass, Bornhuetter and all non-dorm buildings are guesses, as are furniture and colours. The orientation of Armington and Stevenson is assumed.

## Data credits

- © OpenStreetMap contributors, ODbL
- Overture Maps Foundation, buildings
- USGS 3D Elevation Program lidar and NAIP imagery

Unofficial. Not made or endorsed by the college.
