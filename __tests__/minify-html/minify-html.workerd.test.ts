import { describe, expect, it } from 'vitest';
import { useWorker } from '../utils/worker';

const server = useWorker(import.meta.url);

describe('minify on workerd', () => {
	it('should run on workerd', async () => {
		const response = await server.fetch('/runtime');

		expect(await response.json()).toEqual({
			userAgent: 'Cloudflare-Workers',
		});
	});

	it('should minify html', async () => {
		const response = await server.fetch('/minify', {
			method: 'POST',
			body: '<p>  Hello, world!  </p>',
		});

		expect(response.status).equals(200);
		expect(await response.text()).equals('<p>Hello, world!');
	});
});
