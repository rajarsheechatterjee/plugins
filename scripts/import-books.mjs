// One-time import: turns the source texts into content/<book>/. The results
// are committed, so neither the build nor the plugin needs the source site.
//
//   npm run import:books              downloads the source texts
//   npm run import:books -- <folder>  reads pg11.txt, pg35.txt, pg55.txt there
import fs from 'node:fs';
import path from 'node:path';

const books = [
  {
    slug: 'alices-adventures-in-wonderland',
    ebook: 11,
    name: 'Alice’s Adventures in Wonderland',
    author: 'Lewis Carroll',
    year: 1865,
    genres: 'Fantasy,Children’s Literature,Classic',
    summary:
      'Bored on a riverbank, Alice follows a waistcoat-wearing White Rabbit down a hole and into a land where size, manners and logic refuse to behave.',
    chapters: 12,
  },
  {
    slug: 'the-time-machine',
    ebook: 35,
    name: 'The Time Machine',
    author: 'H. G. Wells',
    year: 1895,
    genres: 'Science Fiction,Adventure,Classic',
    summary:
      'An inventor tells his sceptical dinner guests of a journey to the year 802,701, where humanity has split into the gentle Eloi and the unseen Morlocks.',
    chapters: 17,
  },
  {
    slug: 'the-wonderful-wizard-of-oz',
    ebook: 55,
    name: 'The Wonderful Wizard of Oz',
    author: 'L. Frank Baum',
    year: 1900,
    genres: 'Fantasy,Children’s Literature,Classic',
    summary:
      'A cyclone carries Dorothy and her dog Toto from Kansas to the Land of Oz, where she sets out along the road of yellow brick to ask a great wizard for the way home.',
    chapters: 25,
  },
];

const ROMAN = { I: 1, V: 5, X: 10 };
const fromRoman = text =>
  [...text].reduce(
    (sum, c, i) =>
      sum + (ROMAN[c] < (ROMAN[text[i + 1]] ?? 0) ? -ROMAN[c] : ROMAN[c]),
    0,
  );

const escapeHtml = text =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = text => escapeHtml(text).replace(/_([^_]+)_/g, '<em>$1</em>');

/** Keeps what is between the START and END markers, without edition notes. */
function extractBody(raw) {
  const match = raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .match(/^\*\*\* START OF .*\*\*\*$([\s\S]*?)^\*\*\* END OF .*\*\*\*$/m);
  if (!match) throw new Error('START/END markers not found');
  return match[1]
    .replace(/^\[Illustration.*\]$/gm, '')
    .replace(/^THE MILLENNIUM FULCRUM EDITION.*$/gm, '')
    .replace(/^\[later editions continued as follows\n([^\]]*)\]$/gm, '$1');
}

/** Splits at headings, which are a number line followed by a title line. */
function splitChapters(body) {
  const heading =
    /^(?: ?(?:chapter )?([IVX]+)\.?\n ?(\S.*)|(Introduction)| (Epilogue))\n\n\n/gim;
  // The contents list also holds these words, so only headings followed by
  // text (rather than another list entry or blank lines) count.
  const found = [...body.matchAll(heading)].filter(m =>
    /^\S/.test(body.slice(m.index + m[0].length)),
  );
  return found.map((m, i) => {
    const text = body.slice(m.index + m[0].length, found[i + 1]?.index);
    const number = m[1] ? fromRoman(m[1].toUpperCase()) : m[3] ? 0 : i + 1;
    const name = m[1] ? `Chapter ${number}: ${m[2].trim()}` : m[3] ?? m[4];
    return { number, name, text };
  });
}

// Stanzas whose lines are too long to tell apart from wrapped prose.
const LONG_VERSE = [
  '“Will you walk a little faster?” said a whiting',
  '“You can really have no notion how delightful',
];

/** True when lines end early on purpose instead of being wrapped. */
function isVerse(lines) {
  if (lines.length < 2) return false;
  if (LONG_VERSE.some(start => lines[0].startsWith(start))) return true;
  const early = lines
    .slice(0, -1)
    .filter((line, i) => `${line} ${lines[i + 1].trim().split(' ')[0]}`.length < 66);
  return early.length > (lines.length - 1) / 2;
}

function toHtml(text) {
  const out = [];
  for (const block of text.split(/\n\s*\n/)) {
    const lines = block.split('\n').filter(line => line.trim());
    if (!lines.length) continue;
    if (lines.every(line => /^[\s*]+$/.test(line))) {
      if (out.at(-1) !== '<hr>') out.push('<hr>');
    } else if (isVerse(lines)) {
      const verse = lines
        .map(line => '\u2003'.repeat(/^ {2,}/.test(line) ? 1 : 0) + line.trim())
        .join('\n');
      out.push(`<p>${inline(verse).replace(/\n/g, '<br>\n')}</p>`);
    } else {
      const paragraph = inline(lines.map(line => line.trim()).join('\n'));
      out.push(
        lines.every(line => /^ {4,}/.test(line))
          ? `<blockquote><p>${paragraph}</p></blockquote>`
          : `<p>${paragraph}</p>`,
      );
    }
  }
  return out.join('\n') + '\n';
}

const sourceDir = process.argv[2];
const contentDir = path.join(import.meta.dirname, '..', 'content');

for (const { ebook, chapters: expected, ...book } of books) {
  const source = `https://www.gutenberg.org/cache/epub/${ebook}/pg${ebook}.txt`;
  let raw;
  if (sourceDir) {
    raw = fs.readFileSync(path.join(sourceDir, `pg${ebook}.txt`), 'utf8');
  } else {
    const response = await fetch(source);
    if (!response.ok) throw new Error(`${source}: HTTP ${response.status}`);
    raw = await response.text();
  }

  const chapters = splitChapters(extractBody(raw));
  if (chapters.length !== expected) {
    throw new Error(`${book.name}: ${chapters.length} of ${expected} chapters`);
  }

  const chapterDir = path.join(contentDir, book.slug, 'chapters');
  fs.mkdirSync(chapterDir, { recursive: true });
  const list = chapters.map(({ number, name, text }) => {
    const file = `${String(number).padStart(2, '0')}.html`;
    fs.writeFileSync(path.join(chapterDir, file), toHtml(text));
    return { number, name, file };
  });
  fs.writeFileSync(
    path.join(contentDir, book.slug, 'book.json'),
    JSON.stringify({ ...book, source, chapters: list }, null, 2) + '\n',
  );
  console.log(`${book.name}: ${list.length} chapters`);
}
