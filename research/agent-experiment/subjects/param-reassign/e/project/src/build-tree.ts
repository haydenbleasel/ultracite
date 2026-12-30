import { createLineStartsFast } from "./line-starts";
import { PieceTree } from "./piece-tree";
import { Piece, SENTINEL, StringBuffer, TreeNode } from "./tree-node";

function link(pieces: Piece[]): TreeNode {
  if (pieces.length === 0) {
    return SENTINEL;
  }
  const middle = Math.floor(pieces.length / 2);
  const before = pieces.slice(0, middle);
  const node = new TreeNode(pieces[middle]);
  node.left = link(before);
  node.right = link(pieces.slice(middle + 1));
  for (const piece of before) {
    node.size_left += piece.length;
    node.lf_left += piece.lineFeedCnt;
  }
  return node;
}

/** A balanced tree with one piece for each chunk of the text. */
export function buildTree(chunks: string[]): PieceTree {
  const buffers = chunks
    .filter((chunk) => chunk.length > 0)
    .map((chunk) => new StringBuffer(chunk, createLineStartsFast(chunk)));
  const pieces = buffers.map(({ buffer, lineStarts }, index) => {
    const lastLine = lineStarts.length - 1;
    return new Piece(
      index,
      { line: 0, column: 0 },
      { line: lastLine, column: buffer.length - lineStarts[lastLine] },
      lastLine,
      buffer.length
    );
  });
  return new PieceTree(link(pieces), buffers);
}
