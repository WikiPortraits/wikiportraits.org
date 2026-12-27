"use strict";

// Checks the keys and values in content/

const { Lexer } = require("marked");
const { BuildError } = require("./util");

function isHref(value) {
  return typeof value === "string" && /^(https?:\/\/|mailto:|\/)/i.test(value);
}
const HREF_RULE =
  "should start with https://, mailto:, or / for a page or file on this site";

// Value checks: each returns what's wrong, or "" for a valid value

function text(value) {
  if (typeof value === "string" && value.trim()) return "";
  return "should be text in quotes, and not empty";
}

function checkMarkdownLinks(tokens) {
  for (const token of tokens) {
    if (token.type === "link") {
      if (isHref(token.href)) continue;
      return `links to "${token.href}"; a link ${HREF_RULE}`;
    }
    if (token.tokens) {
      const wrong = checkMarkdownLinks(token.tokens);
      if (wrong) return wrong;
    }
  }
  return "";
}

function markdown(value) {
  const wrong = text(value);
  if (wrong) return wrong;

  return checkMarkdownLinks(Lexer.lexInline(value));
}

function href(value) {
  if (isHref(value)) return "";
  return HREF_RULE;
}

function siteUrl(value) {
  if (typeof value === "string" && /^https?:\/\/[^\/\s]+$/.test(value)) {
    return "";
  }
  return "should be the site's address with no slash at the end (e.g. https://example.org)";
}

function pagePath(value) {
  if (typeof value === "string" && /^\/([\w-]+\/)*$/.test(value)) return "";
  return 'should be a page\'s address on this site (e.g. "/about/", starting and ending with a slash)';
}

function email(value) {
  if (typeof value === "string" && /^[^@\s]+@[^@\s]+$/.test(value)) return "";
  return "should be an email address";
}

function flag(value) {
  if (typeof value === "boolean") return "";
  return "should be true or false, without quotes";
}

function buttonColor(value) {
  if (value === "blue" || value === "green") return "";
  return 'should be "blue" or "green"';
}

// Limits featured sections to four rows of five
function count(value) {
  if (Number.isInteger(value) && value >= 1 && value <= 20) return "";
  return "should be a whole number from 1 to 20, without quotes";
}

function date(value) {
  const wrong = 'should be a day written like "2026-03-29"';
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return wrong;
  }

  // Date turns "2026-02-30" into March 2,
  // so compare the day it parsed
  const day = new Date(value);
  if (isNaN(day) || !day.toISOString().startsWith(value)) return wrong;
  return "";
}

const languageNames = new Intl.DisplayNames(["en"], {
  type: "language",
  fallback: "none",
});

function language(value) {
  const wrong = 'should be a language code (e.g. "de")';
  try {
    return languageNames.of(value) ? "" : wrong;
  } catch {
    return wrong;
  }
}

function commonsFile(value) {
  const isImageName =
    typeof value === "string" &&
    /^(?!File:)[^\/_]+\.(jpe?g|png)$/i.test(value);
  if (isImageName) return "";
  return 'should be the name of a JPG or PNG on Commons (e.g. "Jane Doe 2026.jpg"), with spaces and without "File:"';
}

function staticFile(value) {
  if (typeof value === "string" && value.startsWith("/")) return "";
  return 'should be the path of a file in src/static/ (e.g. "/logos/example.svg")';
}

// A schema describes a value in a content file, as one of:
// * Value check
// * Object listing the allowed keys
// * [schema], a list of one or more entries matching schema
//
// Within a schema:
// * need() requires a key
// * oneOf() picks an entry's schema by its `type` key
// * ALSO holds a check that involves several keys

const REQUIRED = Symbol("required");
const TYPES = Symbol("types");
const ALSO = Symbol("also");

function need(schema) {
  return { [REQUIRED]: schema };
}

function oneOf(types) {
  return { [TYPES]: types };
}

const LINK = { label: need(text), href: need(href) };
const BUTTON = {
  label: need(text),
  href,
  emailSubject: text,
  email,
  primary: flag,
  color: buttonColor,
  [ALSO]: (button) => {
    const hasHref = Object.hasOwn(button, "href");
    const hasEmail =
      Object.hasOwn(button, "email") || Object.hasOwn(button, "emailSubject");
    if (hasHref !== hasEmail) return "";
    return "needs an href, or an email or emailSubject, and not both";
  },
};
const HEADING = { heading: need(text), lead: markdown };
const PHOTO = {
  fileName: need(commonsFile),
  author: need(text),
  license: need(text),
  description: text,
  subjects: [text],
  href,
  position: text,
};
// Require subjects for gallery captions
const PORTRAIT = { ...PHOTO, subjects: need([text]) };
const HERO = {
  heading: need(text),
  lead: markdown,
  note: markdown,
  buttons: [BUTTON],
  photos: [PHOTO],
};

const STATS = {
  ...HEADING,
  items: need([{ value: need(text), label: need(text) }]),
};

