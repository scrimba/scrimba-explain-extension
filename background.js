// Two triggers, no popup: clicking the extension icon explains the page, and
// the right-click menu explains the page or just the selected text. Both
// grant activeTab, so we grab the text, post it, and open the explainer in a
// new tab while it renders live. The icon badge shows progress: … while
// working, ! if something failed.
import { BASE } from './config.js';
import { extractPageContent, extractSelectionContent } from './extract.js';

function setBadge(tabId, text, color) {
	chrome.action.setBadgeText({ tabId, text });
	if (color) chrome.action.setBadgeBackgroundColor({ tabId, color });
}

async function explain(tab, extractor) {
	setBadge(tab.id, '…', '#5e6ad2');
	let newTab = null;
	try {
		const [{ result: page }] = await chrome.scripting.executeScript({
			target: { tabId: tab.id },
			func: extractor,
		});
		if (!page?.text) throw new Error('No readable text on this page');

		// Open the tab right away on the Explain page, then jump to the guide
		// as soon as the server hands us its id.
		newTab = await chrome.tabs.create({ url: `${BASE}/explain`, index: tab.index + 1 });

		const res = await fetch(`${BASE}/api/explain/page`, {
			method: 'POST',
			credentials: 'include',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ url: tab.url, title: page.title || tab.title || '', text: page.text }),
		});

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
}

chrome.action.onClicked.addListener((tab) => explain(tab, extractPageContent));

chrome.runtime.onInstalled.addListener(() => {
	// removeAll first so a reload during development can't hit duplicate ids.
	chrome.contextMenus.removeAll(() => {
		chrome.contextMenus.create({ id: 'explain-page', title: 'Explain this page with Scrimba', contexts: ['page'] });
		chrome.contextMenus.create({ id: 'explain-selection', title: 'Explain "%s" with Scrimba', contexts: ['selection'] });
	});
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
	if (!tab?.id) return;
	explain(tab, info.menuItemId === 'explain-selection' ? extractSelectionContent : extractPageContent);
});
