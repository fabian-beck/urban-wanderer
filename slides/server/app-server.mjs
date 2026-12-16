import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPLAY_MIN_SIMILARITY } from '../config.js';
import {
	INDEX_FILE,
	RESPONSES_DIR,
	hash,
	similarity,
	tokenize
} from '../../scripts/demo-video/replay.mjs';

const SERVER_DIR = path.dirname(fileURLToPath(import.meta.url));
const CONTROL_PATH = '/__uw/';
const CONTROL_FILES = {
	'client.js': 'text/javascript',
	'sw.js': 'text/javascript',
	'boot.html': 'text/html'
};
const CLIENT_SCRIPT = `<script src="${CONTROL_PATH}client.js"></script>`;
const MIME_TYPES = {
	'.html': 'text/html',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.webp': 'image/webp',
	'.svg': 'image/svg+xml',
	'.ico': 'image/x-icon',
	'.woff2': 'font/woff2'
};
const INDEX_SAVE_DELAY_MS = 500;
const RECORD_ID_HEADER = 'x-uw-record-id';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// What an AI request asks for apart from its texts: model, output schema, and the story it
// continues. Requests that differ in it never stand in for each other.
function requestKind(body) {
	try {
		const request = JSON.parse(body);
		return JSON.stringify([
			Object.keys(request),
			request.model,
			request.text?.format?.name,
			request.previous_response_id
		]);
	} catch {
		return '';
	}
}

// Recorded responses in the format of the demo video's replay (index plus content-addressed
// bodies). A request matches by method, URL, and body. Without recording, a request whose body
// differs (e.g., by a walk time in a prompt) gets the response of the most similar recorded
// request of the same kind to the same URL. Among equally fitting responses, one that was not
// served since the last reset comes first.
function openStore(dir, { record }) {
	mkdirSync(path.join(dir, RESPONSES_DIR), { recursive: true });
	const indexPath = path.join(dir, INDEX_FILE);
	const entries = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf8')).entries : [];
	const served = new Set();
	const comparable = new Map();
	let saveTimer = null;

	const save = () => {
		clearTimeout(saveTimer);
		saveTimer = null;
		writeFileSync(indexPath, JSON.stringify({ version: 1, entries }));
	};

	const findSimilar = (candidates, body) => {
		const kind = requestKind(body);
		const tokens = tokenize(body);
		let best = null;
		for (const entry of candidates) {
			if (entry.requestBody === undefined) {
				continue;
			}
			if (!comparable.has(entry)) {
				comparable.set(entry, {
					kind: requestKind(entry.requestBody),
					tokens: tokenize(entry.requestBody)
				});
			}
			const recorded = comparable.get(entry);
			const score = recorded.kind === kind ? similarity(tokens, recorded.tokens) : 0;
			if (score < REPLAY_MIN_SIMILARITY) {
				continue;
			}
			const fresh = !served.has(entry);
			if (!best || score > best.score || (score === best.score && fresh && !best.fresh)) {
				best = { entry, score, fresh };
			}
		}
		return best;
	};

	return {
		size: () => entries.length,
		find({ method, url, body }) {
			const sameUrl = entries.filter((entry) => entry.method === method && entry.url === url);
			const bodyHash = body ? hash(body) : '';
			const exact = sameUrl.filter((entry) => entry.bodyHash === bodyHash);
			let entry = exact.find((candidate) => !served.has(candidate)) || exact.at(-1);
			if (!entry && !record && body) {
				const similar = findSimilar(sameUrl, body);
				if (similar) {
					console.log(`  replay: similar request (${similar.score.toFixed(2)}) ${url}`);
					entry = similar.entry;
				}
			}
			if (entry) {
				served.add(entry);
			}
			return entry;
		},
		read: (entry) => readFile(path.join(dir, RESPONSES_DIR, entry.responseFile)),
		add({ method, url, body }, { status, contentType, responseBody, durationMs }) {
			const responseFile = hash(responseBody);
			writeFileSync(path.join(dir, RESPONSES_DIR, responseFile), responseBody);
			const entry = {
				method,
				url,
				bodyHash: body ? hash(body) : '',
				...(body && { requestBody: body }),
				status,
				headers: { 'content-type': contentType },
				responseFile,
				durationMs
			};
			entries.push(entry);
			served.add(entry);
			saveTimer ??= setTimeout(save, INDEX_SAVE_DELAY_MS);
		},
		resetServed: () => served.clear(),
		flush: () => saveTimer && save()
	};
}

