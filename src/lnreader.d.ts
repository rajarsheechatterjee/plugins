/**
 * The parts of LNReader's plugin API that this plugin uses. The modules are
 * supplied by the app at runtime (src/plugins/pluginManager.ts in lnreader);
 * the types follow src/types/plugin.ts in lnreader-plugins.
 */
declare module '@libs/fetch' {
  export function fetchApi(
    url: string,
    init?: { headers?: Record<string, string>; method?: string; body?: string },
  ): Promise<{
    ok: boolean;
    status: number;
    text(): Promise<string>;
    json(): Promise<any>;
  }>;
}

declare module '@libs/novelStatus' {
  export const NovelStatus: { Completed: string };
}

declare namespace Plugin {
  type NovelItem = { name: string; path: string; cover?: string };
  type ChapterItem = { name: string; path: string; chapterNumber?: number };
  type SourceNovel = NovelItem & {
    genres?: string;
    summary?: string;
    author?: string;
    status?: string;
    chapters?: ChapterItem[];
  };
  interface PluginBase {
    id: string;
    name: string;
    icon: string;
    site: string;
    version: string;
    popularNovels(pageNo: number): Promise<NovelItem[]>;
    parseNovel(novelPath: string): Promise<SourceNovel>;
    parseChapter(chapterPath: string): Promise<string>;
    searchNovels(searchTerm: string, pageNo: number): Promise<NovelItem[]>;
    resolveUrl?(path: string, isNovel?: boolean): string;
  }
}
