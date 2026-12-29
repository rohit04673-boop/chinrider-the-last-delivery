# CHINRIDER – THE LAST DELIVERY

**Brand:** ChinRider – Made for India  
**Tagline:** Har Ghar Tak, Har Pal Tak.

A realistic, cinematic 3D open-world motorcycle food delivery simulator built with **Three.js**, **Vite**, and **Web Audio API**, inspired by the avenues and architecture of **Gurugram** and **Jaipur**.

## Key Features
- **Gurugram & Jaipur-Inspired 3D City**: Divided asphalt avenues, lane markings, zebra crossings, potholes, interlocking concrete footpaths, Indian painted kerbstones, glass office towers with night emissive windows, Jaipur heritage arched facades, residential apartments, restaurant billboards, street vendors, trees, streetlights, and working traffic signals.
- **Dynamic Weather & Lighting**: Shader sky dome with drifting clouds, Day / Evening / Sunset / Night presets, rain particle streaks, and wet-road puddle reflections.
- **200cc Street Motorcycle & ChinRider Rider**: Multi-part trellis frame, USD gold front forks, rotating spoked wheels with brake discs, exhaust, working LED headlight/brake light/turn indicators, body leaning/pitch, engine vibration, and ChinRider uniformed rider with branded thermal delivery backpack.
- **Camera System**: Cinematic intro orbit, Third-Person Chase, First-Person Cockpit, Cinematic Follow, mouse drag/touch swipe orbit, dynamic speed FOV, shake, and collision clamping.
- **Indian Traffic AI & Pedestrians**: Lane-following sedans, green-and-yellow auto-rickshaws, delivery vans, and scooters stopping at red lights and honking near the player, plus animated sidewalk pedestrians.
- **3 Playable Delivery Missions**:
  1. `CR-101` — Royal Biryani Express (Sunset)
  2. `CR-204` — Monsoon Rush Masala (Rainy Evening)
  3. `CR-309` — The Last Delivery (Night → Horizon Viewpoint Finale)
- **In-Game GPS & Mini-map**: Real-time city radar canvas with route polyline, active 3D beacon pillars, and floating directional arrow. *(Uses an in-game coordinate system, not real-world GPS.)*
- **Original Web Audio Synthesizer**: Dynamic RPM engine sound, Indian dual-tone horns, rain ambience, mission SFX, and 3 original musical themes including an emotional piano & strings ending theme.
- **Cinematic Ending & Funding Screen**: Accessible after the final delivery or directly via **VIEW ENDING**, featuring a clickable `mailto:chinrider.ni@gmail.com` contact link.

## Controls
- **Desktop**: `W/S` or `↑/↓` Accelerate/Brake • `A/D` or `←/→` Steer • `Shift` Boost • `C` Change Camera • `H` Horn • `M` Mute • `ESC` Pause • Mouse drag to rotate camera.
- **Mobile**: On-screen touch steering (`◀`/`▶`), `BRK`, `GAS`, `CAM`, and `II` Pause buttons with full landscape support.

## Local Development
```bash
npm install
npm run dev
```

## Production Build & Netlify Deployment
```bash
npm run build
```
- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **Node version:** `20` (configured in `netlify.toml`)
- Import the repository into GitHub and connect it to Netlify as a standalone site, or drag-and-drop the built `dist/` folder into Netlify Drop.

## Asset Licensing
See [ASSET_LICENSES.md](./ASSET_LICENSES.md). All geometry, PBR canvas textures, and Web Audio sound/music are original and safe for commercial deployment.
