# wikiportraits.org

The main website for [WikiPortraits](https://wikiportraits.org), a photography initiative working to capture high-quality, freely licensed photos of people and events for use by Wikipedia, Wikimedia Commons, and the world.

This is a static site, styled with [Halide](https://halide.wikiportraits.org/), the WikiPortraits UI library. The contents of the site (pages, prose, links, etc.) are defined in JSON files that go into the HTML as part of the build steps.

## Building

Built for Node 24 or later.

For offline testing:

```bash
npm ci
npm run build:offline # build into dist/ with sample team data
npm run serve # preview dist/ at http://localhost:8000
```

For using real data / deployment:

```bash
npm ci
npm run build # build into dist/
npm run serve
```

The site's content (sections, prose, links, etc.) is primarily defined in JSON files in `/content`.

The teams page pulls photographer profiles from the [WikiPortraits Hub](https://hub.wikiportraits.org/). To ensure the site is up-to-date, it should be periodically rebuilt and deployed.

## Project layout

| Path                    | Contents                                  |
| ----------------------- | ----------------------------------------- |
| `content/site.json`     | Site header, footer, redirects            |
| `content/pages/`        | Individual page contents                  |
| `content/featured.json` | Featured photos                           |
| `src/static/`           | Images and other files copied to the site |
| `src/css/site.css`      | Site-specific styling                     |
| `scripts/`              | Build scripts                             |
| `fixtures/`             | Sample team data for offline builds       |

## Editing content

Each page is defined by a JSON file in `content/pages/`. Each JSON definition has a `path`, a `hero`, and a list of `sections`. Each section has a `type` that dictates how it's rendered: `text`, `featured`, `stats`, `logos`, `links`, `galleries`, `people`, `snapshots`, `articles`, or `team`. `scripts/content.js` lists the keys each one accepts.

To add a page, create its file in `content/pages/`, and then add it to `nav` in `content/site.json` (if it should be linked there).

The build checks the content before it writes anything. If something is missing or misspelled, it fails and reports the error.

### Featured photos

The "featured photos" galleries on the Home and About pages pull from `content/featured.json`, shown in the order defined in the JSON. Their thumbnails are located in `src/static/featured/`.

To add a photo, get a [WikiPortraits Photo Service](https://photos.wikiportraits.org) API key and set it as `PHOTOS_API_KEY` (in your environment or in `.env`).

Then run the following with a Wikimedia Commons filepage URL or file name:

```bash
npm run featured -- "https://commons.wikimedia.org/wiki/File:Example.jpg"
```

This script looks up the photo in the Photo Service, adds its metadata to `featured.json`, and downloads its thumbnails.

To remove or edit a photo manually, edit `featured.json` and run `npm run featured` with no arguments. It downloads any missing thumbnails and deletes any unused ones.

## Styling

Most of the site is styled using [Halide](https://halide.wikiportraits.org), with classes beginning with `wp-`.

`src/css/site.css` holds styling specific to this site.

## Deployment

The site is hosted on Cloudflare Pages, which builds and deploys it on every push to `main`. The Pages project uses these settings:

- Production branch: `main`
- Build command: `npm run build`
- Build output directory: `dist`

To keep the teams page up to date, `.github/workflows/rebuild.yml` triggers a new build once a day. It needs a Cloudflare deploy hook URL, saved as the `CLOUDFLARE_DEPLOY_HOOK` secret in the GitHub repository.

`.github/workflows/check.yml` runs an offline build, for pull requests.

## License

The code is under the [MIT license](LICENSE). That license doesn't cover the images, which have their own terms.
