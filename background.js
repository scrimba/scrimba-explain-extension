// Clicking the extension icon IS the trigger — no popup. The click grants
// activeTab, we grab the page text, post it, and open the explainer in a new
// tab while it renders live. The icon badge shows progress: … while working,
// ! if something failed.
import { BASE } from './config.js';
import { extractPageContent } from './extract.js';

function setBadge(tabId, text, color) {
	chrome.action.setBadgeText({ tabId, text });
	if (color) chrome.action.setBadgeBackgroundColor({ tabId, color });
}

chrome.action.onClicked.addListener(async (tab) => {
	setBadge(tab.id, '…', '#5e6ad2');
	let newTab = null;
	try {
		const [{ result: page }] = await chrome.scripting.executeScript({
			target: { tabId: tab.id },
			func: extractPageContent,
		});
		if (!page?.text) throw new Error('No readable text on this page');

		// Start generation immediately while the Explain tab loads its player bundle.
		const request = fetch(`${BASE}/api/explain/page`, {
			method: 'POST',
			credentials: 'include',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ url: tab.url, title: page.title || tab.title || '', text: page.text }),
		});
		// Observed now so a rejection while tabs.create is pending doesn't log as
		// unhandled; errors still surface at the await below.
		request.catch(() => {});
		newTab = await chrome.tabs.create({ url: `${BASE}/explain`, index: tab.index + 1 });
		const res = await request;

		if (res.status === 401) {
			// Not signed in — show Scrimba's sign-in dialog so they can log in and retry.
			await chrome.tabs.update(newTab.id, { url: `${BASE}/?signin` });
			setBadge(tab.id, '!', '#f59e0b');
			return;
		}
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);

		// Build the URL from BASE so dev (with its port) works too.
		await chrome.tabs.update(newTab.id, { url: `${BASE}/explain/${data.guide}` });
		setBadge(tab.id, '');
	} catch (e) {
		console.error('explain failed', e);
		if (newTab) await chrome.tabs.remove(newTab.id).catch(() => {});
		setBadge(tab.id, '!', '#ef4444');
	}
});
