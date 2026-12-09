# Tyter UI and multiplayer previews

Vite copies public/ds into the Pages artifact. The catalogue and the V2 editor are built separately from the application at the site root.

| Path | Capability |
| --- | --- |
| /ds/viewer/ | Redirects to the read-only preview. |
| /ds/multiplayer/view/ | Read-only screenplay and storyboard. Load a local TYT file or view the bundled example. Imported files are kept in the tab. |
| /ds/multiplayer/free/ | Scenario editing and canvas. Projects use the multiplayer-free IndexedDB key. |
| /ds/multiplayer/pro/ | Scenario, canvas and storyboard editing. Projects use the multiplayer-pro IndexedDB key. |

The editor routes are static prototypes. PRO names the preview feature set and does not grant access to the production PRO editor. Network collaboration is outside this release.

On the workstation with the design sources, run npm run build in Tyter UI and npm run build:multiplayer in Tyter Editor Example. Copy the catalogue CSS and distributable kit archives to public/ds, and the contents of dist-multiplayer to public/ds/multiplayer. Use the dedicated route index files. They share assets at /ds/multiplayer/assets.

For a browser check, serve a Pages build locally, set TYTER_DS_URL to its /ds/ URL and TYTER_EDITOR_URL to its origin, then run node checks/ds-multiplayer-qa.mjs.

Beta uses the luminance and contrast renderer from [ASCII Skeleton Site Loader v2](https://github.com/SergeyBukharev/ascii-skeleton-loader/blob/72125233a324ed45da2b2dc997910be45329dd76/ascii-skeleton-site-loader.js). The pinned source is adapted in the editor project at `src/vendor/ascii-skeleton-site-loader.js` and bundled into the build. `CanvasLoad` owns the temporary canvas inside each media card. The waiting skeleton reserves the same media frame before decoding.
