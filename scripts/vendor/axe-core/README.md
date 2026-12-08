# axe-core (vendored)

`axe.min.js` is the official build of [axe-core](https://github.com/dequelabs/axe-core) 4.14.1 (MPL-2.0, see `LICENSE`),
downloaded from `https://registry.npmjs.org/axe-core/-/axe-core-4.14.1.tgz`.

It is vendored as a static file, the same way `app/public/landing/fonts/**` self-hosts fonts, so that
`scripts/browser-check.mjs` can inject a real accessibility engine into a page over the DevTools protocol without adding
an npm dependency to `app/`, `backend/` or their lockfiles (see `docs/tools.md` → "Browser harness for the tester and
reviewer"). It is dev/test tooling only: nothing under `scripts/` ships to the app, the website or any product bundle.

To update: download the new version's tarball from npm, replace `axe.min.js` and `LICENSE` from the `package/` folder
inside it, and update the version number here and in `scripts/browser-check.mjs`.
