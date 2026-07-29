# Scrimba Explain — Chrome extension

Click the toolbar icon on any page and Scrimba generates an explainer for it,
owned by the Scrimba account you're already signed in to in the browser. No
popup — the click itself is the trigger.

## How it works

1. The click grants `activeTab` and injects a small script that grabs the
   page's title and readable text (`main`/`article` first, body as fallback,
   capped at 12k characters).
2. The service worker POSTs it to `POST /api/explain/page` with
   `credentials: 'include'`. The extension holds host permissions for the
   Scrimba origin, so the normal session cookie rides along — there is no API
   key, and the guide gets a real owner.
3. The server creates the guide, kicks off generation in the background, and
   returns its id immediately.
4. The explainer opens in a new tab and renders live while the AI writes into
   it.

The icon badge shows `…` while working and `!` on failure. A signed-out user
lands on Scrimba's sign-in dialog instead — log in and click again.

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
- PDFs do not work. Chrome renders them in its own viewer, which extensions
  cannot read text out of, so the badge goes to `!`.
