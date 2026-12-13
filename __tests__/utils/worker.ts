import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll } from 'vitest';
import { createTestHarness, type TestHarness } from 'wrangler';

/**
 * Starts the worker of a test directory on workerd for the current test file.
 *
 * @param testUrl The `import.meta.url` of the test file, the worker's config
 * is expected at `./worker/wrangler.jsonc` relative to it
 */
export function useWorker(testUrl: string): TestHarness {
	const server = createTestHarness({
		workers: [
			{
				configPath: fileURLToPath(new URL('./worker/wrangler.jsonc', testUrl)),
			},
		],
	});

	beforeAll(async () => {
		await server.listen();
	}, 60 * 1000);

	afterAll(async () => {
		await server.close();
	});

	return server;
}
