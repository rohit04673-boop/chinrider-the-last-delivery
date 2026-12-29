# Drop-In Commercial GLB Vehicle Models (`public/models/`)

CHINRIDER uses a **progressive `GLTFLoader` pipeline** (`src/vehicles/modelLoader.js`) driven by `manifest.json`.

## How to Substitute Real GLB/glTF Vehicles
1. Obtain a **verified commercially licensed** `.glb` file (CC0 or CC-BY with attribution logged in `ASSET_LICENSES.md`).
2. Save it inside this folder (for example, `public/models/sedan.glb`).
3. Open `public/models/manifest.json` and update that vehicle slot:
   - `"enabled": true`
   - `"targetLength": 4.65` (in meters)
   - `"rotationOffsetY": 0` (adjust to `1.5708`, `-1.5708`, or `3.1416` if the model's front doesn't face `-Z`)
   - Fill in `"source"`, `"author"`, and `"license"` for compliance.
4. Rebuild (`npm run build`) and deploy to Netlify.

## Automatic Normalization
Every enabled GLB is automatically:
- Scaled to `targetLength` meters
- Centered on `X`/`Z` and grounded so its lowest vertex touches `y = 0`
- Configured for real-time shadows (`castShadow`, `receiveShadow`) and environment reflections
- Scanned for child meshes containing `wheel`, `tire`, or `tyre` in their name so wheels rotate with actual vehicle speed

Slots with `"enabled": false` seamlessly use the sculpted original procedural `VehicleModelFactory` geometry with **zero 404 console errors**.
