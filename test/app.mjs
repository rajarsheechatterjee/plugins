// Stands in for LNReader: loads the built plugin as pluginManager.ts does and
// serves requests for the Pages site from dist/. Other addresses are refused.
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';

export const dist = path.join(import.meta.dirname, '..', 'dist');
export const index = JSON.parse(
  fs.readFileSync(path.join(dist, 'plugins.min.json'), 'utf8'),
);
export const site = index[0].site;
export const requests = [];

/** The built file served at a URL, or undefined where Pages would answer 404. */
export function fileFor(url) {
  if (!url.startsWith(site)) throw new Error(`Request outside ${site}: ${url}`);
  let file = path.join(dist, decodeURIComponent(new URL(url).pathname).slice(new URL(site).pathname.length));
  if (url.endsWith('/')) file = path.join(file, 'index.html');
  return fs.existsSync(file) && fs.statSync(file).isFile() ? file : undefined;
}

async function fetchApi(url) {
  requests.push(url);
  const file = fileFor(url);
  return file
    ? new Response(fs.readFileSync(file))
    : new Response('Not found', { status: 404 });
}

// The modules this plugin uses, out of those the app provides. Like the app,
// anything else resolves to undefined.
const packages = {
  'cheerio': { load },
  '@libs/fetch': { fetchApi },
  '@libs/novelStatus': { NovelStatus: { Completed: 'Completed' } },
};
export const required = [];

const rawCode = fs.readFileSync(fileFor(index[0].url), 'utf8');
export const plugin = Function(
  'require',
  'module',
  `const exports = module.exports = {};
      ${rawCode};
      return exports.default`,
)(name => {
  required.push(name);
  return packages[name];
}, {});
