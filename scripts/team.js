"use strict";

// Gets team members from the Hub API, or from fixtures/ for offline builds

const path = require("path");
const { BuildError, fetchJson, readJson } = require("./util");

const SAMPLE_JSON = path.resolve(__dirname, "../fixtures/photographers.json");
const PHOTOGRAPHERS_URL = "https://hub.wikiportraits.org/api/v1/photographers";
const USER_AGENT =
  "wikiportraits.org build/1.0 (https://wikiportraits.org/; hello@wikiportraits.org)";

// Returns member's http(s) links
function memberLinks(links) {
  const found = [];
  for (const link of links) {
    if (!/^https?:\/\//i.test(link.url)) continue;

    const address = link.url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
    found.push({ href: link.url, label: link.label || address });
  }
  return found;
}

// Returns team members who have a name and a bio
function photographersFrom(data) {
  const photographers = [];
  for (const member of data.photographers) {
    if (!member.name || !member.bio) continue;

    photographers.push({
      name: member.name,
      bio: member.bio,
      organizer: member.is_admin === true,
      avatarUrl: member.avatar_url,
      organizations: member.organizations,
      links: memberLinks(member.links),
    });
  }
  return photographers;
}

async function gatherPhotographers({ offline }) {
  if (offline) {
    const sample = await readJson(SAMPLE_JSON);
    return photographersFrom(sample);
  }

  const response = await fetchJson(PHOTOGRAPHERS_URL, {
    userAgent: USER_AGENT,
  });
  const photographers = photographersFrom(response);
  if (!photographers.length) {
    throw new BuildError("Hub returned no photographers");
  }
  return photographers;
}

module.exports = { gatherPhotographers };
