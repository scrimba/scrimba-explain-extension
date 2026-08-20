// The overlay that plays the explainer on top of the article. Injected as a
// plain file on every icon click, so everything lives behind one guard —
// a second injection just reopens it instead of redefining anything. Injected
// files can't be modules here, so no imports: the service worker sends full
// URLs in its messages and this stays config-free.
(() => {
	if (window.__scrimbaExplainOverlay) {
		window.__scrimbaExplainOverlay.open();
		return;
	}

	const CSS = `
		:host { all: initial; }
		* { box-sizing: border-box; margin: 0; padding: 0; }
		.backdrop {
			position: fixed; inset: 0;
			background: rgba(0, 0, 0, .55);
		}
		.panel {
			position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
			width: min(1100px, 94vw); height: min(720px, 92vh);
			border-radius: 16px; overflow: hidden; background: #17182b;
			box-shadow: 0 24px 80px rgba(0, 0, 0, .5);
			display: flex; flex-direction: column;
			font-family: system-ui, -apple-system, sans-serif;
		}
		.bar {
			height: 44px; flex: none;
			display: flex; align-items: center; gap: 12px;
			padding: 0 8px 0 16px;
			background: rgba(255, 255, 255, .04);
		}
		.title {
			flex: 1; min-width: 0;
			overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
			font-size: 13px; color: rgba(217, 226, 236, .85);
		}
		.open {
			flex: none; display: none;
			padding: 6px 10px; border-radius: 8px;
			font-size: 13px; font-weight: 600; text-decoration: none;
			color: #eaf2ff; background: rgba(94, 106, 210, .25);
		}
		.open:hover { background: rgba(94, 106, 210, .45); }
		.open.shown { display: block; }
		.close {
			flex: none; width: 32px; height: 32px;
			display: flex; align-items: center; justify-content: center;
			border: 0; border-radius: 8px; background: transparent;
			color: rgba(217, 226, 236, .7); font-size: 18px; line-height: 1;
			cursor: pointer;
		}
		.close:hover { background: rgba(255, 255, 255, .1); color: #fff; }
		.content { position: relative; flex: 1; min-height: 0; }
		.content iframe { width: 100%; height: 100%; border: 0; display: block; }
		.state {
			position: absolute; inset: 0;
			display: flex; flex-direction: column; align-items: center; justify-content: center;
			gap: 14px; text-align: center; padding: 24px;
			background: #17182b; color: #d9e2ec;
		}
		.state.off { display: none; }
		.state p { font-size: 16px; }
		.state .sub { font-size: 13px; color: rgba(217, 226, 236, .55); }
		.spinner {
			width: 36px; height: 36px; border-radius: 50%;
			border: 3px solid rgba(255, 255, 255, .15); border-top-color: #5e6ad2;
			animation: spin .8s linear infinite;
		}
		@keyframes spin { to { transform: rotate(360deg); } }
		.retry {
			padding: 8px 16px; border: 0; border-radius: 8px;
			background: rgba(94, 106, 210, .35); color: #eaf2ff;
			font-size: 14px; font-weight: 600; cursor: pointer;
		}
		.retry:hover { background: rgba(94, 106, 210, .55); }
	`;

	const overlay = {
		host: null,
		refs: {},
		savedOverflow: '',

		open() {
			if (this.host) return;
			const host = document.createElement('div');
			// the shadow root is closed, so the host attribute is the one
			// externally visible signal of what the overlay is doing
			host.dataset.scrimbaExplain = 'loading';
			host.style.cssText =
				'all: initial !important; position: fixed !important; inset: 0 !important; z-index: 2147483647 !important;';
			const shadow = host.attachShadow({ mode: 'closed' });

			const style = document.createElement('style');
			style.textContent = CSS;
			shadow.append(style);

			const backdrop = el('div', 'backdrop');
			backdrop.addEventListener('click', () => this.close());

			const panel = el('div', 'panel');
			panel.setAttribute('role', 'dialog');
			panel.setAttribute('aria-label', 'Scrimba explainer');

			const bar = el('div', 'bar');
			const title = el('div', 'title');
			title.textContent = document.title || '';
			const open = el('a', 'open');
			open.textContent = 'Åpne på Scrimba ↗';
			open.target = '_blank';
			open.rel = 'noopener';
			const close = el('button', 'close');
			close.type = 'button';
			close.setAttribute('aria-label', 'Lukk');
			close.textContent = '✕';
			close.addEventListener('click', () => this.close());
			bar.append(title, open, close);

			const content = el('div', 'content');
			const frame = document.createElement('iframe');
			frame.allow = 'autoplay; fullscreen';
			frame.addEventListener('load', () => {
				if (frame.src) loading.classList.add('off');
			});
			const loading = el('div', 'state');
			loading.append(el('div', 'spinner'));
			const label = el('p');
			label.textContent = 'Creating your explainer…';
			const sub = el('p', 'sub');
			sub.textContent = 'This usually takes a moment';
			loading.append(label, sub);
			const error = el('div', 'state off');
			content.append(frame, loading, error);

			panel.append(bar, content);
			shadow.append(backdrop, panel);
			document.documentElement.append(host);

			this.host = host;
			this.refs = { title, open, frame, loading, error };

			// Esc only works while focus is outside the cross-origin iframe —
			// i.e. the loading phase. The ✕ and the backdrop are the real exits.
			this.onkey = (e) => {
				if (e.key === 'Escape') this.close();
			};
			window.addEventListener('keydown', this.onkey, true);

			this.savedOverflow = document.documentElement.style.overflow;
			document.documentElement.style.overflow = 'hidden';
		},

		close() {
			if (!this.host) return false;
			window.removeEventListener('keydown', this.onkey, true);
			document.documentElement.style.overflow = this.savedOverflow;
			this.host.remove();
			this.host = null;
			this.refs = {};
			return true;
		},

		showGuide({ frameUrl, scrimbaUrl, title }) {
			if (!this.host) return;
			this.host.dataset.scrimbaExplain = 'guide';
			const r = this.refs;
			if (title) r.title.textContent = title;
			r.open.href = scrimbaUrl;
			r.open.classList.add('shown');
			r.error.classList.add('off');
			r.frame.src = frameUrl;
		},

		showError(message) {
			if (!this.host) return;
			this.host.dataset.scrimbaExplain = 'error';
			const r = this.refs;
			r.loading.classList.add('off');
			r.error.textContent = '';
			const label = el('p');
			label.textContent = message || 'Something went wrong.';
			const dismiss = el('button', 'retry');
			dismiss.type = 'button';
			dismiss.textContent = 'Close';
			dismiss.addEventListener('click', () => this.close());
			r.error.append(label, dismiss);
			r.error.classList.remove('off');
		},
	};

	function el(tag, cls) {
		const node = document.createElement(tag);
		if (cls) node.className = cls;
		return node;
	}

	chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
		if (msg?.type === 'explain:toggle') {
			// the response tells the worker whether a click actually closed
			// something — its own per-tab state would go stale when the user
			// closes with ✕ or the backdrop
			sendResponse({ closed: overlay.close() });
		} else if (msg?.type === 'explain:show-guide') {
			overlay.showGuide(msg);
		} else if (msg?.type === 'explain:error') {
			overlay.showError(msg.message);
		}
	});

	window.__scrimbaExplainOverlay = overlay;
	overlay.open();
})();
