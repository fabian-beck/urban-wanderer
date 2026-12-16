// Starts the talk: the app server with its recorded responses and the Slidev server.
//
//   node present.mjs [--record] [--build] [--latency <factor>] [--no-open]
//
// --record   requests that are not recorded yet go to the network and are added to the recording
// --build    rebuild the app first (it is built automatically if build/ is missing)
// --latency  replay responses after this share of their recorded response time (default 0)
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_PORT, REPLAY_DIR, SLIDES_PORT } from './config.js';
import { startAppServer } from './server/app-server.mjs';

const SLIDES_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.dirname(SLIDES_DIR);
const BUILD_DIR = path.join(ROOT_DIR, 'build');
const SLIDEV_BIN = path.join(SLIDES_DIR, 'node_modules', '@slidev', 'cli', 'bin', 'slidev.mjs');

const args = process.argv.slice(2);
const record = args.includes('--record');
const latencyIndex = args.indexOf('--latency');
const latency = latencyIndex >= 0 ? Number(args[latencyIndex + 1]) : 0;

if (args.includes('--build') || !existsSync(path.join(BUILD_DIR, 'index.html'))) {
	console.log('Building the app ...');
	const build = spawnSync('npm', ['run', 'build'], {
		cwd: ROOT_DIR,
		stdio: 'inherit',
		shell: true
	});
	if (build.status !== 0) {
		process.exit(build.status ?? 1);
	}
}

const appServer = await startAppServer({
	port: APP_PORT,
	buildDir: BUILD_DIR,
	replayDir: path.join(SLIDES_DIR, REPLAY_DIR),
	record,
	latency
});
console.log(
	`App on http://localhost:${APP_PORT} with ${appServer.recorded()} recorded responses, ` +
		(record ? 'RECORDING new requests from the network' : 'offline (replay only)')
);

const slidev = spawn(
	process.execPath,
	[SLIDEV_BIN, '--port', String(SLIDES_PORT), ...(args.includes('--no-open') ? [] : ['--open'])],
	{ cwd: SLIDES_DIR, stdio: 'inherit' }
);

const stop = () => {
	appServer.close();
	slidev.kill();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
slidev.on('exit', (code) => {
	appServer.close();
	process.exit(code ?? 0);
});
