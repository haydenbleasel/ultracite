// Adapted from microsoft/vscode src/vs/editor/common/model/pieceTreeTextBuffer/pieceTreeBase.ts at commit 959031245ebb1fe077e0d512e1397c0ae82006e4
// (MIT; LICENSE.txt in this folder): https://github.com/microsoft/vscode/blob/959031245ebb1fe077e0d512e1397c0ae82006e4/src/vs/editor/common/model/pieceTreeTextBuffer/pieceTreeBase.ts#L127

export interface BufferCursor {
	/**
	 * Line number in current buffer
	 */
	line: number;
	/**
	 * Column number in current buffer
	 */
	column: number;
}

export class Piece {
	readonly bufferIndex: number;
	readonly start: BufferCursor;
	readonly end: BufferCursor;
	readonly length: number;
	readonly lineFeedCnt: number;

	constructor(bufferIndex: number, start: BufferCursor, end: BufferCursor, lineFeedCnt: number, length: number) {
		this.bufferIndex = bufferIndex;
		this.start = start;
		this.end = end;
		this.lineFeedCnt = lineFeedCnt;
		this.length = length;
	}
}

export class StringBuffer {
	buffer: string;
	lineStarts: Uint32Array | Uint16Array | number[];

	constructor(buffer: string, lineStarts: Uint32Array | Uint16Array | number[]) {
		this.buffer = buffer;
		this.lineStarts = lineStarts;
	}
}

export class TreeNode {
	left: TreeNode;
	right: TreeNode;

	// Piece
	piece: Piece;
	size_left: number; // size of the left subtree (not inorder)
	lf_left: number; // line feeds cnt in the left subtree (not in order)

	constructor(piece: Piece) {
		this.piece = piece;
		this.size_left = 0;
		this.lf_left = 0;
		this.left = this;
		this.right = this;
	}
}

export const SENTINEL: TreeNode = new TreeNode(null!);
