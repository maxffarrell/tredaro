import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

describe('node-pre-gyp tar compatibility', () => {
	it('packages and installs a local archive and rejects a corrupt one', async () => {
		const adapterRequire = createRequire(import.meta.resolve('@sveltejs/adapter-vercel'));
		const nftRequire = createRequire(adapterRequire.resolve('@vercel/nft'));
		const cli = nftRequire.resolve('@mapbox/node-pre-gyp/bin/node-pre-gyp');
		const dir = await mkdtemp(join(tmpdir(), 'tredaro-node-pre-gyp-'));
		try {
			await mkdir(join(dir, 'binding'));
			await writeFile(join(dir, 'binding/demo.node'), 'fixture binary');
			await writeFile(
				join(dir, 'package.json'),
				JSON.stringify({
					name: 'tar-fixture',
					version: '1.0.0',
					main: 'index.js',
					binary: {
						module_name: 'demo',
						module_path: './binding',
						host: pathToFileURL(join(dir, 'build/stage') + sep).href,
						package_name: 'fixture.tar.gz'
					}
				})
			);
			await exec(process.execPath, [cli, 'package'], { cwd: dir });
			await rm(join(dir, 'binding/demo.node'));
			await exec(process.execPath, [cli, 'install', '--fallback-to-build=false'], { cwd: dir });
			expect(await readFile(join(dir, 'binding/demo.node'), 'utf8')).toBe('fixture binary');
			await rm(join(dir, 'binding/demo.node'));
			await writeFile(join(dir, 'build/stage/fixture.tar.gz'), 'corrupt archive');
			await expect(
				exec(process.execPath, [cli, 'install', '--fallback-to-build=false'], { cwd: dir })
			).rejects.toThrow();
		} finally {
			await rm(dir, { recursive: true, force: true });
		}
	});
});
