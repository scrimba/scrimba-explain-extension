// Reads ?url=... and frames it — but only our own app. frame.html is
// web-accessible, so any web page could iframe it with an arbitrary url and
// use us as a universal CSP bypass; requiring the target to share BASE's
// origin closes that. Anything else renders nothing.
import { BASE } from './config.js';

let target = null;
try {
	target = new URL(new URL(location.href).searchParams.get('url'));
} catch {}

if (target && target.origin === new URL(BASE).origin) {
	const frame = document.createElement('iframe');
	frame.src = target.href;
	frame.allow = 'autoplay; fullscreen';
	document.body.append(frame);
}
