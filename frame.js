// Frames the ?url target — but only our own app. frame.html is web-accessible,
// so without the origin check any page could use it to iframe arbitrary sites
// past its own CSP.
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
