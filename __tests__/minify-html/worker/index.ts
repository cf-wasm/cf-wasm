import { type MinifyOptions, minify } from '@cf-wasm/minify-html';

export default {
	async fetch(request: Request): Promise<Response> {
		const { pathname } = new URL(request.url);

		if (pathname === '/runtime') {
			return Response.json({ userAgent: navigator.userAgent });
		}

		if (pathname === '/minify' && request.method === 'POST') {
			const options: MinifyOptions = {
				keep_comments: true,
			};

			const minified = minify(
				new Uint8Array(await request.arrayBuffer()),
				options,
			);

			return new Response(new TextDecoder().decode(minified), {
				headers: { 'Content-Type': 'text/html' },
			});
		}

		return new Response('Not found', { status: 404 });
	},
};
