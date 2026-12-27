"use strict";

// Builds page, license, and thumbnail URLs for Commons photos

const crypto = require("crypto");
const path = require("path");

const TILE_WIDTHS = [250, 500, 960, 1280];
const FALLBACK_WIDTH = 500;
const LIGHTBOX_WIDTH = 1280;

// Build Commons thumbnail URL
// Folder name from filename's MD5 hash
function commonsThumb(fileName, width, host = "upload.wikimedia.org") {
  const name = fileName.replace(/ /g, "_");
  const hash = crypto.createHash("md5").update(name).digest("hex");
  const folders = `${hash[0]}/${hash.slice(0, 2)}`;
  const encoded = encodeURIComponent(name);
  return `https://${host}/wikipedia/commons/thumb/${folders}/${encoded}/${width}px-${encoded}`;
}

// Returns site path of a featured photo's thumbnail
function featuredThumb(fileName, width) {
  const { name, ext } = path.parse(fileName);
  const unaccented = name.normalize("NFD").replace(/\p{M}/gu, "");
  const slug = unaccented
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const md5 = crypto.createHash("md5").update(fileName).digest("hex");
  const hash = md5.slice(0, 6);
  const base = slug ? `${slug}-${hash}` : hash;
  return `/featured/${base}-${width}${ext.toLowerCase()}`;
}

// Returns Creative Commons URL for a given CC license
function licenseUrl(license) {
  const cc = /^CC (BY(?:-SA)?) (\d\.\d)$/.exec(license);
  if (!cc) return "";

  const [, terms, version] = cc;
  return `https://creativecommons.org/licenses/${terms.toLowerCase()}/${version}`;
}

// Adds page, license, and image URLs to each photo
function commonsPhotos(photos, thumbUrl = commonsThumb) {
  return photos.map((photo) => {
    const encoded = encodeURIComponent(photo.fileName.replace(/ /g, "_"));
    const srcset = TILE_WIDTHS.map(
      (width) => `${thumbUrl(photo.fileName, width)} ${width}w`,
    );
    return {
      ...photo,
      pageUrl:
        photo.href || `https://commons.wikimedia.org/wiki/File:${encoded}`,
      licenseUrl: licenseUrl(photo.license),
      img: {
        src: thumbUrl(photo.fileName, FALLBACK_WIDTH),
        srcset: srcset.join(", "),
        large: thumbUrl(photo.fileName, LIGHTBOX_WIDTH),
      },
    };
  });
}

module.exports = {
  TILE_WIDTHS,
  commonsPhotos,
  commonsThumb,
  featuredThumb,
};
