"use strict";

// Helpers shared by the build scripts

const fs = require("fs/promises");

class BuildError extends Error {}

async function readJson(file) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (err) {
    throw new BuildError(`${file}: ${err.message}`);
  }
}

async function fetchJson(url, { userAgent, headers }) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": userAgent,
      Accept: "application/json",
      ...headers,
    },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new BuildError(`${url} returned ${res.status}`);
  return res.json();
}

module.exports = { BuildError, fetchJson, readJson };
