#!/usr/bin/env node
"use strict";

// Builds dist/
// * npm run build: team from the Hub
// * npm run build:offline: sample team from fixtures folder

const fs = require("fs/promises");
const path = require("path");
const {
  checkFeatured,
  checkPage,
  checkPaths,
  checkSite,
} = require("./content");
const { imageSizes, logoFiles } = require("./logos");
const { renderSite } = require("./pages");
const { TILE_WIDTHS, commonsPhotos, featuredThumb } = require("./photos");
const { gatherPhotographers } = require("./team");
const { BuildError, readJson } = require("./util");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const STATIC = path.join(ROOT, "src/static");
const HALIDE = path.join(ROOT, "node_modules/@wikiportraits/halide/dist");
const OFFLINE = process.argv.includes("--offline");

// Reads site from content/site.json and content/pages/
async function readSite() {
  const site = await readJson(path.join(ROOT, "content/site.json"));
  checkSite(site);

  const entries = await fs.readdir(path.join(ROOT, "content/pages"));
  const names = entries.filter((name) => name.endsWith(".json")).sort();

  const pages = [];
  for (const name of names) {
    const file = `content/pages/${name}`;
    const page = await readJson(path.join(ROOT, file));
    checkPage(file, page);
    pages.push(page);
  }
  const siteWithPages = { ...site, pages };
  checkPaths(siteWithPages);
  return siteWithPages;
}

// Reads featured photos and checks that their thumbnails exist
async function readFeatured(staticFiles) {
  const featured = await readJson(path.join(ROOT, "content/featured.json"));
  checkFeatured(featured);
  for (const { fileName } of featured.photos) {
    for (const width of TILE_WIDTHS) {
      const thumb = featuredThumb(fileName, width);
      if (!staticFiles.has(thumb.slice(1))) {
        throw new BuildError(
          `content/featured.json lists ${fileName}, but there's no src/static${thumb}. Run npm run featured.`,
        );
      }
    }
  }
  return commonsPhotos(featured.photos, featuredThumb);
}

// Fails if a page links to a path on this site that the build doesn't include
function checkLinks(files, staticFiles) {
  const broken = new Set();
  for (const html of Object.values(files)) {
    for (const [, href] of html.matchAll(/<a [^>]*?href="(\/[^"#?]*)/g)) {
      let file = decodeURI(href.slice(1));
      if (href.endsWith("/")) file += "index.html";

      const exists = Object.hasOwn(files, file) || staticFiles.has(file);
      if (!exists) broken.add(href);
    }
  }
  if (broken.size) {
    throw new BuildError(
      `The site links to ${[...broken].join(", ")}, where there's no page and no file from src/static/`,
    );
  }
}

async function writeSite(files) {
  await fs.mkdir(DIST, { recursive: true });
  for (const entry of await fs.readdir(DIST)) {
    await fs.rm(path.join(DIST, entry), { recursive: true, force: true });
  }

  for (const [relativePath, contents] of Object.entries(files)) {
    const file = path.join(DIST, relativePath);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, contents);
  }
  await fs.cp(STATIC, DIST, { recursive: true });
  await fs.cp(path.join(ROOT, "src/css"), path.join(DIST, "css"), {
    recursive: true,
  });
  await fs.cp(HALIDE, path.join(DIST, "halide"), { recursive: true });
}

async function main() {
  const started = Date.now();
  const site = await readSite();
  const logoSizes = await imageSizes(STATIC, logoFiles(site));
  const staticFiles = new Set(await fs.readdir(STATIC, { recursive: true }));
  const featured = await readFeatured(staticFiles);
  const photographers = await gatherPhotographers({ offline: OFFLINE });
  const files = renderSite(site, { featured, photographers, logoSizes });
  checkLinks(files, staticFiles);

  await writeSite(files);

  const teamSource = OFFLINE ? "fixtures" : "the Hub";
  const elapsed = Date.now() - started;
  console.log(
    `Built in ${elapsed} ms: ${featured.length} featured photos, ` +
      `${photographers.length} photographers from ${teamSource} → dist/`,
  );
}

main().catch((err) => {
  if (err instanceof BuildError) {
    console.error(`Build failed: ${err.message}`);
  } else {
    console.error(err);
  }
  process.exit(1);
});
