#!/usr/bin/env node
"use strict";

// Syncs thumbnails in src/static/featured/ with content/featured.json
//
// npm run featured: run after editing featured.json
// npm run featured -- <photo> ...: adds photos by Commons address or file name
// Adding photos needs a WikiPortraits Photo Service API key as PHOTOS_API_KEY

const fs = require("fs/promises");
const path = require("path");
const { checkFeatured } = require("./content");
const { TILE_WIDTHS, commonsThumb, featuredThumb } = require("./photos");
const { BuildError, fetchJson, readJson } = require("./util");

const ROOT = path.resolve(__dirname, "..");
const FEATURED_JSON = path.join(ROOT, "content/featured.json");
const STATIC = path.join(ROOT, "src/static");
const PHOTOS_BASE =
  process.env.PHOTOS_BASE || "https://photos.wikiportraits.org";
const USER_AGENT =
  "wikiportraits.org featured/1.0 (https://wikiportraits.org/; hello@wikiportraits.org)";

// Turns a Commons address or file name into a file name with spaces
function fileNameFrom(arg) {
  const address = /\/wiki\/File:([^?#]+)/.exec(arg);
  const name = address ? decodeURIComponent(address[1]) : arg;
  return name.replace(/^File:/, "").replace(/_/g, " ");
}

async function lookUp(fileName, apiKey) {
  const params = new URLSearchParams({ q: fileName, limit: "100" });
  const data = await fetchJson(`${PHOTOS_BASE}/api/v1/photos?${params}`, {
    userAgent: USER_AGENT,
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  return data.photos.find((photo) => photo.fileName === fileName);
}

// Builds photo's featured.json entry from the Photo Service
async function entryFor(fileName, apiKey) {
  const uncropped = fileName.replace(/( \(cropped[^)]*\))+(?=\.\w+$)/i, "");
  let found = await lookUp(fileName, apiKey);
  if (!found && uncropped !== fileName) {
    found = await lookUp(uncropped, apiKey);
    if (found) {
      console.log(
        `${fileName}: took its details from ${uncropped}. Check that the subjects and description fit the crop.`,
      );
    }
  }
  if (!found) {
    throw new BuildError(
      `${fileName} isn't in the Photo Service. Add it to content/featured.json by hand, then run npm run featured for its thumbnails.`,
    );
  }

  const entry = {
    fileName,
    href: found.pageUrl,
    subjects: found.subjects.map((subject) => subject.label),
  };
  if (found.description) entry.description = found.description;
  entry.author = found.author;
  entry.license = found.license;
  return entry;
}

// Formats featured.json, with each photo's subjects on one line
function toJson(featured) {
  const json = JSON.stringify(featured, null, 2);

  const multiLineNames = /\[\n\s+(".*"(?:,\n\s+".*")*)\n\s+\]/g;
  const inline = json.replace(multiLineNames, (list, names) => {
    const oneLine = names.replace(/,\n\s+/g, ", ");
    return `[${oneLine}]`;
  });
  return inline + "\n";
}

async function download(url, file) {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new BuildError(`${url} returned ${res.status}`);
  const image = await res.arrayBuffer();
  await fs.writeFile(file, Buffer.from(image));
}

async function addPhotos(featured, requested) {
  const apiKey = process.env.PHOTOS_API_KEY;
  if (requested.length && !apiKey) {
    throw new BuildError(
      "PHOTOS_API_KEY is not set in env.",
    );
  }

  let added = 0;
  for (const fileName of requested) {
    if (featured.photos.some((photo) => photo.fileName === fileName)) {
      console.log(`${fileName}: already listed`);
      continue;
    }
    const entry = await entryFor(fileName, apiKey);
    featured.photos.push(entry);
    added++;
  }
  return added;
}

async function syncThumbnails(photos) {
  const dir = path.join(STATIC, "featured");
  await fs.mkdir(dir, { recursive: true });
  const existing = new Set(await fs.readdir(dir));
  const needed = new Set();
  let downloaded = 0;
  for (const { fileName } of photos) {
    for (const width of TILE_WIDTHS) {
      const name = path.basename(featuredThumb(fileName, width));
      needed.add(name);
      if (existing.has(name)) continue;

      const url = commonsThumb(fileName, width, "thumb.wikimedia.org");
      await download(url, path.join(dir, name));
      downloaded++;
    }
  }

  const unused = existing.difference(needed);
  for (const name of unused) {
    await fs.rm(path.join(dir, name));
  }

  return { downloaded, deleted: unused.size };
}

async function main() {
  const featured = await readJson(FEATURED_JSON);
  const requested = process.argv.slice(2).map(fileNameFrom);
  const added = await addPhotos(featured, requested);
  checkFeatured(featured);
  if (added) await fs.writeFile(FEATURED_JSON, toJson(featured));

  const { downloaded, deleted } = await syncThumbnails(featured.photos);
  console.log(
    `${featured.photos.length} featured photos: ${added} added, ` +
      `${downloaded} thumbnails downloaded, ${deleted} deleted`,
  );
}

main().catch((err) => {
  if (err instanceof BuildError) {
    console.error(`Failed: ${err.message}`);
  } else {
    console.error(err);
  }
  process.exit(1);
});
