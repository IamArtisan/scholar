# Scholar

Chapter-wise study material for Bangladeshi students, organised the way the syllabus is:
**level → subject → paper → chapter** (for example HSC → Physics → 1st Paper → Vector).

Live target: <https://scholar.iamartisan.dev>

## Layout

```
scholar/
├── netlify.toml              Netlify build + headers
├── package.json              npm run build / npm run dev
├── scripts/build.mjs         generates browse pages, 404, sitemap from the catalog
└── public/                   everything that gets deployed
    ├── index.html            home (generated)
    ├── 404.html              (generated)
    ├── sitemap.xml, robots.txt   (generated)
    ├── assets/
    │   ├── data/catalog.json single source of truth for the site structure
    │   ├── css/tokens.css    colours, fonts and subject tones, shared by every page
    │   ├── css/site.css      styles for browse pages
    │   ├── js/site.js        search, reading progress, "continue where you left off"
    │   ├── js/theme.js       light / dark / system toggle (shared with chapter pages)
    │   └── img/favicon.svg
    └── hsc/
        ├── index.html                        (generated)
        └── physics/
            ├── index.html                    (generated)
            └── 1st-paper/
                ├── index.html                (generated)
                └── vector/index.html         chapter page, hand-written
```

Browse pages (home, level, subject, paper) are **generated** from `catalog.json`; don't edit them by hand.
Chapter pages are **hand-written** and the build never touches them.

## Run locally

```sh
npm run dev          # builds, then serves public/ at http://localhost:8080
```

Pages use root-relative paths (`/assets/...`), so open them through a server, not by double-clicking the file.

## Add a chapter

1. Create `public/<level>/<subject>/<paper>/<chapter-slug>/index.html`.
   Copy the head (including the `tokens.css` link), top bar and progress code from `vector/index.html` so it gets
   the shared colours and fonts, breadcrumb, theme toggle and progress saving. The progress key is `scholar:progress:<level>/<subject>/<paper>/<chapter-slug>`.
2. In `catalog.json`, set that chapter's `"status": "ready"` and add `summary`, `sections` and `topics`
   (each topic is `{ "t": title, "a": section id on the page, "k": extra search keywords }`).
3. `npm run build`. The subject and paper become clickable automatically, the chapter shows up on the home page,
   in search and in the sitemap. The build warns if a ready chapter's file is missing.

To add a new subject or level, add it to the tree in `catalog.json` (with `"status": "soon"` until it has a ready chapter).

## Deploy on Netlify

1. Push this folder to a Git repo (GitHub/GitLab).
2. Netlify → **Add new site → Import an existing project**, pick the repo. `netlify.toml` already sets
   build command `node scripts/build.mjs` and publish directory `public`.
   (Or without Git: `npx netlify-cli deploy --prod --dir public` after `npm run build`.)
3. **Domain**: Site configuration → Domain management → Add a domain → `scholar.iamartisan.dev`.
   At your DNS provider for `iamartisan.dev`, add:

   | Type  | Name      | Value                          |
   |-------|-----------|--------------------------------|
   | CNAME | `scholar` | `<your-site-name>.netlify.app` |

   Netlify issues the HTTPS certificate automatically once DNS resolves.

The site is fully static, so Render (Static Site, publish dir `public`, build `node scripts/build.mjs`) works too.
