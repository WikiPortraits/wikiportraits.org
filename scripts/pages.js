"use strict";

// content.js lists the keys a template may read
// Escapes every value except trusted Markdown (lead, note, & paragraphs)

const {
  anchor,
  esc,
  inlineMarkdown,
  isExternal,
  link,
  newTabHint,
} = require("./html");
const { NOT_FOUND, layout, redirect, sitemap } = require("./layout");
const { commonsPhotos } = require("./photos");

// Wraps non-empty parts in a div
function box(cls, parts) {
  const present = parts.filter(Boolean);
  if (!present.length) return "";
  return `<div class="${cls}">\n${present.join("\n")}\n</div>`;
}

function buttonHref(button, contactEmail) {
  if (button.href) return button.href;

  const mailto = `mailto:${button.email ?? contactEmail}`;
  if (!button.emailSubject) return mailto;
  return `${mailto}?subject=${encodeURIComponent(button.emailSubject)}`;
}

function buttons(site, items = [], sizeClass) {
  const links = [];
  for (const button of items) {
    const classes = ["wp-button"];
    if (sizeClass) classes.push(sizeClass);
    if (button.primary) classes.push("wp-button-brand");
    if (button.color) classes.push(`button-${button.color}`);

    const href = buttonHref(button, site.contactEmail);
    links.push(anchor(href, esc(button.label), { cls: classes.join(" ") }));
  }
  return links.join("");
}

// Heroes

function heroActions(site, hero, cls = "wp-actions") {
  const note = hero.note
    ? `<span class="wp-text-sm wp-subtle">${inlineMarkdown(hero.note)}</span>`
    : "";
  return box(cls, [buttons(site, hero.buttons, "wp-button-lg"), note]);
}

function pageHeader(site, hero) {
  const lead = hero.lead ? `<p>${inlineMarkdown(hero.lead)}</p>` : "";
  return `
<header class="wp-band">
<div class="wp-page-head">
<div>
<h1 class="wp-title-xl">${esc(hero.heading)}</h1>
${lead}
</div>
${heroActions(site, hero)}
</div>
</header>
`;
}

// Renders hero's text beside its photos, in place of page header
function photoHero(site, hero) {
  const lead = hero.lead
    ? `<p class="wp-text-lg wp-subtle">${inlineMarkdown(hero.lead)}</p>`
    : "";
  const heroText = `<div>
<h1 class="wp-title-xl">${esc(hero.heading)}</h1>
${lead}
${heroActions(site, hero, "wp-actions wp-actions-stacked")}
</div>`;
  const photos = mosaic(commonsPhotos(hero.photos));
  return `
<section class="wp-section wp-section-alt">
${box("wp-container hero", [heroText, photos])}
</section>
`;
}

// Section parts

function prose(blocks) {
  const parts = [];
  for (const { heading, paragraphs } of blocks) {
    if (heading) parts.push(`<h2>${esc(heading)}</h2>`);
    for (const paragraph of paragraphs) {
      parts.push(`<p>${inlineMarkdown(paragraph)}</p>`);
    }
  }
  return box("wp-prose wp-prose-lg", parts);
}

// Renders #ig-widget, where Infinite Giving loads its donation form
function infiniteGivingWidget(widget) {
  // Escape "<" to prevent </script> from breaking the tag
  const json = JSON.stringify({ appId: widget.appId });
  const settings = json.replace(/</g, "\\u003c");
  return `<div id="ig-widget"></div>
<script>window.igSettings = ${settings};</script>
<script src="https://cdn.infinitegiving.com/widget/production.bundle.js" async></script>`;
}

function actionCard(site, card, id, sizeClass) {
  if (!card) return "";
  const actions = `<div class="wp-actions">\n${buttons(site, card.buttons, sizeClass)}\n</div>`;

  const parts = [`<h2 id="${id}-heading">${esc(card.heading)}</h2>`];
  if (card.infiniteGivingWidget) {
    parts.push(infiniteGivingWidget(card.infiniteGivingWidget));
    parts.push(`<noscript>\n${actions}\n</noscript>`);
  } else {
    parts.push(actions);
  }
  if (card.note) {
    parts.push(
      `<p class="wp-card-foot wp-text-sm wp-subtle">${inlineMarkdown(card.note)}</p>`,
    );
  }
  return `<aside class="wp-card" aria-labelledby="${id}-heading">\n${parts.join("\n")}\n</aside>`;
}

function statList(items) {
  const stats = items.map((stat) => {
    return `<div><dt>${esc(stat.label)}</dt><dd>${esc(stat.value)}</dd></div>`;
  });
  return `<dl class="wp-stats stats">\n${stats.join("\n")}\n</dl>`;
}

