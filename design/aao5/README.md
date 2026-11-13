# AAO5: visual reference for Urban Assault (owner, 13 Nov 2026)

Three pictures from the owner showing "how we more or less imagine Urban Assault in the new version".
**They are inspiration only.** Unreal Engine builds the map its own way; nobody copies these pictures.

| File | What it shows | Take from it |
|---|---|---|
| `reference/urban-assault-01-rooftops-golden-hour.png` | Rooftop view over the town: low sun from the left, long tree shadows on plaster, wires and poles, laundry lines, satellite dishes, crates under an awning, corrugated fences, a modern city and mountains on the horizon | The main mood: time of day, sky, depth, how much clutter a roof and a yard carry, the far skyline |
| `reference/urban-assault-03-yard-yellow-house.png` | Ground level: a two-storey ochre house with shutters, dirt road with stones and dry grass, timber lean-to, corrugated sheets, a wrecked van, pole with wires, hard leaf shadows | Materials up close: weathered plaster, wood, rusted metal, dirt; ground detail; shadow quality |
| `reference/urban-assault-02-alley-van-loading-screen.png` | Urban Assault itself, dressed up: an alley of the map with the blue van wreck, sand and ochre walls, shutters, poles and wires, crates, hard sun and shade; three U.S. soldiers in desert uniform, one firing a SAW from prone | **A target for the map like 01 and 03** (owner, 13 Nov: "to jest mapa urban assault mega dopasiona, jaka moze tez wygladac w nowej wersji"): how a real street of the map can look in AAO5, with soldiers for scale. The loading screen frame around it (map name left, progress bar right) is only an extra |

## What "inspiration only" means here

- **Layout comes from the original map, never from the pictures.** Walls, roofs, alleys, doors, cover and sight
  lines are Urban Assault 2.8.5 one to one (`docs/AAO5-PLAN.md`, milestones M0 and M4: new art is dressing over the
  original collision). Where a picture shows a building or a street the map does not have, the map wins.
- **Take:** warm low sun (late afternoon), clear blue sky with broken cloud, long soft-edged shadows of trees and
  wires, sun-bleached plaster in grey, sand and ochre with stains and chipped edges, dark old wood, rusted
  corrugated metal, dusty ground with stones and dry grass, lived-in clutter (wires, dishes, air conditioners,
  laundry, crates, barrels, awnings, nets), a distant modern skyline beyond the playable area.
- **Do not take:** exact buildings, exact prop positions, the camera angles as level design, the text and logos.
- **Original versus pictures:** 2.8.5 Urban Assault has grey linear fog from 0 to 6000 units in every zone and flat
  baked light (`docs/aao5-kb/01-engine-maps-assets.md`). The pictures show clear air and a strong sun. The owner's
  direction is the pictures; keep an eye on what clearer air does to long sight lines and tell him if a sniper lane
  changes character.
- **Clutter must not change gameplay:** added props sit where the original has props or outside reach; nothing new
  to hide behind, climb on or shoot through unless the original had it.
- **Logos:** pictures 01 and 02 carry "America's Army", the U.S. Army star and "v2.8.5". Whether AAO5 may show those
  marks is the owner's open decision 1 in the plan; until then they are not reproduced in the game.
- The pictures are illustrations, not engine screenshots: detail density and lighting are a direction to move in,
  judged by eye by the owner at the end of M4, on the same five camera views as the original.

Menus and HUD have their own reference: `docs/aao5-kb/03-ui-menus-design.md` and `design/f1-menu/`.
