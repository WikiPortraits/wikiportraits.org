"use strict";

// Finds and measures the logo files that pages use

const fs = require("fs/promises");
const path = require("path");
const { BuildError } = require("./util");

function logoFiles(site) {
  const files = [];
  for (const page of site.pages) {
    for (const section of page.sections) {
      if (section.type !== "logos") continue;
      for (const strip of section.strips) {
        for (const outlet of strip.items) files.push(outlet.logo);
      }
    }
  }
  return files;
}

function logoSize(logo, bytes) {
  if (bytes.toString("latin1", 1, 4) === "PNG") {
    return {
      width: bytes.readUInt32BE(16),
      height: bytes.readUInt32BE(20),
    };
  }

  const svg = bytes.toString("utf8");
  const viewBox = svg.match(
    /<svg\b[^>]*\bviewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/,
  );
  if (!viewBox) {
    throw new BuildError(`${logo}: logos must be PNG, or SVG with a viewBox`);
  }

  const [, width, height] = viewBox;
  return {
    width: Math.round(width),
    height: Math.round(height),
  };
}

async function imageSizes(dir, files) {
  const sizes = {};
  for (const logo of new Set(files)) {
    const bytes = await fs.readFile(path.join(dir, logo));
    sizes[logo] = logoSize(logo, bytes);
  }
  return sizes;
}

module.exports = { imageSizes, logoFiles };
