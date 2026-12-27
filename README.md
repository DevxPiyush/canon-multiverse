# Canon Web — Infinite Multiverse

Complete static website source, matching the deployed version of December 27, 2026.

## Run locally

1. Extract the ZIP.
2. Open a terminal in the extracted `canon-web-source` folder.
3. Run `python -m http.server 8000` (or `python3 -m http.server 8000`).
4. Open http://localhost:8000 in a modern browser.

Alternatively, open the folder in VS Code and use a local static-server extension. No npm install, build process, API keys, or external runtime dependencies are required.

## Controls

- The glowing tree opens into the web. Escape skips the tree. Drag horizontally or use arrow keys to explore.
- Scroll or swipe vertically to start the invasion. The scene shuts down to a final warning. Reload to replay.
- Drop one or more photos onto a portal to preview them in sequence. Reload to restore the original images.
- Click an artwork portal to enter a reality.
- Press Escape or click while inside a reality to return.
- Double-click to toggle fullscreen.

The world repeats continuously in both directions. WebGL 2 is used when available; otherwise a Canvas 2D fallback is provided.

## Source files

- `index.html` — fullscreen page and embedded CSS.
- `app.js` — WebGL/Canvas rendering, geometry, neon material effects, animations, spiders, portal navigation and seamless scrolling.
- `image*.png` — portraits used to assemble the seven-panel collages via `universePhotos` in `app.js`.
- `reference.webp` and `canon-reference-detail.webp` — user-supplied reference artwork used for projections.

The included reference artwork is from the supplied images. Check applicable rights before redistributing the art publicly.
# canon-multiverse