async function readBody(request) {
	const chunks = [];
	for await (const chunk of request) {
		chunks.push(chunk);
	}
	return Buffer.concat(chunks);
}

// Serves the built app for the slides and answers its external requests (forwarded by the service
// worker in sw.js) from recorded responses, so the app runs without network. With `record`, the
// service worker sends requests that are not recorded yet to the network and hands in their
// responses; otherwise they fail. `latency` scales the recorded response times (0: immediate
// responses).
export function startAppServer({ port, buildDir, replayDir, record = false, latency = 0 }) {
	const store = openStore(replayDir, { record });
	const awaitingResponse = new Map();
	let nextRecordId = 1;

	const send = (response, status, contentType, body, headers = {}) => {
		response.writeHead(status, {
			...(contentType && { 'content-type': contentType }),
			'cache-control': 'no-store',
			'service-worker-allowed': '/',
			...headers
		});
		response.end(body);
	};

	const replay = async (request, response) => {
		const original = JSON.parse((await readBody(request)).toString('utf8'));
		const entry = store.find(original);
		if (entry) {
			await sleep(entry.durationMs * latency);
			send(response, entry.status, entry.headers['content-type'], await store.read(entry));
		} else if (record) {
			const id = String(nextRecordId++);
			awaitingResponse.set(id, original);
			send(response, 202, null, null, { [RECORD_ID_HEADER]: id });
		} else {
			console.log(`  replay: NOT RECORDED ${original.method} ${original.url.slice(0, 120)}`);
			send(response, 504, 'text/plain', 'Not recorded');
		}
	};

	// Only successful, non-empty responses are kept
	const recordResponse = async (request, parameters, response) => {
		const original = awaitingResponse.get(parameters.get('id'));
		awaitingResponse.delete(parameters.get('id'));
		const status = Number(parameters.get('status'));
		const responseBody = await readBody(request);
		if (original && status >= 200 && status < 300 && responseBody.length) {
			store.add(original, {
				status,
				contentType: request.headers['content-type'],
				responseBody,
				durationMs: Number(parameters.get('duration'))
			});
			console.log(`  replay: recorded ${original.method} ${original.url.slice(0, 120)}`);
		} else if (original) {
			console.log(`  replay: not recorded (HTTP ${status}) ${original.url.slice(0, 120)}`);
		}
		send(response, 204);
	};

	const serveStatic = async (pathname, response) => {
		const relative = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
		const file = path.join(buildDir, path.normalize(decodeURIComponent(relative)));
		if (!file.startsWith(buildDir)) {
			send(response, 403);
			return;
		}
		let body;
		try {
			body = await readFile(file);
		} catch {
			send(response, 404, 'text/plain', 'Not found');
			return;
		}
		const extension = path.extname(file);
		if (extension === '.html') {
			body = body.toString('utf8').replace('<head>', `<head>${CLIENT_SCRIPT}`);
		}
		send(response, 200, MIME_TYPES[extension] || 'application/octet-stream', body);
	};

	const server = createServer(async (request, response) => {
		try {
			const { pathname, searchParams } = new URL(request.url, 'http://localhost');
			const control = pathname.startsWith(CONTROL_PATH) && pathname.slice(CONTROL_PATH.length);
			if (control === 'replay' && request.method === 'POST') {
				await replay(request, response);
			} else if (control === 'record' && request.method === 'POST') {
				await recordResponse(request, searchParams, response);
			} else if (control === 'reset' && request.method === 'POST') {
				store.resetServed();
				send(response, 204);
			} else if (control && CONTROL_FILES[control]) {
				send(response, 200, CONTROL_FILES[control], await readFile(path.join(SERVER_DIR, control)));
			} else {
				await serveStatic(pathname, response);
			}
		} catch (error) {
			console.log(`  app server: ${request.url}: ${error.message}`);
			if (!response.headersSent) {
				send(response, 500, 'text/plain', 'Server error');
			}
		}
	});

	return new Promise((resolve, reject) => {
		server.once('error', reject);
		server.listen(port, () =>
			resolve({
				recorded: store.size,
				close() {
					store.flush();
					server.close();
				}
			})
		);
	});
}
