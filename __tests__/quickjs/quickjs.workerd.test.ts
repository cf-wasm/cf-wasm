import { describe, expect, it } from 'vitest';
import { useWorker } from '../utils/worker';

const server = useWorker(import.meta.url);

describe('evalCode on workerd', () => {
	it('should run on workerd', async () => {
		const response = await server.fetch('/runtime');

		expect(await response.json()).toEqual({
			userAgent: 'Cloudflare-Workers',
		});
	});

	it('should evaluate javascript', async () => {
		const response = await server.fetch('/eval', {
			method: 'POST',
			body: "({ prop1: 3 * 4, prop2: 'Hello World!' })",
		});

		expect(response.status).equals(200);
		expect(await response.json()).toEqual({
			prop1: 3 * 4,
			prop2: 'Hello World!',
		});
	});
});
