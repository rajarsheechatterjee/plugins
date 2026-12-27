// Builds the GitHub Pages site into dist/:
//   plugins.min.json, plugins.json   the repository index LNReader reads
//   plugins/public-domain-demo.js    the compiled plugin
//   books/...                        catalogue, covers and chapter pages
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = path.join(import.meta.dirname, '..');
const content = path.join(root, 'content');
const dist = path.join(root, 'dist');
const PLUGIN_FILE = 'plugins/public-domain-demo.js';

/** SITE_URL if set, otherwise the GitHub Pages address of this repository. */
function getSite() {
  if (process.env.SITE_URL) {
    return {
      siteUrl: process.env.SITE_URL.replace(/\/*$/, '/'),
      repository: process.env.GITHUB_REPOSITORY ?? getRepository(),
    };
  }
  const repository = process.env.GITHUB_REPOSITORY ?? getRepository();
  const [owner, name] = repository.split('/');
  const host = `${owner.toLowerCase()}.github.io`;
  const folder = name.toLowerCase() === host ? '' : `${name}/`;
  return { siteUrl: `https://${host}/${folder}`, repository };
}

function getRepository() {
  const remote = execSync('git remote get-url origin', { cwd: root })
    .toString()
    .trim();
  const match = remote.match(/([^:/]+)\/([^/]+?)(?:\.git)?$/);
  if (!match) throw new Error(`Cannot read a repository from ${remote}`);
  return `${match[1]}/${match[2]}`;
}

const { siteUrl, repository } = getSite();

const write = (file, text) => {
  const target = path.join(dist, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, text);
};
const copy = (from, to) => {
  const target = path.join(dist, to);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(content, from), target);
};
const escapeHtml = text =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const page = (title, body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
:root { color-scheme: light dark; }
body { max-width: 40rem; margin: 0 auto; padding: 1.5rem 1rem 4rem; font: 1.1rem/1.6 Georgia, serif; }
img { max-width: 12rem; height: auto; }
code { overflow-wrap: anywhere; }
</style>
</head>
<body>
${body}
</body>
</html>
`;

fs.rmSync(dist, { recursive: true, force: true });

// Books
const books = fs
  .readdirSync(content, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry =>
    JSON.parse(
      fs.readFileSync(path.join(content, entry.name, 'book.json'), 'utf8'),
    ),
  );

const catalogue = books.map(book => {
  const folder = `books/${book.slug}/`;
  copy(`${book.slug}/cover.png`, `${folder}cover.png`);

  for (const chapter of book.chapters) {
    const text = fs.readFileSync(
      path.join(content, book.slug, 'chapters', chapter.file),
      'utf8',
    );
    write(
      folder + chapter.file,
      page(
        `${chapter.name} – ${book.name}`,
        `<p><a href="./">${escapeHtml(book.name)}</a></p>
<article id="chapter">
<h2>${escapeHtml(chapter.name)}</h2>
${text}</article>`,
      ),
    );
  }

  write(
    `${folder}index.html`,
    page(
      book.name,
      `<p><a href="../../">All books</a></p>
<h1>${escapeHtml(book.name)}</h1>
<p>${escapeHtml(book.author)}, ${book.year}</p>
<img src="cover.png" alt="Cover" width="600" height="900">
<p>${escapeHtml(book.summary)}</p>
<ul>
${book.chapters.map(c => `<li><a href="${c.file}">${escapeHtml(c.name)}</a></li>`).join('\n')}
</ul>`,
    ),
  );

  return {
    name: book.name,
    author: book.author,
    genres: book.genres,
    summary: book.summary,
    path: folder,
    cover: `${folder}cover.png`,
    chapters: book.chapters.map(chapter => ({
      name: chapter.name,
      path: folder + chapter.file,
      chapterNumber: chapter.number,
    })),
  };
});
write('books/index.json', JSON.stringify(catalogue));

// Plugin: ES5 and CommonJS, as lnreader-plugins compiles its own plugins.
const source = fs
  .readFileSync(path.join(root, 'src/plugin.ts'), 'utf8')
  .replace('__SITE_URL__', siteUrl);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES5,
    module: ts.ModuleKind.CommonJS,
    esModuleInterop: true,
  },
});
write(PLUGIN_FILE, outputText);
copy('icon.png', 'icon.png');

// Index: read from the compiled plugin so the two cannot disagree.
const plugin = Function(
  'require',
  'module',
  `const exports = module.exports = {};\n${outputText};\nreturn exports.default`,
)(() => ({}), {});
const index = [
  {
    id: plugin.id,
    name: plugin.name,
    site: plugin.site,
    lang: 'English',
    version: plugin.version,
    url: siteUrl + PLUGIN_FILE,
    iconUrl: siteUrl + plugin.icon,
  },
];
write('plugins.min.json', JSON.stringify(index));
write('plugins.json', JSON.stringify(index, null, 2) + '\n');

write(
  'index.html',
  page(
    plugin.name,
    `<h1>${plugin.name}</h1>
<p>A plugin repository for LNReader with three public-domain books.</p>
<p>Repository URL:<br><code>${siteUrl}plugins.min.json</code></p>
<ul>
${catalogue.map(b => `<li><a href="${b.path}">${escapeHtml(b.name)}</a>, ${escapeHtml(b.author)}</li>`).join('\n')}
</ul>
<p><a href="https://github.com/${repository}#readme">Instructions and sources</a> ·
<a href="https://github.com/${repository}/issues/new">Report content</a></p>`,
  ),
);

// The books must not carry the source's name, notices or licence text.
for (const file of fs.readdirSync(dist, { recursive: true })) {
  if (!/\.(html|json|js)$/.test(file)) continue;
  if (/gutenberg/i.test(fs.readFileSync(path.join(dist, file), 'utf8'))) {
    throw new Error(`${file} still mentions the source text's publisher`);
  }
}

console.log(`Built ${catalogue.length} books for ${siteUrl}`);
console.log(`Repository URL: ${siteUrl}plugins.min.json`);
