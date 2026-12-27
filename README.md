# Public Domain Demo

A small plugin repository for [LNReader](https://github.com/lnreader/lnreader)
with one plugin and three complete public-domain books. The plugin uses the
same interface as any other LNReader plugin, and loads everything from this
repository's GitHub Pages site.

## Repository URL

```
https://rajarsheechatterjee.github.io/plugins/plugins.min.json
```

## Add it to LNReader

1. Open **More → Settings → Repositories** and tap **Add**.
2. Paste the repository URL and tap **Add**.
3. Open **Browse**, choose the **Plugins** tab, and tap the download icon next
   to **Public Domain Demo**.
4. Choose the **Sources** tab, tap **Public Domain Demo**, then pick a book and
   a chapter.

If the plugin is not listed, make sure **English** is enabled under
**Browse → ⋮ → Browse Settings**.

## Report content

To report a problem with a book or ask for something to be removed,
[open an issue](https://github.com/rajarsheechatterjee/plugins/issues/new).

## Books and sources

| Book | Author | First published | Source text |
| --- | --- | --- | --- |
| Alice’s Adventures in Wonderland | Lewis Carroll (1832–1898) | 1865 | [Project Gutenberg #11](https://www.gutenberg.org/ebooks/11) |
| The Time Machine | H. G. Wells (1866–1946) | 1895 | [Project Gutenberg #35](https://www.gutenberg.org/ebooks/35) |
| The Wonderful Wizard of Oz | L. Frank Baum (1856–1919) | 1900 | [Project Gutenberg #55](https://www.gutenberg.org/ebooks/55) |

The texts were downloaded on 27 December 2026. The import removes the source's
header, footer, licence, name, edition notes and illustration placeholders,
along with the title page, dedication and contents list, and splits each book
into chapters. The wording of the chapters is unchanged. This project is not
affiliated with or endorsed by Project Gutenberg.

The covers and icon are original designs made for this repository.

## Development

Requires Node.js 22 or later.

```bash
npm ci
npm test
```

`npm test` builds the site into `dist/` and runs every plugin method against
it. Other commands:

- `npm run build` builds `dist/`: the repository index, plugin, covers and book
  pages. Addresses come from the `origin` remote; set `SITE_URL` to override.
- `npm run import:books` recreates `content/` from the source texts.

Pushing to `main` builds, tests and deploys the site. In the repository's
**Settings → Pages**, **Source** must be set to **GitHub Actions**.

When changing `src/plugin.ts`, increase `version` so the app offers an update.

## Licence

The code, covers and icon are under the [MIT licence](LICENSE). The books are in
the public domain.
