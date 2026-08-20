// Clicking the extension icon IS the trigger — no popup. The click grants
// activeTab, we inject the overlay (loading state), grab the page text, post
// it, and play the explainer inside the overlay while it renders live. The
// icon badge is only the fallback for pages we can't inject into at all.
import { BASE } from './config.js';
import { extractPageContent } from './extract.js';

function setBadge(tabId, text, color) {
	chrome.action.setBadgeText({ tabId, text });
	if (color) chrome.action.setBadgeBackgroundColor({ tabId, color });
}

// Resolves null when the tab has no overlay listener (never injected, or the
// page navigated) — callers treat that the same as "nothing closed".
function send(tabId, msg) {
	return chrome.tabs.sendMessage(tabId, msg).catch(() => null);
}

chrome.action.onClicked.addListener(async (tab) => {
	// Second click while the overlay is open closes it. The overlay answers
	// whether it actually closed something — worker-side per-tab state would
	// go stale whenever the user closes with ✕ or the backdrop.
	const toggled = await send(tab.id, { type: 'explain:toggle' });
	if (toggled?.closed) return;

	try {
		await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['overlay.js'] });
	} catch (e) {
		// chrome://, the Web Store, PDFs — no injection allowed, so the badge
		// is the only feedback we have
		console.error('explain failed', e);
		setBadge(tab.id, '!', '#ef4444');
		return;
	}
	setBadge(tab.id, '');

	try {
		const [{ result: page }] = await chrome.scripting.executeScript({
			target: { tabId: tab.id },
			func: extractPageContent,
		});
		if (!page?.text) throw new Error('No readable text on this page');

		const res = await fetch(`${BASE}/api/explain/page`, {
			method: 'POST',
			credentials: 'include',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ url: tab.url, title: page.title || tab.title || '', text: page.text }),
		});

		if (res.status === 401) {
			// Not signed in — signing in can't happen inside a third-party
			// iframe (the SameSite=Lax session cookie is never sent there), so
			// drop the overlay and show Scrimba's sign-in dialog in a real tab.
			await send(tab.id, { type: 'explain:toggle' });
			await chrome.tabs.create({ url: `${BASE}/?signin`, index: tab.index + 1 });
			setBadge(tab.id, '!', '#f59e0b');
			return;
		}
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);

		// Build the URLs from BASE so dev (with its port) works too. The guide
		// plays via frame.html (our web-accessible page), which iframes the
		// embed view under the extension's CSP instead of the article's. When
		// the server answers reused: true this same path is simply instant.
		await send(tab.id, {
			type: 'explain:show-guide',
			frameUrl: chrome.runtime.getURL('frame.html') + '?url=' + encodeURIComponent(`${BASE}/explain/${data.guide}?embed=1`),
			scrimbaUrl: `${BASE}/explain/${data.guide}`,
			title: page.title || tab.title || '',
		});
	} catch (e) {
		console.error('explain failed', e);
		await send(tab.id, { type: 'explain:error', message: e.message });
	}
});
