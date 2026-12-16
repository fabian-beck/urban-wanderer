// Answers every external request of the app from the app server's recording. While the server
// records, requests that are not recorded yet go to the network as usual, and their responses are
// handed to the server.

const REPLAY_URL = '/__uw/replay';
const RECORD_URL = '/__uw/record';
const RECORD_ID_HEADER = 'x-uw-record-id';
// Transient failures (e.g., an overloaded Overpass server) are retried after these delays, so
// that they are not missing from the recording
const RETRY_DELAYS_MS = [2000, 5000, 10000];
const isTransientStatus = (status) => status === 429 || status >= 500;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

async function fetchFromNetwork(request) {
	// Images and style sheets are requested without CORS, which hides the response from the
	// recording, so they are fetched with CORS if the server allows it
	const send = () =>
		request.mode === 'no-cors'
			? fetch(request.url, { mode: 'cors', credentials: 'omit' }).catch(() =>
					fetch(request.clone())
				)
			: fetch(request.clone());
	let response;
	for (const delay of [0, ...RETRY_DELAYS_MS]) {
		await new Promise((resolve) => setTimeout(resolve, delay));
		response = await send();
		if (!isTransientStatus(response.status)) {
			break;
		}
	}
	return response;
}

async function replay(request) {
	const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
	const recorded = await fetch(REPLAY_URL, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			method: request.method,
			url: request.url,
			body: hasBody ? await request.clone().text() : ''
		})
	});
	const recordId = recorded.headers.get(RECORD_ID_HEADER);
	if (!recordId) {
		return recorded;
	}
	const startedAt = Date.now();
	const response = await fetchFromNetwork(request);
	if (response.type !== 'opaque') {
		const parameters = new URLSearchParams({
			id: recordId,
			status: response.status,
			duration: Date.now() - startedAt
		});
		await fetch(`${RECORD_URL}?${parameters}`, {
			method: 'POST',
			headers: { 'content-type': response.headers.get('content-type') || '' },
			body: await response.clone().arrayBuffer()
		});
	}
	return response;
}

self.addEventListener('fetch', (event) => {
	const url = new URL(event.request.url);
	if (url.origin !== self.location.origin && url.protocol.startsWith('http')) {
		event.respondWith(replay(event.request));
	}
});
