import { getQuickJSWASMModule } from '@cf-wasm/quickjs';

export default {
	async fetch(request: Request): Promise<Response> {
		const { pathname } = new URL(request.url);

		if (pathname === '/runtime') {
			return Response.json({ userAgent: navigator.userAgent });
		}

		if (pathname === '/eval' && request.method === 'POST') {
			const QuickJS = await getQuickJSWASMModule();

			return Response.json(QuickJS.evalCode(await request.text()));
		}

		return new Response('Not found', { status: 404 });
	},
};
