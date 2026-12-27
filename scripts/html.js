"use strict";

// HTML helpers shared by the templates

const { Marked } = require("marked");

function esc(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isExternal(href) {
  return /^https?:/i.test(href);
}

// Takes `html` and `attrs` already escaped
function anchor(
  href,
  html,
  { cls = "", attrs = "", newTabArrow = true, rel } = {},
) {
  const external = isExternal(href);
  const classes = [];
  if (cls) classes.push(cls);
  if (external && newTabArrow) classes.push("wp-new-tab");
  const classAttr = classes.length ? ` class="${classes.join(" ")}"` : "";
  const relValue = rel ? `${rel} noopener` : "noopener";
  const newTabAttrs = external ? ` target="_blank" rel="${relValue}"` : "";
  return `<a href="${esc(href)}"${classAttr}${newTabAttrs}${attrs}>${html}</a>`;
}

function link(item, cls, attrs) {
  return anchor(item.href, esc(item.label), { cls, attrs });
}

// Returns screen-reader notice for a new-tab link that shows no arrow
function newTabHint(href) {
  if (!isExternal(href)) return "";
  return '<span class="wp-visually-hidden"> (opens in a new tab)</span>';
}

const markdown = new Marked({
  renderer: {
    link({ href, tokens }) {
      return anchor(href, this.parser.parseInline(tokens));
    },
  },
});

function inlineMarkdown(text) {
  return markdown.parseInline(text);
}

module.exports = {
  anchor,
  esc,
  inlineMarkdown,
  isExternal,
  link,
  newTabHint,
};
