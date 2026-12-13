import { ImageResponse } from '@cf-wasm/og';
import { htmlToReact } from '@cf-wasm/og/html-to-react';

export default {
	async fetch(request: Request): Promise<Response> {
		const { pathname } = new URL(request.url);

		if (pathname === '/runtime') {
			return Response.json({ userAgent: navigator.userAgent });
		}

		if (pathname === '/svg' || pathname === '/png') {
			return new ImageResponse(htmlToReact('<div>Hello World!</div>'), {
				width: 300,
				height: 200,
				format: pathname === '/svg' ? 'svg' : 'png',
			});
		}

		return new Response('Not found', { status: 404 });
	},
};