function statsCard(stats, id) {
  if (!stats) return "";
  const headingId = `${id}-stats-heading`;
  const parts = [`<h2 id="${headingId}">${esc(stats.heading)}</h2>`];
  if (stats.lead) {
    parts.push(`<p class="wp-subtle">${inlineMarkdown(stats.lead)}</p>`);
  }
  parts.push(statList(stats.items));
  return `<section class="wp-card" aria-labelledby="${headingId}">\n${parts.join("\n")}\n</section>`;
}

function wrapSection(id, altBackground, inner) {
  const cls = altBackground ? "wp-section wp-section-alt" : "wp-section";
  return `
<section class="${cls}" aria-labelledby="${id}-heading">
${inner}
</section>
`;
}

function intro(id, { heading, lead }) {
  const title = `<h2 class="wp-title-lg" id="${id}-heading">${esc(heading)}</h2>`;
  if (!lead) return title;
  return `${title}\n<p class="wp-prose wp-text-lg wp-subtle">${inlineMarkdown(lead)}</p>`;
}

// Photos

const listFormat = new Intl.ListFormat("en");

function altText(photo) {
  if (!photo.description) return photo.fileName.replace(/\.[a-z0-9]+$/i, "");

  const description = photo.description.replace(/\s+/g, " ").trim();
  if (description.length > 160) return description.slice(0, 157) + "…";
  return description;
}

function subjectNames(photo) {
  return (photo.subjects ?? []).join(", ");
}

// Renders tile of a .wp-photos grid (`caption` and `label` are HTML)
function photoTile(photo, { sizes, lazy = false, caption = "", label = "" }) {
  const imgAttrs = [
    `src="${esc(photo.img.src)}"`,
    `srcset="${esc(photo.img.srcset)}"`,
    `sizes="${sizes}"`,
    `alt="${esc(altText(photo))}"`,
    'decoding="async"',
  ];
  if (lazy) imgAttrs.push('loading="lazy"');
  if (photo.position) {
    imgAttrs.push(`style="--wp-photo-position: ${esc(photo.position)}"`);
  }
  const img = `<img ${imgAttrs.join(" ")}>`;

  const credit = [subjectNames(photo), photo.author, photo.license]
    .filter(Boolean)
    .join(" · ");
  const attrs = ` data-wp-lightbox="photos" data-wp-large="${esc(photo.img.large)}" data-wp-caption="${esc(credit)}"`;
  const tile = anchor(photo.pageUrl, img + caption, {
    cls: "wp-photo",
    attrs,
    newTabArrow: false,
  });
  return `<li>${tile}${label}</li>`;
}

// Returns credits naming each photographer, per license
function photoCredits(photos) {
  const byLicense = new Map();
  for (const photo of photos) {
    if (!byLicense.has(photo.license)) {
      byLicense.set(photo.license, {
        url: photo.licenseUrl,
        authors: new Set(),
      });
    }
    byLicense.get(photo.license).authors.add(photo.author);
  }

  const credits = [];
  for (const [license, group] of byLicense) {
    const names = listFormat.format([...group.authors].map(esc));
    let terms = esc(license);
    if (group.url) {
      terms = anchor(group.url, terms, { cls: "wp-nowrap", rel: "license" });
    }
    credits.push(`${names} (${terms})`);
  }
  return credits.join("; ");
}

// Renders photos in two columns with one credit line
function mosaic(photos, { landscape = false } = {}) {
  const sizes = "(max-width: 760px) 50vw, (max-width: 1100px) 23vw, 270px";
  const tiles = photos.map((photo) => photoTile(photo, { sizes })).join("\n");

  const credits = photoCredits(photos);
  const classes = landscape
    ? "wp-photos-cols-2 wp-photos-landscape mosaic-centered"
    : "wp-photos-cols-2";
  return `<div class="wp-trim">
<ul class="wp-photos ${classes}">
${tiles}
</ul>
<p class="wp-text-sm wp-subtle">Photos by ${credits}</p>
</div>`;
}

function galleryCaption(photo) {
  const subjects = `<span class="wp-clamp" style="--wp-clamp-lines: 2">${esc(subjectNames(photo))}</span>`;
  const author = `<span class="wp-photo-meta">By ${esc(photo.author)}</span>`;
  return `<span class="wp-photo-caption wp-photo-caption-always">${subjects} ${author}</span>`;
}

