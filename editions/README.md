# Editions (maintainer notes)

peepDPI ships as two editions built from this one source:

| Edition | Repository | Cargo feature | `VITE_EDITION` |
|---|---|---|---|
| Turkey | `peepDPI/peepDPI-Turkey` (this one, the source) | none | `turkey` (default) |
| Global | `peepDPI/peepDPI-Global` (generated) | `global` | `global` |

Edition differences live in code (`cfg!(feature = "global")` in Rust, `IS_GLOBAL_EDITION` in the
frontend) and in `editions/global/`:

- `edition.json`: product name, identifier, window title, installer languages, package name and
  description used by the Global build.
- `repo/`: files that belong to the Global repository itself (README, SECURITY, LICENSE, `.github`,
  screenshots). They are never built into the app.

Write all code changes here. Never edit source files in the Global repository directly: the next
export overwrites them.

## Build an edition

```sh
node scripts/edition.mjs build turkey
node scripts/edition.mjs build global
```

Extra arguments go to `tauri build` (for example `--debug`). Set `CARGO_TARGET_DIR` to keep the two
editions' build outputs apart.

## Update the Global repository

```sh
node scripts/edition.mjs export-global ../peepdpi-global
```

It writes the Global source tree into that checkout and removes tracked files that no longer exist
here. Review `git diff` there, then commit and push. The `Global export is in sync` CI job warns when
the Global repository is behind this source.

## CI

`.github/workflows/ci.yml` builds the frontend, runs the Rust tests and builds the installer for both
editions on every push to `main` and every pull request. Releases are still published by hand.
