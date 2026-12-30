import { Position } from "./position";
import type { BufferCursor, StringBuffer, TreeNode } from "./tree-node";
import { SENTINEL } from "./tree-node";

/**
 * A text held as pieces of buffers, in a balanced tree. Each node knows how much text and how many
 * line feeds are in its left subtree.
 */
export class PieceTree {
  root: TreeNode;
  private readonly _buffers: StringBuffer[];

  constructor(root: TreeNode, buffers: StringBuffer[]) {
    this.root = root;
    this._buffers = buffers;
  }

  public getOffsetAt(lineNumber: number, column: number): number {
    let leftLen = 0; // inorder
    let skippedLineFeeds = 0;

    let x = this.root;

    while (x !== SENTINEL) {
      const subtreeLine = lineNumber - skippedLineFeeds;
      if (x.left !== SENTINEL && x.lf_left + 1 >= subtreeLine) {
        x = x.left;
      } else if (x.lf_left + x.piece.lineFeedCnt + 1 >= subtreeLine) {
        leftLen += x.size_left;
        // subtreeLine >= 2
        const accumualtedValInCurrentIndex = this.getAccumulatedValue(
          x,
          subtreeLine - x.lf_left - 2
        );
        return (leftLen += accumualtedValInCurrentIndex + column - 1);
      } else {
        skippedLineFeeds += x.lf_left + x.piece.lineFeedCnt;
        leftLen += x.size_left + x.piece.length;
        x = x.right;
      }
    }

    return leftLen;
  }

  public getPositionAt(offset: number): Position {
    const flooredOffset = Math.floor(offset);
    const normalizedOffset = Math.max(0, flooredOffset);

    let x = this.root;
    let lfCnt = 0;
    let skippedLength = 0;

    while (x !== SENTINEL) {
      const subtreeOffset = normalizedOffset - skippedLength;
      if (x.size_left !== 0 && x.size_left >= subtreeOffset) {
        x = x.left;
      } else if (x.size_left + x.piece.length >= subtreeOffset) {
        const out = this.getIndexOf(x, subtreeOffset - x.size_left);

        lfCnt += x.lf_left + out.index;

        if (out.index === 0) {
          const lineStartOffset = this.getOffsetAt(lfCnt + 1, 1);
          const column = normalizedOffset - lineStartOffset;
          return new Position(lfCnt + 1, column + 1);
        }

        return new Position(lfCnt + 1, out.remainder + 1);
      } else {
        const lengthThroughPiece = x.size_left + x.piece.length;
        lfCnt += x.lf_left + x.piece.lineFeedCnt;

        if (x.right === SENTINEL) {
          // last node
          const remainingOffset = subtreeOffset - lengthThroughPiece;
          const lineStartOffset = this.getOffsetAt(lfCnt + 1, 1);
          const column = normalizedOffset - remainingOffset - lineStartOffset;
          return new Position(lfCnt + 1, column + 1);
        }
        skippedLength += lengthThroughPiece;
        x = x.right;
      }
    }

    return new Position(1, 1);
  }

  // #region node operations
  private getIndexOf(
    node: TreeNode,
    accumulatedValue: number
  ): { index: number; remainder: number } {
    const { piece } = node;
    const pos = this.positionInBuffer(node, accumulatedValue);
    const lineCnt = pos.line - piece.start.line;

    if (
      this.offsetInBuffer(piece.bufferIndex, piece.end) -
        this.offsetInBuffer(piece.bufferIndex, piece.start) ===
      accumulatedValue
    ) {
      // we are checking the end of this node, so a CRLF check is necessary.
      const realLineCnt = this.getLineFeedCnt(
        node.piece.bufferIndex,
        piece.start,
        pos
      );
      if (realLineCnt !== lineCnt) {
        // aha yes, CRLF
        return { index: realLineCnt, remainder: 0 };
      }
    }

    return { index: lineCnt, remainder: pos.column };
  }

  private getAccumulatedValue(node: TreeNode, index: number) {
    if (index < 0) {
      return 0;
    }
    const { piece } = node;
    const { lineStarts } = this._buffers[piece.bufferIndex];
    const expectedLineStartIndex = piece.start.line + index + 1;
    if (expectedLineStartIndex > piece.end.line) {
      return (
        lineStarts[piece.end.line] +
        piece.end.column -
        lineStarts[piece.start.line] -
        piece.start.column
      );
    }
    return (
      lineStarts[expectedLineStartIndex] -
      lineStarts[piece.start.line] -
      piece.start.column
    );
  }

  private positionInBuffer(node: TreeNode, remainder: number): BufferCursor {
    const { piece } = node;
    const { bufferIndex } = node.piece;
    const { lineStarts } = this._buffers[bufferIndex];

    const startOffset = lineStarts[piece.start.line] + piece.start.column;

    const offset = startOffset + remainder;

    // binary search offset between startOffset and endOffset
    let low = piece.start.line;
    let high = piece.end.line;

    let mid: number = 0;
    let midStop: number = 0;
    let midStart: number = 0;

    while (low <= high) {
      mid = (low + (high - low) / 2) | 0;
      midStart = lineStarts[mid];

      if (mid === high) {
        break;
      }

      midStop = lineStarts[mid + 1];

      if (offset < midStart) {
        high = mid - 1;
      } else if (offset >= midStop) {
        low = mid + 1;
      } else {
        break;
      }
    }

    return {
      line: mid,
      column: offset - midStart,
    };
  }

  private getLineFeedCnt(
    bufferIndex: number,
    start: BufferCursor,
    end: BufferCursor
  ): number {
    // we don't need to worry about start: abc\r|\n, or abc|\r, or abc|\n, or abc|\r\n doesn't change the fact that, there is one line break after start.
    // now let's take care of end: abc\r|\n, if end is in between \r and \n, we need to add line feed count by 1
    if (end.column === 0) {
      return end.line - start.line;
    }

    const { lineStarts } = this._buffers[bufferIndex];
    if (end.line === lineStarts.length - 1) {
      // it means, there is no \n after end, otherwise, there will be one more lineStart.
      return end.line - start.line;
    }

    const nextLineStartOffset = lineStarts[end.line + 1];
    const endOffset = lineStarts[end.line] + end.column;
    if (nextLineStartOffset > endOffset + 1) {
      // there are more than 1 character after end, which means it can't be \n
      return end.line - start.line;
    }
    // endOffset + 1 === nextLineStartOffset
    // character at endOffset is \n, so we check the character before first
    // if character at endOffset is \r, end.column is 0 and we can't get here.
    const previousCharOffset = endOffset - 1; // end.column > 0 so it's okay.
    const { buffer } = this._buffers[bufferIndex];

    if (buffer.charCodeAt(previousCharOffset) === 13) {
      return end.line - start.line + 1;
    }
    return end.line - start.line;
  }

  private offsetInBuffer(bufferIndex: number, cursor: BufferCursor): number {
    const { lineStarts } = this._buffers[bufferIndex];
    return lineStarts[cursor.line] + cursor.column;
  }
}