function gallery(photos, cls, sizes) {
  const tiles = photos.map((photo) => {
    const caption = galleryCaption(photo);
    return photoTile(photo, { sizes, lazy: true, caption });
  });
  return `<ul class="wp-photos ${cls}">
${tiles.join("\n")}
</ul>`;
}

// Sections

// Renders prose beside a column with an action card or photos, then any stats
function textSection(text, { site, id }) {
  let aside;
  if (text.photos) {
    aside = mosaic(commonsPhotos(text.photos), { landscape: true });
  } else {
    const buttonSizeClass = text.even
      ? "wp-button-lg wp-button-full"
      : "wp-button-full";
    aside = actionCard(site, text.actions, id, buttonSizeClass);
  }
  const side = box("side", [aside, statsCard(text.stats, id)]);

  let classes = "wp-page";
  if (side) classes += text.even ? " split split--even" : " split";
  return box(classes, [prose(text.prose), side]);
}

function featuredSection(section, { id, altBackground, featured }) {
  const more = section.more
    ? `<div class="wp-actions">\n${link(section.more, "wp-button")}\n</div>`
    : "";
  const photos = gallery(
    featured.slice(0, section.count),
    "wp-photos-cols-5 wp-photos-portrait wp-photos-full-rows wp-photos-rows-4",
    "(max-width: 760px) 50vw, (max-width: 960px) 25vw, 230px",
  );
  const content = box("wp-container", [intro(id, section), photos, more]);
  return wrapSection(id, altBackground, content);
}

function statsSection(stats, { id, altBackground }) {
  const content = box("wp-container", [
    intro(id, stats),
    statList(stats.items),
  ]);
  return wrapSection(id, altBackground, content);
}

// Returns height in rem (each logo roughly 2rem at 5:1 aspect ratio)
function logoHeight({ width, height }) {
  const rem = 2 * Math.sqrt((5 * height) / width);
  return Math.min(3, Math.max(1.25, rem)).toFixed(2);
}

function logoItem(outlet, size) {
  const imgAttrs = [
    `src="${esc(outlet.logo)}"`,
    `alt="${esc(outlet.name)}"`,
    `width="${size.width}"`,
    `height="${size.height}"`,
    'decoding="async"',
  ];
  const img = `<img ${imgAttrs.join(" ")}>`;
  const caption = outlet.caption ? `<span>${esc(outlet.caption)}</span>` : "";
  const hint = newTabHint(outlet.href);
  const logoLink = anchor(outlet.href, img + caption + hint, {
    newTabArrow: false,
  });
  return `<li style="--wp-logos-height: ${logoHeight(size)}rem">${logoLink}</li>`;
}

// Renders strip of logos that Halide scrolls in a loop
function logoStrip(outlets, logoSizes, reverse) {
  const items = outlets
    .map((outlet) => logoItem(outlet, logoSizes[outlet.logo]))
    .join("\n");
  const classes = ["wp-marquee", "wp-logos"];
  if (reverse) classes.push("wp-marquee-reverse");
  if (outlets.some((outlet) => outlet.caption)) classes.push("logos-captioned");
  return `<div class="${classes.join(" ")}" data-wp-marquee>
<ul>
${items}
</ul>
</div>`;
}

function logosSection(logos, { id, altBackground, logoSizes }) {
  const parts = [intro(id, logos)];
  logos.strips.forEach((strip, i) => {
    if (strip.heading) {
      parts.push(
        `<div class="wp-section-head"><h3>${esc(strip.heading)}</h3></div>`,
      );
    }
    if (strip.lead) {
      parts.push(
        `<p class="wp-prose wp-text-lg wp-subtle">${inlineMarkdown(strip.lead)}</p>`,
      );
    }
    const reverse = i % 2 === 1;
    parts.push(logoStrip(strip.items, logoSizes, reverse));
  });
  if (logos.note) {
    parts.push(
      `<p class="wp-text-sm wp-subtle">${inlineMarkdown(logos.note)}</p>`,
    );
  }
  return wrapSection(id, altBackground, box("wp-container", parts));
}

function linkCard(item) {
  // Keep new-tab arrow beside the label in card's flex column
  const newTabClass = isExternal(item.href) ? " wp-new-tab" : "";
  const label = `<span class="wp-semibold${newTabClass}">${esc(item.label)}</span>`;
  const description = item.description
    ? `<span class="wp-text-sm wp-subtle">${esc(item.description)}</span>`
    : "";
  const card = anchor(item.href, label + description, {
    cls: "wp-card",
    newTabArrow: false,
  });
  return `<li>${card}</li>`;
}

