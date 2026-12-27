import { load } from 'cheerio';
import { fetchApi } from '@libs/fetch';
import { NovelStatus } from '@libs/novelStatus';

type Book = {
  name: string;
  author: string;
  genres: string;
  summary: string;
  path: string;
  cover: string;
  chapters: Plugin.ChapterItem[];
};

/** Ignores case, punctuation and accents, so "alices" finds "Alice’s". */
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/['’‘]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

class PublicDomainDemo implements Plugin.PluginBase {
  id = 'publicdomaindemo';
  name = 'Public Domain Demo';
  icon = 'icon.png';
  // scripts/build.mjs fills in both addresses. The app opens `site` in a web
  // page; `filesUrl` is where the same files can be fetched directly.
  site = '__SITE__';
  version = '1.0.0';

  private filesUrl = '__FILES_URL__';

  private async get(path: string) {
    const url = this.filesUrl + path;
    const response = await fetchApi(url);
    if (!response.ok) {
      throw new Error(`Could not load ${url} (HTTP ${response.status})`);
    }
    return response;
  }

  private async getBooks(): Promise<Book[]> {
    const response = await this.get('books/index.json');
    return response.json();
  }

  private toNovelItem(book: Book): Plugin.NovelItem {
    return {
      name: book.name,
      path: book.path,
      cover: this.filesUrl + book.cover,
    };
  }

  async popularNovels(pageNo: number): Promise<Plugin.NovelItem[]> {
    // The catalogue is a single page; an empty page tells the app to stop.
    if (pageNo > 1) return [];
    const books = await this.getBooks();
    return books.map(book => this.toNovelItem(book));
  }

  async searchNovels(
    searchTerm: string,
    pageNo: number,
  ): Promise<Plugin.NovelItem[]> {
    const query = normalize(searchTerm);
    if (pageNo > 1 || !query) return [];
    const books = await this.getBooks();
    return books
      .filter(
        book => normalize(`${book.name} ${book.author}`).indexOf(query) !== -1,
      )
      .map(book => this.toNovelItem(book));
  }

  async parseNovel(novelPath: string): Promise<Plugin.SourceNovel> {
    const books = await this.getBooks();
    const book = books.filter(item => item.path === novelPath)[0];
    if (!book) throw new Error(`Book not found: ${novelPath}`);
    return {
      ...this.toNovelItem(book),
      author: book.author,
      genres: book.genres,
      summary: book.summary,
      status: NovelStatus.Completed,
      chapters: book.chapters,
    };
  }

  async parseChapter(chapterPath: string): Promise<string> {
    const response = await this.get(chapterPath);
    const $ = load(await response.text());
    const chapter = $('#chapter').html();
    if (!chapter) throw new Error(`No chapter text found: ${chapterPath}`);
    return chapter;
  }

  resolveUrl = (path: string, isNovel?: boolean) =>
    `${this.site}/${isNovel ? 'tree' : 'blob'}/__BRANCH__/${path}`;
}

export default new PublicDomainDemo();
