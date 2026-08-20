// Injected into the page by chrome.scripting.executeScript, which serializes
// the function source — it must not reference anything outside its own body.
export function extractPageContent() {
	const MAX_CHARS = 12_000;
	const doc = document;
	const title = (doc.title ?? '').trim();
	// The page's own identity: its canonical URL when declared (the .href
	// property resolves relative ones), otherwise the location without
	// query/fragment noise. The server dedupes explainers on this.
	const url = doc.querySelector('link[rel="canonical"]')?.href
		|| location.origin + location.pathname;
	const main = doc.querySelector('main') ?? doc.querySelector('article');
	const mainText = (main?.innerText ?? '').trim();
	const bodyText = (doc.body?.innerText ?? '').trim();
	// Prefer the article body, but fall back when the page barely uses it.
	const text = (mainText.length >= 200 ? mainText : bodyText)
		.replace(/\n{3,}/g, '\n\n')
		.slice(0, MAX_CHARS);
	return { title, text, url };
}
