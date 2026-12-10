# Mingxuan Liu's academic homepage

The site is published at [mingxuanliu.arktisx.cn](https://mingxuanliu.arktisx.cn/). The build renders the profile, news, publications and other sections into the HTML served at the home URL. Browser scripts provide interactive features such as the activity map.

## Edit and preview

Edit the Markdown files under `contents/` to update a section. The site settings are in `contents/config.yml`, and the styles, scripts and images are under `static/` and `contents/image/`.

Use Node.js 24 and npm to build the same output that GitHub Pages publishes.

```sh
npm ci
npm run build
python3 -m http.server --bind 127.0.0.1 --directory _site 8000
```

Open [the local preview](http://127.0.0.1:8000/) in a browser. Keep durable changes in the source files. The next build regenerates the homepage in `_site/`.

## Publish

Push the source changes to `main`. The [Pages workflow](.github/workflows/pages.yml) builds the homepage and uploads `_site/`. The repository's **Settings → Pages → Build and deployment → Source** must be set to **GitHub Actions**.

The public package includes the rendered homepage, the original content and assets at their existing URLs, `robots.txt`, `sitemap.xml`, the custom domain file and the Search Console verification HTML. Add new public pages to the sitemap when they have their own canonical URLs.

Bookmarks for the ten section pages from the previous Jekyll deployment still work. For example, `/contents/publications.html` takes readers directly to `/#publications`. The sitemap lists the canonical homepage.

## Credits

The original [academic homepage template](https://github.com/senli1073/academic-homepage-template) was created by Sen Li and is distributed under the [MIT License](LICENSE).
