# Asset & Audio Licenses — CHINRIDER – THE LAST DELIVERY

All 3D models, textures, and audio assets in this project are **100% original** and generated in-house with **Blender 4.0.2** (`blender_src/build_chinrider_vehicles.py`), Three.js, and Web Audio API. No copyrighted GTA assets, trademarked commercial car models, Bollywood songs, or external CDN binaries are used.

## Engine & Build Tooling
| Component | Source | License | Commercial Use |
| --- | --- | --- | --- |
| Three.js 3D Engine & Post-Processing | `three` (npm) | MIT License | Safe |
| Vite Build Tool | `vite` (npm) | MIT License | Safe |
| Blender 4.0.2 (Modeling/Export Tool) | Ubuntu `blender` package | GPL (output files unencumbered) | Safe |

## Original Blender 4.0.2 Vehicle Models (`blender_src/*.blend` → `public/models/*.glb`)
Every vehicle is an original beveled, smooth-shaded PBR model exported as binary glTF v2 `.glb`:

1. `chinrider_bike.glb` (`chinrider_bike.blend`) — Hero ChinRider 200cc sports-delivery motorcycle with articulated `fork_front` steering, `wheel_front`/`wheel_rear`, cooling-finned engine, exhaust + heat shield, USD gold forks, disc brakes + calipers, handlebars/mirrors/dash, red branded ChinRider delivery box, and helmeted rider.
2. `hatchback.glb` (`hatchback.blend`) — Indian urban hatchback.
3. `sedan.glb` (`sedan.blend`) — Indian sedan with boot lip spoiler.
4. `compact_suv.glb` (`compact_suv.blend`) — Indian compact SUV with roof rails.
5. `suv.glb` (`suv.blend`) — Full-size SUV with roof rails.
6. `auto_rickshaw.glb` (`auto_rickshaw.blend`) — Green & yellow Indian 3-wheeler auto-rickshaw.
7. `scooter.glb` (`scooter.blend`) — Commuter scooter with rider.
8. `delivery_bike.glb` (`delivery_bike.blend`) — Delivery motorcycle with rider & box.
9. `city_bus.glb` (`city_bus.blend`) — Low-floor city transit bus with LED board & roof AC pods.
10. `ambulance.glb` (`ambulance.blend`) — Emergency ambulance with red/blue beacon bar.
11. `delivery_van.glb` (`delivery_van.blend`) — Small commercial delivery van.
12. `commercial_truck.glb` (`commercial_truck.blend`) — Urban light commercial truck.

## World, Textures & Audio
| Component | Source | License | Commercial Use |
| --- | --- | --- | --- |
| City Buildings, Roads, Kerbs, Signals, Landmarks | `src/world/city.js` | Original Project Work | Safe |
| PBR Textures (Asphalt + Cracks, Puddles, Towers, Jaipur Facades, Rubber Tread, Fabric Weave, ChinRider Logo) | `src/world/textures.js` | Original Project Work | Safe |
| Music & Spatial Web Audio (Engine, Horns, Rain, Wind, Surface Rolling, Themes) | `src/audio/audioEngine.js` | Original Project Work | Safe |
