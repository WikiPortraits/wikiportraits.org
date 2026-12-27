"use strict";

// Renders document around each page, plus 404 body, redirects, and sitemap

const { anchor, esc, inlineMarkdown, newTabHint } = require("./html");

const NOT_FOUND = `
<div class="wp-page">
<div class="wp-message-page">
<p class="wp-error-code">404</p>
<h1>Page not found</h1>
<p>That page isn't here. Try the <a href="/">home page</a>.</p>
</div>
</div>`;

// Renders header or footer link, with a hidden notice if it opens a new tab
function navLink(item, cls, attrs) {
  return anchor(item.href, esc(item.label) + newTabHint(item.href), {
    cls,
    attrs,
    newTabArrow: false,
  });
}

function footerGroup(group) {
  const links = group.links.map((item) => `<li>${navLink(item)}</li>`).join("");
  return `
      <div>
        <h2 class="wp-footer-heading">${esc(group.heading)}</h2>
        <ul class="wp-footer-links">${links}</ul>
      </div>`;
}

function indexingTags(site, path) {
  if (!path) return '<meta name="robots" content="noindex">';

  const url = esc(site.url + path);
  return `<link rel="canonical" href="${url}">
<meta property="og:url" content="${url}">`;
}

function layout(site, { title, description, path, body }) {
  const fullTitle = title ? `${title} – ${site.name}` : site.name;
  const nav = site.nav
    .map((item) => {
      const cls = item.primary ? "wp-button wp-button-sm wp-button-brand" : "";
      const current = item.href === path ? ' aria-current="page"' : "";
      return navLink(item, cls, current);
    })
    .join("");
  const footerGroups = site.footer.groups.map(footerGroup).join("");
  const brand =
    '<a class="wp-brand" href="/">' +
    '<span class="wp-brand-logo"><img src="/halide/img/wikiportraits-logo.svg" alt="" width="40" height="40"></span>' +
    `<span class="wp-brand-name">${esc(site.name)}</span>` +
    "</a>";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
${indexingTags(site, path)}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(site.url)}/wikiportraits-logo.png">
<meta name="twitter:card" content="summary">
<link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="/halide/css/tokens.css">
<link rel="stylesheet" href="/halide/css/base.css">
<link rel="stylesheet" href="/halide/css/components.css">
<link rel="stylesheet" href="/halide/css/header-footer.css">
<link rel="stylesheet" href="/css/site.css">
<script src="/halide/js/ui.js" defer></script>
</head>
<body>
<a class="wp-skip-link" href="#main">Skip to content</a>
<header class="wp-header">
  <div class="wp-header-inner">
    ${brand}
    <button class="wp-menu-button" type="button" aria-expanded="false" aria-controls="site-nav">
      <span></span><span></span><span></span>
      <span class="wp-visually-hidden">Menu</span>
    </button>
    <nav id="site-nav" class="wp-menu" aria-label="Main"><div class="wp-menu-group">${nav}</div></nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="wp-footer">
  <div class="wp-footer-inner">
    <div class="wp-footer-columns">
      <div>
        ${brand}
        <p>${inlineMarkdown(site.footer.lead)}</p>
      </div>${footerGroups}
    </div>
  </div>
</footer>
</body>
</html>
`;
}

function redirect(site, to) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Redirecting</title>
<meta http-equiv="refresh" content="0; url=${esc(to)}"><link rel="canonical" href="${esc(site.url + to)}">
</head><body><p>Moved to <a href="${esc(to)}">${esc(to)}</a>.</p></body></html>
`;
}

function sitemap(site) {
  const urls = site.pages
    .map((page) => `  <url><loc>${esc(site.url + page.path)}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

module.exports = { NOT_FOUND, layout, redirect, sitemap };
