# Sample scene: asset sources and licences

Everything visual in the rebuilt sample street is real captured art, not drawn in code.
All assets are CC0 (public domain) from Poly Haven. No paid packs, no CDN at runtime.

## Textures (Poly Haven, CC0)

Each texture was downloaded from the Poly Haven file API and re-encoded for size:
diffuse at 1024 px JPEG q76, normal and ARM (AO/roughness/metal) at 512 px JPEG.
One tile = N metres in world space (see photo.js).

| used for | Poly Haven asset | source page |
|---|---|---|
| road asphalt | asphalt_02 | https://polyhaven.com/a/asphalt_02 |
| sidewalk pavers | brick_pavement_03 | https://polyhaven.com/a/brick_pavement_03 |
| sand verge | coast_sand_01 | https://polyhaven.com/a/coast_sand_01 |
| ochre wall plaster (peeling paint) | peeling_painted_wall | https://polyhaven.com/a/peeling_painted_wall |
| white shop wall | plaster_grey_04 | https://polyhaven.com/a/plaster_grey_04 |
| pale wall | white_plaster_02 | https://polyhaven.com/a/white_plaster_02 |
| brick band | brick_wall_005 | https://polyhaven.com/a/brick_wall_005 |
| concrete / kerb / lintels | rough_plaster_brick_04 | https://polyhaven.com/a/rough_plaster_brick_04 |
| shutters / corrugated metal | corrugated_iron_02 | https://polyhaven.com/a/corrugated_iron_02 |
| teal paint on the piers | blue_plaster_weathered | https://polyhaven.com/a/blue_plaster_weathered |
| awning canvas | rough_linen | https://polyhaven.com/a/rough_linen |

## Sky

assets/sky/sky.jpg is made from the Poly Haven HDRI freight_station (CC0),
https://polyhaven.com/a/freight_station, 2k. The HDRI was read directly, exposure-normalised,
ACES tone-mapped and saved as a 2048x1024 equirect JPEG (211 KB). The sun in the 3D scene is
placed at the same azimuth and elevation as the sun in that HDRI (azimuth +0.627 rad from
image centre, elevation 9.4 deg), so the light and the sky agree.

## Models (Poly Haven, CC0)

1k glTF, textures resized to 512 px. Loaded with three's GLTFLoader at run time.

| file | Poly Haven asset | source page |
|---|---|---|
| street_lamp_01 | street_lamp_01 | https://polyhaven.com/a/street_lamp_01 |
| rollershutter_door | rollershutter_door | https://polyhaven.com/a/rollershutter_door |
| wooden_crate_01 | wooden_crate_01 | https://polyhaven.com/a/wooden_crate_01 |
| plastic_crate_01 | plastic_crate_01 | https://polyhaven.com/a/plastic_crate_01 |
| barrel_03 | barrel_03 | https://polyhaven.com/a/barrel_03 |
| utility_box_01 | utility_box_01 | https://polyhaven.com/a/utility_box_01 |
| water_manhole_cover | water_manhole_cover | https://polyhaven.com/a/water_manhole_cover |
| cement_bag | cement_bag | https://polyhaven.com/a/cement_bag |
| old_tyre | old_tyre | https://polyhaven.com/a/old_tyre |
| trashbag | trashbag | https://polyhaven.com/a/trashbag |
| wicker_basket_01 | wicker_basket_01 | https://polyhaven.com/a/wicker_basket_01 |

## Code

three.js r161 (MIT), self-hosted as three.module.min.js plus
jsm/loaders/GLTFLoader.js and jsm/utils/BufferGeometryUtils.js.

## Still drawn in code (known gap)

Building masses, window frames, kerbs, the shop fit-out, the drone, the sign lettering and the
wires are still procedural geometry. Their surfaces are real textures, but the shapes are
built in code. Real photoscanned models would need a paid or much larger asset set.