// Renders grid of link cards, beside the section's paragraphs if any
function linksSection(links, { id, altBackground }) {
  const cards = links.items.map(linkCard).join("\n");

  const heading = intro(id, links);
  let content;
  if (links.paragraphs) {
    const paragraphs = links.paragraphs.map(
      (paragraph) => `<p>${inlineMarkdown(paragraph)}</p>`,
    );
    const text = box("wp-prose", [heading, ...paragraphs]);
    const grid = `<ul class="wp-grid" style="--wp-grid-min: 14rem">\n${cards}\n</ul>`;
    content = box("wp-container split split--even", [text, grid]);
  } else {
    const grid = `<ul class="wp-grid">\n${cards}\n</ul>`;
    content = box("wp-container", [heading, grid]);
  }
  return wrapSection(id, altBackground, content);
}

function galleriesSection(galleries, { id, altBackground }) {
  const rows = galleries.items.map((item) => {
    const grid = gallery(
      commonsPhotos(item.photos),
      "wp-photos-cols-4",
      "(max-width: 760px) 50vw, (max-width: 1200px) 25vw, 280px",
    );
    const more = item.more ? link(item.more, "wp-push-end wp-text-sm") : "";
    return `<div class="wp-section-head">
<h3>${esc(item.heading)}</h3>
${more}
</div>
${grid}`;
  });
  const content = box("wp-container", [intro(id, galleries), ...rows]);
  return wrapSection(id, altBackground, content);
}

// Renders portraits, each above its subject's name linked to Wikipedia
function peopleSection(people, { id, altBackground }) {
  const sizes = "(max-width: 760px) 50vw, (max-width: 1200px) 25vw, 280px";
  const tiles = commonsPhotos(people.photos).map((photo) => {
    const name = anchor(photo.wikipedia, esc(subjectNames(photo)));
    const event = `<span class="wp-photo-meta">${esc(photo.event)}</span>`;
    const author = `<span class="wp-photo-meta">By ${esc(photo.author)}</span>`;
    const label = `<span class="wp-photo-label">${name}${event}${author}</span>`;
    return photoTile(photo, { sizes, lazy: true, label });
  });
  const grid = `<ul class="wp-photos wp-photos-cols-4">\n${tiles.join("\n")}\n</ul>`;
  const content = box("wp-container", [intro(id, people), grid]);
  return wrapSection(id, altBackground, content);
}

function snapshotTile(snapshot) {
  const description = snapshot.description ?? snapshot.caption;
  const imgAttrs = [
    `src="${esc(snapshot.image)}"`,
    `alt="${esc(description)}"`,
    'loading="lazy"',
    'decoding="async"',
  ];
  if (snapshot.position) {
    imgAttrs.push(`style="--wp-photo-position: ${esc(snapshot.position)}"`);
  }
  const img = `<img ${imgAttrs.join(" ")}>`;
  const caption = `<span class="wp-photo-caption wp-photo-caption-always">${esc(snapshot.caption)}</span>`;
  const tile = anchor(snapshot.image, img + caption, {
    cls: "wp-photo",
    attrs: ' data-wp-lightbox="photos"',
  });
  return `<li>${tile}</li>`;
}

// Renders grid of captioned photos from src/static/ that open in the lightbox
function snapshotsSection(snapshots, { id, altBackground }) {
  const tiles = snapshots.items.map(snapshotTile).join("\n");
  const grid = `<ul class="wp-photos wp-photos-cols-4 wp-photos-landscape">\n${tiles}\n</ul>`;
  const content = box("wp-container", [intro(id, snapshots), grid]);
  return wrapSection(id, altBackground, content);
}

function initials(name) {
  const words = name.split(/\s+/).slice(0, 2);
  // Array.from keeps a first letter outside the BMP whole
  return words.map((word) => Array.from(word)[0].toUpperCase()).join("");
}

// Renders avatar, with initials as Halide's fallback
function memberAvatar(member) {
  const letters = esc(initials(member.name));
  if (!member.avatarUrl) {
    return `<span class="wp-avatar wp-avatar-lg" aria-hidden="true">${letters}</span>`;
  }

  const imgAttrs = [
    `src="${esc(member.avatarUrl)}"`,
    'alt=""',
    'width="64"',
    'height="64"',
    'loading="lazy"',
    `data-wp-initials="${letters}"`,
  ];
  const img = `<img ${imgAttrs.join(" ")}>`;
  return `<span class="wp-avatar wp-avatar-lg">${img}</span>`;
}

