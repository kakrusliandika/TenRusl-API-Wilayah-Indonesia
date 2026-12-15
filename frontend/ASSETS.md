# Local assets

- `icons.svg`: original simple line geometry, distributed under the repository license.
- `id.svg`, `en.svg`: national flag geometry, used only as language-choice symbols (not exclusive associations with a language).
- `ar.svg`: Saudi national flag symbol, with original seal vector contours converted from the installed TeX Live `pst-flags/Flags/pst-Saudi-flag-seal.tex` (Inkscape 1.1.2 export). The flag is a national symbol; see https://commons.wikimedia.org/wiki/File:Flag_of_Saudi_Arabia.svg for public-domain status and flag-use context. No mirroring/cropping. The local conversion has not been independently checked against the official flag specification. Package source: https://ctan.org/pkg/pst-flags .

## Source and generation

All maintained assets live in `frontend/assets/` and `frontend/favicon.svg`. `npm run frontend:build` copies their exact bytes into `public/`, generates the SHA-256 manifest and validates the static inventory. Do not edit generated files.

- `assets/logo.svg` and `favicon.svg`: original TenRusl location-pin and hierarchy-node mark, navy/red/white; repository MIT license.
- `assets/icons.svg`: local original line geometry, 24 × 24 viewBox, explicit currentColor stroke. Decorative SVG uses are aria-hidden.
- `assets/flags/{id,en,ar}.svg`: unchanged original bytes; compare SHA-256 before and after migration.
- Validate XML, unique symbol IDs, local references, and 16–32 px rendering before release. No scripts, remote fonts or external SVG dependencies.
