# Avian Visitors · China

Assemble a Raspberry Pi window station and watch a week of bird visits unfold in the style of Japanese woodblock prints. Each of the 32 species from eastern and southern China has two illustrations, one perched and one in flight.

[Download the website ZIP](https://github.com/Anjouhhh/avian-visitors-site/releases/latest/download/avian-visitors-site.zip) · [Explore the seven parts](docs/station.png) · [See a bird postcard](docs/postcard.png)

![The assembled window station above a collage of birds from a simulated week](docs/visitors.png)

Select a part to inspect it. Press **Escape** to return, then **Listen** to assemble the station. Choose **ALL** to see the week's visitors. Select any bird to compare its two poses, or **Take apart** to start again.

The visits are simulated in your browser. Sound starts off. The page never requests microphone access.

## Run locally

Extract the ZIP or clone this repository. With Python 3 installed, open PowerShell in the folder containing `index.html` and start the preview.

```powershell
if (Test-Path -LiteralPath .\assets\birds\manifest.json) {
    python -m http.server 8000 --bind 127.0.0.1 --directory "$PWD"
} else {
    Write-Error "Open PowerShell in the extracted site folder and try again."
}
```

Visit [the station](http://127.0.0.1:8000/) in a recent browser. Press **Ctrl+C** to stop the server. Opening the HTML directly from the file system can block the JavaScript modules and bird manifest.

## Share on a blog

Use the [bird collage](docs/visitors.png) or [station diagram](docs/station.png) as a cover. Link it to this repository for the source, or to a hosted copy for the interactive experience.

To host the site, extract the release ZIP into a folder such as `/avian-visitors/` on a static web server. Keep `index.html`, `style.css`, `js/` and `assets/` together. The paths are relative and there is no build step. The first visit loads all 64 illustrations (about 44 MB), so a linked cover image keeps the blog post lighter.

To add a link back to your blog, set `PERSONAL_SITE_URL` in [js/main.js](js/main.js). Blank links stay hidden.

## Check and package the source

The optional browser checks use Python 3.9+, Playwright for Python and an installed copy of Google Chrome. Run them from the repository root.

```sh
python -B qa/exercise.py
python -B qa/cold.py
git archive --format=zip --output=avian-visitors-site.zip HEAD index.html style.css js assets
```

## Credits

Based on [Avian Visitors](https://theodore.net/projects/AvianVisitors/) by [Teddy Warner](https://github.com/Twarner491/AvianVisitors), a project built on [BirdNET-Pi](https://github.com/mcguirepr89/BirdNET-Pi).

Bird illustrations © [Anjouhhh (AvianVisitors-China)](https://github.com/Anjouhhh/AvianVisitors-China), [CC BY-NC-SA 4.0](assets/birds/LICENSE). Keep the credits with the illustrations and use the site only for non-commercial purposes.
