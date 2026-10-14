#!/usr/bin/env node
/**
 * scope-legacy-css.mjs — mechanically scope a legacy stylesheet under a page class.
 *
 * The legacy app in ../frontend loads page stylesheets globally (body, *, table…).
 * In React every page shares one bundle, so each legacy stylesheet is copied
 * VERBATIM and only its selectors are rewritten to live under the page root:
 *
 *   body / html / :root  ->  .<scope>
 *   *                    ->  .<scope> *
 *   hr                   ->  .<scope> hr
 *   .header              ->  .<scope> .header
 *   body > .toast        ->  .<scope> > .toast
 *
 * Declarations, comments, @media/@keyframes/@font-face blocks and overall
 * formatting are preserved byte-for-byte. Nothing else is transformed.
 *
 * Usage:
 *   node scripts/scope-legacy-css.mjs <input.css> <output.css> <scope-class>
 *
 * Example:
 *   node scripts/scope-legacy-css.mjs ../frontend_V0/user-management/css/styles.css \
 *     src/styles/legacy/user-management.css user-management-page
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const [, , input, output, scopeClass] = process.argv;

if (!input || !output || !scopeClass || !scopeClass.startsWith('.')) {
  console.error('Usage: node scope-legacy-css.mjs <input.css> <output.css> .<scope-class>');
  process.exit(1);
}

const source = readFileSync(input, 'utf8');

/** Split a selector list on top-level commas (ignores commas inside () and []). */
function splitSelectorList(sel) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const ch of sel) {
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts;
}

/** Scope a single selector under the page class. */
function scopeSelector(sel) {
  const s = sel.trim();
  if (!s) return s;

  // :root -> page root (keeps CSS custom properties working inside the page)
  if (s === ':root') return scopeClass;
  // body / html themselves -> page root element
  if (s === 'body' || s === 'html') return scopeClass;
  // universal selector
  if (s === '*') return `${scopeClass} *`;

  // body/html followed by a combinator: swap the element for the page root
  //   body > .toast  ->  .scope > .toast
  //   body .modal    ->  .scope .modal
  if (/^(body|html)(?=[\s>+~])/.test(s)) {
    return s.replace(/^(body|html)/, scopeClass);
  }
  // body.modal-open / body#id style suffixes
  if (/^body[.#\[]/.test(s)) {
    return s.replace(/^body/, scopeClass);
  }

  return `${scopeClass} ${s}`;
}

function scopeSelectorList(sel) {
  return splitSelectorList(sel)
    .map(scopeSelector)
    .join(',\n');
}

/** Find the index of the '}' that closes the '{' at openIdx. */
function findBlockEnd(text, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return text.length - 1;
}

const AT_RULES_PASSTHROUGH = /@(?:charset|import|font-face|keyframes|-webkit-keyframes|property|namespace)\b/;
const AT_RULES_RECURSE = /@(?:media|supports|container)\b/;

/**
 * Process a CSS chunk: copy whitespace/comments/declarations verbatim,
 * rewriting only style-rule selectors (recursing into @media/@supports).
 */
function processChunk(text) {
  let out = '';
  let i = 0;

  while (i < text.length) {
    // preserve whitespace verbatim
    if (/\s/.test(text[i])) {
      out += text[i];
      i++;
      continue;
    }
    // preserve comments verbatim
    if (text.startsWith('/*', i)) {
      const end = text.indexOf('*/', i + 2);
      const stop = end === -1 ? text.length : end + 2;
      out += text.slice(i, stop);
      i = stop;
      continue;
    }
    // stray closing brace (shouldn't happen at valid positions)
    if (text[i] === '}') {
      out += '}';
      i++;
      continue;
    }

    // read the header up to '{' or ';'
    let header = '';
    while (i < text.length && text[i] !== '{' && text[i] !== ';' && text[i] !== '}') {
      header += text[i];
      i++;
    }

    // statement at-rule: @charset / @import … ;
    if (text[i] === ';') {
      out += header + ';';
      i++;
      continue;
    }

    // block at-rule or style rule
    if (text[i] === '{') {
      const openIdx = i;
      const closeIdx = findBlockEnd(text, openIdx);
      const inner = text.slice(openIdx + 1, closeIdx);
      const headerTrimmed = header.trim();

      if (AT_RULES_PASSTHROUGH.test(headerTrimmed)) {
        out += header + '{' + inner + '}';
      } else if (AT_RULES_RECURSE.test(headerTrimmed)) {
        out += header + '{' + processChunk(inner) + '}';
      } else {
        // style rule: scope the selector, keep declarations byte-identical
        const newSelector = scopeSelectorList(header);
        out += newSelector + ' {' + inner + '}';
      }
      i = closeIdx + 1;
      continue;
    }

    // header reaching '}' or EOF without a block: copy as-is
    out += header;
  }

  return out;
}

const result = processChunk(source);

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, result);

const inRules = (source.match(/\{/g) || []).length;
const outRules = (result.match(/\{/g) || []).length;
const scopedSelectors = (result.match(new RegExp(scopeClass.replace('.', '\\.'), 'g')) || []).length;
console.log(
  `scoped ${outRules} rule blocks (${inRules} in) -> ${output} [scope: ${scopeClass}, ${scopedSelectors} scoped selector refs]`,
);
if (inRules !== outRules) {
  console.error('ERROR: rule block count changed — check output!');
  process.exit(1);
}
