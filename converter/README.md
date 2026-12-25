# The converter

Turns the photos and clips people send to BUNKER (menu: **The site**) into the lighter copies sonsofcrisis.com uses.
It's its own small Cloudflare Worker, `soc-converter`, so a problem here can never stop BUNKER from working or updating.

```
phone ──▶ BUNKER ──▶ R2 bucket site-originals: media/<id>/original
             │                     ▲      │
             └─ "convert this" ──▶ worker.ts ──▶ server.mjs + recipes.mjs in a container (ffmpeg, libvips)
                                                   2048.jpg 1280.jpg 640.jpg   or   clip.mp4 poster.jpg
```

A show's main video is made again when it's picked: a sharper `clip.mp4`, `phone.mp4`, the silent `loop.mp4` and
`loop-phone.mp4`, `first.jpg` (its first picture) and `poster.jpg` (one from the middle).

| File | What it does |
|---|---|
| `worker.ts` | Keeps the line of jobs, switches the machine on and off, moves files between storage and the machine. Up to 2 machines at once, one file each; smallest first. A job that stops partway is started again, 3 tries at most |
| `Dockerfile` | What's installed on the machine: Ubuntu, ffmpeg, libvips, Node |
| `server.mjs` | Runs on the machine: takes one file, converts it, hands back the copies |
| `recipes.mjs` | The sizes and quality settings. The same ones as `pnpm add-media` in the site's repo; change them in both |
| `wrangler.jsonc` | Cloudflare settings |

What the recipes take care of: photos and clips come out upright, iPhone HEIC and wide colour become normal JPGs, iPhone
HDR video is brought to normal brightness, location and camera details are removed, small files are never blown up,
and damaged files are refused with a reason.

**Safety.** The machine opens files from phones, so it's locked in: no internet access, no keys, no way to reach
BUNKER's database. Nobody can reach the converter from the internet either; only BUNKER can (`CONVERTER` in BUNKER's
`wrangler.jsonc`).

## Setting it up in Cloudflare

See [the owner's handbook, "Switch on The site"](../docs/OWNERS-HANDBOOK.md#12-switch-on-the-site).

## Trying it on your computer

Needs [Docker](https://www.docker.com/). Without it BUNKER still runs, and uploads wait ("The converter isn't answering").
In one terminal run BUNKER (`npm run dev`), and in a second one, from the main folder:

```
npx wrangler dev -c converter/wrangler.jsonc --port 8790 --persist-to .wrangler/state
```

They find each other by themselves and share the same local storage.

## Checking a change to the recipes

```
docker build -t converter converter
docker run --rm --user root -v "$PWD/samples:/samples" -v "$PWD/converter/test:/test" converter sh /test/make-samples.sh
docker run -d --rm --name converter -p 8080:8080 converter
node converter/test/check.mjs samples
docker stop converter
```