// Keys each section type accepts
const SECTIONS = {
  text: {
    prose: need([{ heading: text, paragraphs: need([markdown]) }]),
    actions: {
      heading: need(text),
      infiniteGivingWidget: { appId: need(text) },
      buttons: need([BUTTON]),
      note: markdown,
    },
    photos: [PHOTO],
    stats: STATS,
    even: flag,
    [ALSO]: (section) => {
      const hasActions = Object.hasOwn(section, "actions");
      const hasPhotos = Object.hasOwn(section, "photos");
      if (hasActions && hasPhotos) {
        return "takes actions or photos beside its prose, and not both";
      }
      return "";
    },
  },
  featured: { ...HEADING, count: need(count), more: LINK },
  stats: STATS,
  logos: {
    ...HEADING,
    note: markdown,
    strips: need([
      {
        heading: text,
        lead: markdown,
        items: need([
          {
            name: need(text),
            href: need(href),
            logo: need(staticFile),
            caption: text,
          },
        ]),
      },
    ]),
  },
  links: {
    ...HEADING,
    paragraphs: [markdown],
    items: need([{ ...LINK, description: text }]),
  },
  galleries: {
    ...HEADING,
    items: need([
      { heading: need(text), more: LINK, photos: need([PORTRAIT]) },
    ]),
  },
  people: {
    ...HEADING,
    photos: need([
      { ...PORTRAIT, wikipedia: need(href), event: need(text) },
    ]),
  },
  snapshots: {
    ...HEADING,
    items: need([
      {
        image: need(staticFile),
        caption: need(text),
        description: text,
        position: text,
      },
    ]),
  },
  articles: {
    ...HEADING,
    items: need([
      {
        title: need(text),
        source: need(text),
        href: need(href),
        date: need(date),
        lang: language,
        kind: text,
      },
    ]),
  },
  team: {},
};

const SITE = {
  name: need(text),
  url: need(siteUrl),
  contactEmail: need(email),
  description: need(text),
  nav: need([{ ...LINK, primary: flag }]),
  footer: need({
    lead: need(markdown),
    groups: need([{ heading: need(text), links: need([LINK]) }]),
  }),
  redirects: [{ from: need(pagePath), to: need(pagePath) }],
};

const PAGE = {
  path: need(pagePath),
  title: text,
  description: text,
  hero: need(HERO),
  sections: need([oneOf(SECTIONS)]),
};

const FEATURED = { photos: need([PORTRAIT]) };

function check(value, schema, where, problems) {
  if (typeof schema === "function") {
    const wrong = schema(value);
    if (wrong) problems.push(`"${where}" ${wrong}`);
    return;
  }

  if (Array.isArray(schema)) {
    checkList(value, schema[0], where, problems);
    return;
  }

  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    problems.push(`"${where}" should be a group of keys in braces`);
    return;
  }

  checkObject(value, schema, where, problems);
}

function checkList(value, entrySchema, where, problems) {
  if (!Array.isArray(value)) {
    problems.push(`"${where}" should be a list in square brackets`);
    return;
  }
  if (!value.length) {
    problems.push(`"${where}" needs at least one entry`);
    return;
  }

  value.forEach((entry, i) => {
    check(entry, entrySchema, `${where}[${i + 1}]`, problems);
  });
}

function checkObject(value, schema, where, problems) {
  const keyPath = (key) => (where ? `${where}.${key}` : key);
  const types = schema[TYPES];
  if (types) {
    if (!Object.hasOwn(types, value.type)) {
      const choices = Object.keys(types).join(", ");
      problems.push(`"${keyPath("type")}" should be one of: ${choices}`);
      return;
    }
    schema = { type: text, ...types[value.type] };
  }

  for (const key of Object.keys(value)) {
    if (Object.hasOwn(schema, key)) continue;
    const allowed = Object.keys(schema).join(", ");
    problems.push(
      `"${keyPath(key)}" isn't a key the site reads. The keys there are: ${allowed}`,
    );
  }

  for (const [key, rule] of Object.entries(schema)) {
    const required = rule[REQUIRED] !== undefined;
    if (!Object.hasOwn(value, key)) {
      if (required) problems.push(`"${keyPath(key)}" is missing`);
      continue;
    }

    const keySchema = required ? rule[REQUIRED] : rule;
    check(value[key], keySchema, keyPath(key), problems);
  }

  if (schema[ALSO]) {
    const wrong = schema[ALSO](value);
    if (wrong) problems.push(`"${where}" ${wrong}`);
  }
}

// Fails if two pages or redirects share an address
function checkPaths(site) {
  const { pages, redirects = [] } = site;
  const paths = [
    ...pages.map((page) => page.path),
    ...redirects.map((redirect) => redirect.from),
  ];

  const seen = new Set();
  const problems = new Set();
  for (const path of paths) {
    if (seen.has(path)) {
      problems.add(`more than one page or redirect has the address "${path}"`);
    }
    seen.add(path);
  }
  report("content/", [...problems]);
}

function repeatedPhotos(photos) {
  const seen = new Set();
  const problems = [];
  for (const { fileName } of photos) {
    if (seen.has(fileName)) problems.push(`"${fileName}" is listed twice`);
    seen.add(fileName);
  }
  return problems;
}

// Throws BuildError listing a file's problems, if any
function report(file, problems) {
  if (!problems.length) return;
  const lines = problems.map((problem) => `  - ${problem}`);
  const hasListIndex = problems.some((problem) => /\[\d+\]/.test(problem));
  if (hasListIndex) {
    lines.push("  A number in [brackets] counts a list's entries from 1.");
  }
  throw new BuildError(`${file}:\n${lines.join("\n")}`);
}

function checkSite(site) {
  const problems = [];
  check(site, SITE, "", problems);
  report("content/site.json", problems);
}

function checkPage(file, page) {
  const problems = [];
  check(page, PAGE, "", problems);
  report(file, problems);
}

function checkFeatured(featured) {
  const problems = [];
  check(featured, FEATURED, "", problems);
  if (!problems.length) problems.push(...repeatedPhotos(featured.photos));
  report("content/featured.json", problems);
}

module.exports = { checkFeatured, checkPage, checkPaths, checkSite };
