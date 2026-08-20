# Scrimba Explain — Chrome extension

Click the toolbar icon on any page and Scrimba generates an explainer for it,
owned by the Scrimba account you're already signed in to in the browser. No
popup — the click itself is the trigger, and the explainer plays in an overlay
on top of the article.

## How it works

1. The click grants `activeTab` and injects `overlay.js`, which puts up the
   overlay (shadow DOM, loading state) right away. A second click while it is
   open closes it, as do the ✕ and the backdrop.
2. Another injected script grabs the page's title, its canonical URL, and its
   readable text (`main`/`article` first, body as fallback, capped at 12k
   characters).
3. The service worker POSTs it to `POST /api/explain/page` with
   `credentials: 'include'`. The extension holds host permissions for the
   Scrimba origin, so the normal session cookie rides along — there is no API
   key, and the guide gets a real owner. If the server has seen the same
   canonical URL before it answers with the existing guide instantly
   (`reused: true`) instead of generating again.
4. The overlay swaps its loading state for the explainer, which renders live
   while the AI writes into it. The top bar links out to the full page on
   Scrimba.

### Why two iframe layers

Article pages can carry a CSP whose `frame-src` would block an iframe straight
to scrimba.com (common on news sites). Extension resources are exempt from the
page's CSP, so the overlay frames our own `frame.html` (web-accessible), and
`frame.html` frames `{BASE}/explain/{guide}?embed=1` under the extension's own
CSP instead. `frame.js` only accepts targets on `BASE`'s origin, so the
web-accessible page cannot be abused as a universal CSP bypass for other
sites.

The player is framed without the session cookie (`SameSite=Lax` does not
travel into third-party iframes), which is fine: page explainers are public
and play signed-out. Signing in cannot happen inside the iframe either, which
is why a `401` drops the overlay and opens Scrimba's sign-in dialog in a real
tab instead — log in and click again.

The icon badge shows `!` only for pages we cannot inject into at all
(`chrome://`, the Web Store, PDFs); every other state is shown in the overlay
itself.

## Install

1. Set `BASE` in `config.js` to the Scrimba instance you want. The
   `/api/explain/page` endpoint lives in the `scrimba-next` repo and is not on
   prod yet, so point at the branch preview until it ships.
2. Open `chrome://extensions`, enable **Developer mode**, click **Load
   unpacked**, and pick this folder.
3. Sign in to that Scrimba instance in the same Chrome profile.
4. Go to any article and click the icon.

## Notes

- `host_permissions` is `<all_urls>` so Chrome does not ask on every new site.
  That is what produces the broad-access warning at install time; narrow it if
  you would rather approve sites one at a time.
- `web_accessible_resources` exposes `frame.html` only.
- PDFs do not work. Chrome renders them in its own viewer, which extensions
  cannot read text out of, so the badge goes to `!`.
- Until the server ships `?embed=1` handling, the overlay shows the full
  Scrimba page inside the frame — an acceptable interim state.
