# Apex Rush 3D — Official Game Site

Experimental frontend redesign for the official Android and Windows download site. The Godot game and Cloudflare multiplayer backend remain separate.

## Local development

Serve the repository root with any static HTTP server. For example

```sh
python -m http.server 4173
```

Open http://localhost:4173/. No dependencies are required for the site itself.

## Tests and production build

With Node.js installed

```sh
npm test
npm run build
```

The build copies the static site into `dist/`. Vercel is configured to run the same build and serve that directory. The repository also works directly from its root with a static host.

## Integrations

- Platform download links use the latest GitHub release metadata, with the original GitHub release download URLs as fallbacks.
- Server status and track leaderboards use the existing Cloudflare Worker endpoints. The leaderboard supports refresh and handles unavailable services.
- Release version, file sizes and download counts are displayed from GitHub when available.
- Release binaries and signing secrets must stay out of Git. Upload APK and Windows ZIP files to [GitHub Releases](https://github.com/amaljoshua/apex-rush-releases/releases).

## Credits

Created and developed by [Amal Joshua AP](https://github.com/amaljoshua).

- 3D Vehicles: 6 models by [vinish.dev](https://vinish.dev/free-3d-models/) (CC BY 4.0, recoloured in-game)
- Environment HDRIs: Poly Haven (CC0)
- Typography: Barlow Condensed and Inter (SIL OFL 1.1)
- Engine: Godot 4.8 (MIT)