function memberCard(member, site) {
  const affiliations = member.organizations
    .filter((name) => name !== site.name)
    .map((name) => `<li class="wp-tag">${esc(name)}</li>`)
    .join("");
  const links = member.links.map((item) => `<li>${link(item)}</li>`).join("");

  const role = member.organizer
    ? '<p class="wp-text-sm wp-subtle">Organizer</p>'
    : "";
  const tags = affiliations
    ? `<ul class="wp-tags" aria-label="Affiliations">${affiliations}</ul>`
    : "";
  const foot = links
    ? `<ul class="wp-card-foot wp-text-sm member-links">${links}</ul>`
    : "";
  return `<li class="wp-card">
<div class="wp-media">
${memberAvatar(member)}
<div class="wp-media-body">
<h2>${esc(member.name)}</h2>
${role}
${tags}
</div>
</div>
<p class="wp-user-text wp-clamp member-bio" data-wp-clamp>${esc(member.bio)}</p>
${foot}
</li>`;
}

function teamSection(team, { site, photographers }) {
  const organizers = photographers.filter((member) => member.organizer);
  const others = photographers.filter((member) => !member.organizer);
  const cards = [...organizers, ...others]
    .map((member) => memberCard(member, site))
    .join("\n");
  return box("wp-page", [`<ul class="wp-grid">\n${cards}\n</ul>`]);
}

function humanDate(iso) {
  return new Date(iso).toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

const languageNames = new Intl.DisplayNames(["en"], { type: "language" });

function articleCard(article) {
  const foreign = article.lang && article.lang !== "en";

  const meta = [humanDate(article.date)];
  if (article.kind) meta.push(article.kind);
  if (foreign) meta.push(languageNames.of(article.lang));

  const newTabAttr = isExternal(article.href) ? ' class="wp-new-tab"' : "";
  const langAttr = foreign ? ` lang="${esc(article.lang)}"` : "";
  const inner = `
<p class="wp-text-sm wp-semibold wp-subtle">${esc(article.source)}</p>
<h3${newTabAttr}${langAttr}>${esc(article.title)}</h3>
<p class="wp-card-foot wp-text-sm wp-subtle">${meta.map(esc).join(" · ")}</p>
`;
  const card = anchor(article.href, inner, {
    cls: "wp-card",
    attrs: foreign ? ` hreflang="${esc(article.lang)}"` : "",
    newTabArrow: false,
  });
  return `<li>${card}</li>`;
}

function articlesSection(articles, { id }) {
  const newestFirst = [...articles.items].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  const cards = newestFirst.map(articleCard).join("\n");
  const grid = `<ul class="wp-grid">\n${cards}\n</ul>`;
  return box("wp-page", [intro(id, articles), grid]);
}

// Pages

const SECTION_TEMPLATES = {
  text: textSection,
  featured: featuredSection,
  stats: statsSection,
  logos: logosSection,
  links: linksSection,
  galleries: galleriesSection,
  people: peopleSection,
  snapshots: snapshotsSection,
  articles: articlesSection,
  team: teamSection,
};

// Section types that skip wrapSection and keep the plain background
const PLAIN_TYPES = new Set(["text", "articles", "team"]);

function pageBody(site, page, data) {
  const { hero } = page;
  let html = hero.photos ? photoHero(site, hero) : pageHeader(site, hero);

  // Alternate backgrounds, starting from the hero's
  let plainAbove = false;
  page.sections.forEach((section, i) => {
    const altBackground = plainAbove && !PLAIN_TYPES.has(section.type);
    const render = SECTION_TEMPLATES[section.type];
    html += render(section, {
      ...data,
      site,
      id: `${section.type}-${i + 1}`,
      altBackground,
    });
    plainAbove = !altBackground;
  });
  return html;
}

// Renders site's files, as { "about/index.html": "<!doctype…" }
// `data` holds:
// * `featured`, photos from content/featured.json
// * `photographers`, team members from the Hub
// * `logoSizes`, width and height of each logo, keyed by its path
function renderSite(site, data) {
  const files = {};
  for (const page of site.pages) {
    files[`${page.path.slice(1)}index.html`] = layout(site, {
      title: page.title,
      description: page.description ?? site.description,
      path: page.path,
      body: pageBody(site, page, data),
    });
  }
  for (const { from, to } of site.redirects ?? []) {
    files[`${from.slice(1)}index.html`] = redirect(site, to);
  }

  files["404.html"] = layout(site, {
    title: "Not found",
    description: "Page not found.",
    body: NOT_FOUND,
  });
  files["sitemap.xml"] = sitemap(site);
  return files;
}

module.exports = { renderSite };
