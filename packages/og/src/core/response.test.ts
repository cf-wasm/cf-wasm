import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from './render';
import { ImageResponse } from './response';

vi.mock('./render', () => ({ render: vi.fn() }));

/** Makes the render succeed with a svg, or fail with an error */
const mockRender = (result: string | Error) => {
	const as = async () => {
		if (result instanceof Error) {
			throw result;
		}
		return { image: result };
	};

	vi.mocked(render).mockReturnValue({
		asSvg: as,
		asPng: as,
	} as unknown as ReturnType<typeof render>);
};

afterEach(() => {
	vi.restoreAllMocks();
});

describe('new ImageResponse', () => {
	it('should stream the image', async () => {
		mockRender('<svg></svg>');
		const onError = vi.fn();

		const response = new ImageResponse(null, { format: 'svg', onError });

		expect(response.status).equals(200);
		expect(response.headers.get('Content-Type')).equals('image/svg+xml');
		expect(await response.text()).equals('<svg></svg>');
		expect(onError).not.toHaveBeenCalled();
	});

	it('should not include the pixels', async () => {
		mockRender('png');

		const response = new ImageResponse(null, {
			rasterOptions: { compression: 'best' },
		});
		await response.text();

		expect(render).toHaveBeenCalledWith(
			null,
			expect.objectContaining({
				rasterOptions: { compression: 'best', includePixels: false },
			}),
		);
	});

	it('should not accept `rasterOptions.includePixels`', () => {
		mockRender('png');

		// @ts-expect-error the pixels are not needed for a response
		new ImageResponse(null, { rasterOptions: { includePixels: true } });
	});

	it('should call `onError` when the image could not be rendered', async () => {
		const error = new Error('Render failed');
		mockRender(error);
		const consoleError = vi
			.spyOn(console, 'error')
			.mockImplementation(() => {});
		const onError = vi.fn();

		const response = new ImageResponse(null, { onError });

		expect(response.status).equals(200);
		await expect(response.arrayBuffer()).rejects.toThrow('Render failed');
		expect(onError).toHaveBeenCalledExactlyOnceWith(error);
		expect(consoleError).not.toHaveBeenCalled();
	});

	it('should log the error when `onError` is not provided', async () => {
		const error = new Error('Render failed');
		mockRender(error);
		const consoleError = vi
			.spyOn(console, 'error')
			.mockImplementation(() => {});

		const response = new ImageResponse(null);

		await expect(response.arrayBuffer()).rejects.toThrow('Render failed');
		expect(consoleError).toHaveBeenCalledOnce();
		expect(consoleError.mock.calls[0][1]).equals(error);
	});

	it('should error the body even if `onError` throws', async () => {
		mockRender(new Error('Render failed'));
		const consoleError = vi
			.spyOn(console, 'error')
			.mockImplementation(() => {});

		const response = new ImageResponse(null, {
			onError: () => {
				throw new Error('Handler failed');
			},
		});

		await expect(response.arrayBuffer()).rejects.toThrow('Render failed');
		expect(consoleError).toHaveBeenCalledOnce();
	});
});

describe('ImageResponse.async', () => {
	it('should throw when the image could not be rendered', async () => {
		mockRender(new Error('Render failed'));

		await expect(ImageResponse.async(null)).rejects.toThrow('Render failed');
	});
});
