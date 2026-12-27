// Builds dist/, which the workflow publishes to the dist branch:
//   plugins.min.json, plugins.json   the repository index LNReader reads
//   plugins/public-domain-demo.js    the compiled plugin
//   books/...                        catalogue, covers and chapters
//
// Book pages are Markdown so that GitHub shows them as readable pages.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = path.join(import.meta.dirname, '..');
const content = path.join(root, 'content');
const dist = path.join(root, 'dist');
// The branch the workflow publishes dist/ to.
const BRANCH = 'dist';
const PLUGIN_FILE = 'plugins/public-domain-demo.js';

function getRepository() {
  const remote = execSync('git remote get-url origin', { cwd: root })
    .toString()
    .trim();
  const match = remote.match(/([^:/]+)\/([^/]+?)(?:\.git)?$/);
  if (!match) throw new Error(`Cannot read a repository from ${remote}`);
  return `${match[1]}/${match[2]}`;
}

const repository = process.env.GITHUB_REPOSITORY ?? getRepository();
const site = `https://github.com/${repository}`;
const filesUrl = `https://raw.githubusercontent.com/${repository}/${BRANCH}/`;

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
const mdFile = chapter => chapter.file.replace('.html', '.md');
const escapeHtml = text =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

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
      folder + mdFile(chapter),
      `[${book.name}](README.md)

<article id="chapter">
<h2>${escapeHtml(chapter.name)}</h2>
${text}</article>
`,
    );
  }

  write(
    `${folder}README.md`,
    `# ${book.name}

${book.author}, ${book.year}

<img src="cover.png" alt="Cover" width="200">

${book.summary}

${book.chapters.map(c => `- [${c.name}](${mdFile(c)})`).join('\n')}
`,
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
      path: folder + mdFile(chapter),
      chapterNumber: chapter.number,
    })),
  };
});
write('books/index.json', JSON.stringify(catalogue));

// Plugin: ES5 and CommonJS, as lnreader-plugins compiles its own plugins.
const source = fs
  .readFileSync(path.join(root, 'src/plugin.ts'), 'utf8')
  .replace('__SITE__', site)
  .replace('__FILES_URL__', filesUrl)
  .replace('__BRANCH__', BRANCH);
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
    url: filesUrl + PLUGIN_FILE,
    iconUrl: filesUrl + plugin.icon,
  },
];
write('plugins.min.json', JSON.stringify(index));
write('plugins.json', JSON.stringify(index, null, 2) + '\n');

write(
  'README.md',
  `# ${plugin.name}

These files are generated from the main branch. See the
[instructions and sources](${site}#readme), or
[report content](${site}/issues/new).

Repository URL for LNReader:

\`\`\`
${filesUrl}plugins.min.json
\`\`\`

${catalogue.map(b => `- [${b.name}](${b.path}README.md), ${b.author}`).join('\n')}
`,
);

// The books must not carry the source's name, notices or licence text.
for (const file of fs.readdirSync(dist, { recursive: true })) {
  if (!/\.(md|json|js)$/.test(file)) continue;
  if (/gutenberg/i.test(fs.readFileSync(path.join(dist, file), 'utf8'))) {
    throw new Error(`${file} still mentions the source text's publisher`);
  }
}

console.log(`Built ${catalogue.length} books`);
console.log(`Repository URL: ${filesUrl}plugins.min.json`);
