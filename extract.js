// Injected into the page by chrome.scripting.executeScript, which serializes
// the function source — it must not reference anything outside its own body.
export function extractPageContent() {
	const MAX_CHARS = 12_000;
	const doc = document;
	const title = (doc.title ?? '').trim();
	const main = doc.querySelector('main') ?? doc.querySelector('article');
	const mainText = (main?.innerText ?? '').trim();
	const bodyText = (doc.body?.innerText ?? '').trim();
	// Prefer the article body, but fall back when the page barely uses it.
	const text = (mainText.length >= 200 ? mainText : bodyText)
		.replace(/\n{3,}/g, '\n\n')
		.slice(0, MAX_CHARS);
	return { title, text };
}

// Same serialization rule as above. Reads getSelection() in the page rather
// than using the context menu's info.selectionText, which flattens line breaks.
export function extractSelectionContent() {
	const MAX_CHARS = 12_000;
	const title = (document.title ?? '').trim();
	const text = String(window.getSelection() ?? '')
		.trim()
		.replace(/\n{3,}/g, '\n\n')
		.slice(0, MAX_CHARS);
	return { title, text };
}
