# Avian Visitors · China

Assemble a Raspberry Pi window station and a framed e-ink display in two interactive woodblock prints. Each of the 32 birds from eastern and southern China has a perched and a flying pose.

[I · Window station](docs/station.png) · [II · E-ink frame](docs/frame.png) · [Display cutaway](docs/display.png) · [Bird postcard](docs/postcard.png)

![The assembled window station and the birds it has sent to the e-ink frame](docs/visitors.png)

1. Choose **I Station** or **II E-ink frame**. Select a part or its numbered label to inspect it. Press **Escape** to return. The station has seven parts and the frame has ten.
2. Press **Listen** from either plate. The station assembles first. The acrylic, mat and display settle into the frame. The card slides into the Pi Zero 2 W, its 40 pins seat in the display socket and the flat power lead runs through the lower backing. The two backing pieces close and the frame turns to show the last 24 hours of visits.
3. Select **View birds** to read names and open a postcard. **1H**, **24H** and **ALL** filter the same records over an hour, a day or a week. **Pause** stops new calls. **Clear** empties the history. **Escape** closes one view at a time.
4. **Take apart** reverses both assemblies and returns to the original plate. A new session starts with a fresh week of visits.

The visits and ink refresh are simulated in the browser. Sound starts off. The page never requests microphone access. Assembly takes about 18–19 seconds, or under two seconds with reduced motion enabled.

## Drawing the display

The frame follows the [original parts list](https://github.com/Twarner491/AvianVisitors/blob/e76211ca002666fb0eaafc96121f189af71265e6/frame/README.md) and [two-piece backing](https://github.com/Twarner491/AvianVisitors/blob/e76211ca002666fb0eaafc96121f189af71265e6/frame/hardware/BirdPicBacking.step). The [13.3-inch Inky Impression drawing](https://cdn.shopify.com/s/files/1/0174/1800/files/inky-impression-13-drawing.png?v=1781267582) and [Pi Zero 2 W dimensions](https://pip.raspberrypi.com/documents/RP-008358-DS) set the board proportions. The cutaway shows both faces of the bonded screen assembly. Its flex stays attached.

The artwork is drawn locally in Canvas. Layer depths, circuit traces, adapter geometry, cable bends and refresh timing are illustrative. The page shows AVIF copies of the original bird illustrations. Each copy scores SSIM 0.98 or better against its PNG at every size the page uses (see [assets/birds/README.md](assets/birds/README.md#web-copies)). Use the manufacturer's drawings for fabrication.

## Run locally

Use the working tree or extract the two-plate website ZIP. The original v1.0.0 release contains only the window station. With Python 3 installed, open PowerShell in the folder containing `index.html` and start the preview.

```powershell
if (Test-Path -LiteralPath .\assets\birds\manifest.json) {
    python -m http.server 8000 --bind 127.0.0.1 --directory "$PWD"
} else {
    Write-Error "Open PowerShell in the extracted site folder and try again."
}
```

Visit [the station](http://127.0.0.1:8000/) or [open the frame directly](http://127.0.0.1:8000/#frame) in a recent browser. Press **Ctrl+C** to stop the server. Opening the HTML directly from the file system can block the JavaScript modules and bird manifest.

## Share on a blog

Use the [assembled pair](docs/visitors.png) or [exploded frame](docs/frame.png) as a cover. Link it to this repository for the source, or to a hosted copy for the interactive experience.

Keep `index.html`, `style.css`, `js/` and `assets/` together on a static server. The paths are relative and there is no build step. The first visit loads all 64 illustrations as AVIF (about 3 MB). A browser that cannot decode AVIF loads the source PNGs instead (about 44 MB). Once loaded, the open tab works offline.

To add a link back to your blog, set `PERSONAL_SITE_URL` in [js/main.js](js/main.js). Blank links stay hidden.

## Check and package the source

The optional browser checks use Python 3.9+ and Playwright for Python. Run them from the repository root. Every check launches its browser through [qa/backend.py](qa/backend.py):

- `AVIAN_BACKEND=gpu` (default): Playwright's Chromium in headless mode on the Windows GPU (ANGLE, D3D11). It is for fast functional checks. From WSL, run `python qa/backend.py setup` once.
- `AVIAN_BACKEND=software`: Playwright's headless shell with SwiftShader. Pixel comparisons and performance numbers use this backend, because GPU canvas pixels differ slightly from run to run. On Linux the site's fonts (Baskerville Old Face, Consolas, Georgia) must be under `$XDG_DATA_HOME/fonts`.

A launch fails if the environment differs from the one pinned. `python qa/backend.py check` prints what it found.

```sh
python -B qa/exercise.py
python -B qa/cold.py
python -B qa/screens.py
```

Two more checks compare commits. `perf.py` reports transfer size, offline readiness, idle and listening main-thread time and assembly frame cost as JSON (median of three runs). `pixels.py` freezes time and chance, captures every canvas at fixed moments, and compares two captures pixel for pixel. Its `ssim` mode compares the illustrations of two checkouts at their display widths and DPR 1, 2 and 3.

```sh
python -B qa/perf.py --runs 3 --out perf.json
python -B qa/pixels.py capture shots-a
python -B qa/pixels.py compare shots-a shots-b
python -B qa/pixels.py ssim path/to/old-checkout path/to/new-checkout
```

After changing an illustration, remake the web copies. `tools/birds.py search` needs Pillow 11.3 or later and the software backend. It finds the lowest AVIF quality for each image that keeps SSIM at or above 0.9805, saves the qualities to `tools/birds-quality.json`, and rewrites `assets/birds/web/`. Run without `search`, it re-encodes with the saved qualities.

```sh
AVIAN_BACKEND=software python -B tools/birds.py search
```

To package the current working tree in PowerShell, choose an unused ZIP filename.

```powershell
Compress-Archive -Path index.html,style.css,js,assets -DestinationPath avian-visitors-site-frame.zip
```

## Credits

Based on [Avian Visitors](https://theodore.net/projects/AvianVisitors/) by [Teddy Warner](https://github.com/Twarner491/AvianVisitors), a project built on [BirdNET-Pi](https://github.com/mcguirepr89/BirdNET-Pi).

Bird illustrations © [Anjouhhh (AvianVisitors-China)](https://github.com/Anjouhhh/AvianVisitors-China), [CC BY-NC-SA 4.0](assets/birds/LICENSE). Keep the credits with the illustrations and use the site only for non-commercial purposes.
