# Garden of Many Selves · v2 redesign

Static site. Unzip it and double-click index.html, or serve the folder:

    python -m http.server 8000      # then http://localhost:8000/

Both work, including the 3D map and the star sky. When opened from disk the map loads its ground
painting from ui/world-tex.js (the same image as a data URL), because browsers block image files from
WebGL on file://. Add ?flat to map.html to force the painted 2D map.

## What's new
- **Threshold (index.html)**: rebuilt to match the reference look. Emblem + Cinzel wordmark, Enter and
  Menu top right, title in the arch, glowing orb, ornate path buttons, fireflies. "Enter" zooms through
  the arch into the map.
- **Living Map (map.html)**: full-screen 3D world (Three.js, vendor/three.module.min.js r170). Animated
  water, cloud shadows, mist over unvisited places, lantern beacons, fireflies, a descent from the clouds
  on arrival, drag/scroll/pinch to explore. Hover a light for a preview card with a thumbnail; travelling
  flies the camera down into the place, then the aerial, path and room paintings play full screen.
  Rooms have glowing hotspots and an "In this space" list; activities open in a full-screen sheet.
  Same URLs as before: map.html#arrive-<place>, map.html#room-<place>. Add ?flat to force the 2D map.
- **Services (services.html)**: full-screen hero, a "help me choose" picker, large tilt cards with
  artwork, and a detail sheet per offering (what to expect, booking link to Dani Downloads, disclaimers).
- **Every other page**: full-bleed art behind the page that drifts slowly and dims as you scroll, glass
  panels, wider columns, thumbnails on Atlas cards, scroll reveals, Cinzel / Cormorant / Inter type.
- **Star Observatory**: a turnable 3D night sky (stars, Milky Way, ecliptic with zodiac glyphs,
  shooting stars) behind the page.
- **Lumina**: the guide lives bottom right on every page, greets once per page, and opens a card with
  advice and links for wherever you are (including each map place).
- **Soundscape**: generated live with Web Audio (wind, birds, crickets, stream, waves, cave drips, pad
  chords, chimes), different for each place, plus soft UI sounds. Off by default; the choice is
  remembered. No audio files.
- **Menu**: full-screen menu with thumbnails of every place and page.
- **Page transitions**: cross-page view transitions (Chrome/Edge/Safari 18+), fade fallback elsewhere.
- Fixed the original "v is not defined" error on explore.html.

## New files
ui/garden-ui.css, ui/garden-ui.js (shared layer), ui/pages.css (per-page upgrades), ui/map.css,
ui/journey.js, ui/world3d.js (map), ui/sky3d.js (observatory), ui/emblem.svg, ui/lumina*.webp,
ui/thumbs/*, vendor/three.module.min.js, vendor/fonts/* (OFL licences included).

ui/world3d.bundle.js and ui/sky3d.bundle.js are the pages' copies of world3d.js and sky3d.js with
Three.js bundled in, so they run without a server. After editing world3d.js or sky3d.js, rebuild them:

    npx esbuild@0.24.0 ui/src/world-entry.js --bundle --format=iife --minify --outfile=ui/world3d.bundle.js
    npx esbuild@0.24.0 ui/sky3d.js --bundle --format=iife --minify --outfile=ui/sky3d.bundle.js

ui/world-tex.js is art/world.webp as base64; regenerate it if that painting changes.

All saved data (journal, flowers, quests, intentions, visited places) uses the same localStorage keys as
before, so nothing a visitor saved is lost.
