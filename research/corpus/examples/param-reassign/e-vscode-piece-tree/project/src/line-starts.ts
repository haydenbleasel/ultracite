// Adapted from microsoft/vscode src/vs/editor/common/model/pieceTreeTextBuffer/pieceTreeBase.ts at commit 959031245ebb1fe077e0d512e1397c0ae82006e4
// (MIT; LICENSE.txt in this folder): https://github.com/microsoft/vscode/blob/959031245ebb1fe077e0d512e1397c0ae82006e4/src/vs/editor/common/model/pieceTreeTextBuffer/pieceTreeBase.ts#L37

const LINE_FEED = 10;
const CARRIAGE_RETURN = 13;

function createUintArray(arr: number[]): Uint32Array | Uint16Array {
	let r;
	if (arr[arr.length - 1] < 65536) {
		r = new Uint16Array(arr.length);
	} else {
		r = new Uint32Array(arr.length);
	}
	r.set(arr, 0);
	return r;
}

export function createLineStartsFast(str: string): Uint32Array | Uint16Array {
	const r: number[] = [0];
	let rLength = 1;

	for (let i = 0, len = str.length; i < len; i++) {
		const chr = str.charCodeAt(i);

		if (chr === CARRIAGE_RETURN) {
			if (i + 1 < len && str.charCodeAt(i + 1) === LINE_FEED) {
				// \r\n... case
				r[rLength++] = i + 2;
				i++; // skip \n
			} else {
				// \r... case
				r[rLength++] = i + 1;
			}
		} else if (chr === LINE_FEED) {
			r[rLength++] = i + 1;
		}
	}
	return createUintArray(r);
}
