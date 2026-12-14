import * as fs from 'node:fs/promises';

export function fsExists(path: string): Promise<boolean> {
	return fs.access(path, fs.constants.F_OK).then(
		() => true,
		() => false,
	);
}
