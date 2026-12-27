import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, test } from 'node:test';
import { load } from 'cheerio';
import { fileFor, index, plugin, required, requests, filesUrl } from './app.mjs';

const expected = {
  'Alice’s Adventures in Wonderland': {
    chapters: 12,
    first: ['Chapter 1: Down the Rabbit-Hole', 'Alice was beginning to get very tired'],
    last: ['Chapter 12: Alice’s Evidence', 'happy summer'],
  },
  'The Time Machine': {
    chapters: 17,
    first: ['Chapter 1: Introduction', 'The Time Traveller (for so it will be'],
    last: ['Epilogue', 'still lived on in the heart of man.'],
  },
  'The Wonderful Wizard of Oz': {
    chapters: 25,
    first: ['Introduction', 'Folklore, legends, myths and fairy tales'],
    last: ['Chapter 24: Home Again', 'I’m so glad to be at home again!'],
  },
};

const isPng = url =>
  fs.readFileSync(fileFor(url)).subarray(1, 4).toString() === 'PNG';

test('index entry has the format LNReader reads', () => {
  assert.equal(index.length, 1);
  const [entry] = index;
  assert.deepEqual(Object.keys(entry), [
    'id', 'name', 'site', 'lang', 'version', 'url', 'iconUrl',
  ]);
  assert.match(`${filesUrl}plugins.min.json`, /^https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/dist\/plugins\.min\.json$/);
  assert.equal(entry.lang, 'English');
  assert.match(entry.version, /^\d+\.\d+\.\d+$/);
  for (const key of ['id', 'name', 'site', 'version']) {
    assert.equal(entry[key], plugin[key]);
  }
  assert.ok(fileFor(entry.url));
  assert.ok(isPng(entry.iconUrl));
  assert.match(entry.site, /^https:\/\/github\.com\/[^/]+\/[^/]+$/);
});

test('plugin only imports modules the app provides', () => {
  assert.deepEqual(required.sort(), [
    '@libs/fetch', '@libs/novelStatus', 'cheerio',
  ]);
});

test('popularNovels lists the books, then ends', async () => {
  const novels = await plugin.popularNovels(1, { showLatestNovels: false });
  assert.deepEqual(novels.map(n => n.name), Object.keys(expected));
  for (const novel of novels) {
    assert.ok(isPng(novel.cover));
    assert.equal(
      plugin.resolveUrl(novel.path, true),
      `${plugin.site}/tree/dist/${novel.path}`,
    );
    assert.ok(fileFor(`${filesUrl}${novel.path}README.md`), 'has a web page');
  }
  assert.deepEqual(await plugin.popularNovels(1, { showLatestNovels: true }), novels);
  assert.deepEqual(await plugin.popularNovels(2, {}), []);
});

test('searchNovels matches title and author', async () => {
  const search = async (term, page = 1) =>
    (await plugin.searchNovels(term, page)).map(n => n.name);
  const [alice, time, oz] = Object.keys(expected);
  assert.deepEqual(await search('alice'), [alice]);
  assert.deepEqual(await search("Alice's Adventures"), [alice]);
  assert.deepEqual(await search('Alice’s'), [alice]);
  assert.deepEqual(await search('  TIME machine '), [time]);
  assert.deepEqual(await search('H.G. Wells'), [time]);
  assert.deepEqual(await search('H. G. Wells'), [time]);
  assert.deepEqual(await search('baum'), [oz]);
  assert.deepEqual(await search('the'), [time, oz]);
  assert.deepEqual(await search('dracula'), []);
  assert.deepEqual(await search('   '), []);
  assert.deepEqual(await search('alice', 2), []);
});

test('parseNovel and parseChapter return every book in full', async () => {
  for (const item of await plugin.popularNovels(1, {})) {
    const novel = await plugin.parseNovel(item.path);
    const want = expected[item.name];
    assert.equal(novel.name, item.name);
    assert.equal(novel.path, item.path);
    assert.equal(novel.cover, item.cover);
    assert.equal(novel.status, 'Completed');
    assert.ok(novel.author && novel.summary && novel.genres);

    const { chapters } = novel;
    assert.equal(chapters.length, want.chapters);
    assert.equal(new Set(chapters.map(c => c.path)).size, want.chapters);
    chapters.forEach((chapter, i) =>
      assert.equal(chapter.chapterNumber, chapters[0].chapterNumber + i),
    );

    const texts = [];
    for (const chapter of chapters) {
      assert.equal(
        plugin.resolveUrl(chapter.path),
        `${plugin.site}/blob/dist/${chapter.path}`,
      );
      const html = await plugin.parseChapter(chapter.path);
      const text = load(html).text().trim();
      assert.ok(text.startsWith(chapter.name), chapter.path);
      assert.ok(text.length > 350, `${chapter.path} is too short`);
      assert.doesNotMatch(text, /gutenberg|\bebook|\[Illustration|_/i);
      assert.doesNotMatch(html, /<(script|style|a|img)\b/);
      texts.push(text);
    }
    assert.equal(chapters[0].name, want.first[0]);
    assert.ok(texts[0].includes(want.first[1]));
    assert.equal(chapters.at(-1).name, want.last[0]);
    assert.ok(texts.at(-1).includes(want.last[1]));
  }
});

test('missing books and chapters are reported as errors', async () => {
  await assert.rejects(plugin.parseNovel('books/none/'), /Book not found/);
  await assert.rejects(plugin.parseChapter('books/none/01.md'), /HTTP 404/);
  await assert.rejects(plugin.parseChapter('README.md'), /No chapter text/);
});

after(() => {
  assert.ok(requests.length > 54);
  assert.ok(requests.every(url => url.startsWith(filesUrl)));
});
