export type BoardCell = {
  letter: string;
  isBlank: boolean;
} | null;

export type BoardGrid = BoardCell[][];

export type PlacedTile = {
  row: number;
  col: number;
  letter: string;
  isBlank: boolean;
};

export type SolvedMove = {
  word: string;
  score: number;
  horizontal: boolean;
  startRow: number;
  startCol: number;
  placed: PlacedTile[];
};

export type SolveOutput = {
  top5: SolvedMove[];
  totalMoves: number;
  elapsedMs: number;
};

export const TILE_VALUES: Record<string, number> = {
  A: 1,
  B: 3,
  C: 3,
  D: 2,
  E: 1,
  F: 4,
  G: 2,
  H: 4,
  I: 1,
  J: 8,
  K: 5,
  L: 1,
  M: 3,
  N: 1,
  O: 1,
  P: 3,
  Q: 10,
  R: 1,
  S: 1,
  T: 1,
  U: 1,
  V: 4,
  W: 4,
  X: 8,
  Y: 4,
  Z: 10,
  '?': 0,
  '': 0,
};

export const TILE_DISTRIBUTION: Record<string, number> = {
  A: 9,
  B: 2,
  C: 2,
  D: 4,
  E: 12,
  F: 2,
  G: 3,
  H: 2,
  I: 9,
  J: 1,
  K: 1,
  L: 4,
  M: 2,
  N: 6,
  O: 8,
  P: 2,
  Q: 1,
  R: 6,
  S: 4,
  T: 6,
  U: 4,
  V: 2,
  W: 2,
  X: 1,
  Y: 2,
  Z: 1,
  '?': 2,
};

// Negative numbers are word premiums; positive numbers are letter premiums.
export const BOARD_MULTIPLIERS: readonly (readonly number[])[] = [
  [-3, 1, 1, 2, 1, 1, 1, -3, 1, 1, 1, 2, 1, 1, -3],
  [1, -2, 1, 1, 1, 3, 1, 1, 1, 3, 1, 1, 1, -2, 1],
  [1, 1, -2, 1, 1, 1, 2, 1, 2, 1, 1, 1, -2, 1, 1],
  [2, 1, 1, -2, 1, 1, 1, 2, 1, 1, 1, -2, 1, 1, 2],
  [1, 1, 1, 1, -2, 1, 1, 1, 1, 1, -2, 1, 1, 1, 1],
  [1, 3, 1, 1, 1, 3, 1, 1, 1, 3, 1, 1, 1, 3, 1],
  [1, 1, 2, 1, 1, 1, 2, 1, 2, 1, 1, 1, 2, 1, 1],
  [-3, 1, 1, 2, 1, 1, 1, -2, 1, 1, 1, 2, 1, 1, -3],
  [1, 1, 2, 1, 1, 1, 2, 1, 2, 1, 1, 1, 2, 1, 1],
  [1, 3, 1, 1, 1, 3, 1, 1, 1, 3, 1, 1, 1, 3, 1],
  [1, 1, 1, 1, -2, 1, 1, 1, 1, 1, -2, 1, 1, 1, 1],
  [2, 1, 1, -2, 1, 1, 1, 2, 1, 1, 1, -2, 1, 1, 2],
  [1, 1, -2, 1, 1, 1, 2, 1, 2, 1, 1, 1, -2, 1, 1],
  [1, -2, 1, 1, 1, 3, 1, 1, 1, 3, 1, 1, 1, -2, 1],
  [-3, 1, 1, 2, 1, 1, 1, -3, 1, 1, 1, 2, 1, 1, -3],
];

export const SAMPLE_BOARD_ROWS: readonly string[] = [
  '              C',
  ' L            O',
  ' E      DUET  U',
  'FAME   QI  W  M',
  ' V ADJOIN HI  A',
  'GENTOO   WAGS R',
  'L    B  COZ L I',
  'U      ROSY URN',
  'E       D   G  ',
  '     BITES     ',
  ' RAINY  XI V   ',
  'TESTAE O N E D ',
  '       KNELT R ',
  '       E     O ',
  '       HA  PIPE',
];

export const SAMPLE_RACK: readonly string[] = ['R', 'I', 'F', '?', 'A', 'A', '?'];

export function createEmptyGrid(): BoardGrid {
  return Array.from({ length: 15 }, () => Array<BoardCell>(15).fill(null));
}

export function createSampleGrid(): BoardGrid {
  return SAMPLE_BOARD_ROWS.map((row) =>
    row.split('').map((ch) => (ch === ' ' ? null : { letter: ch, isBlank: false })),
  );
}

export function cloneGrid(grid: BoardGrid): BoardGrid {
  return grid.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

/**
 * Compact typed-array first-child / next-sibling Trie for fast in-memory lookup
 * of the 279,496-word Scrabble dictionary.
 */
export class FlatTrie {
  firstChild: Int32Array;
  nextSibling: Int32Array;
  charCode: Uint8Array;
  isWord: Uint8Array;
  nodeCount = 1;
  wordCount = 0;

  constructor(initialCapacity = 680_000) {
    this.firstChild = new Int32Array(initialCapacity).fill(-1);
    this.nextSibling = new Int32Array(initialCapacity).fill(-1);
    this.charCode = new Uint8Array(initialCapacity);
    this.isWord = new Uint8Array(initialCapacity);
  }

  private grow() {
    const nextCap = this.firstChild.length * 2;
    const fc = new Int32Array(nextCap).fill(-1);
    fc.set(this.firstChild);
    this.firstChild = fc;

    const ns = new Int32Array(nextCap).fill(-1);
    ns.set(this.nextSibling);
    this.nextSibling = ns;

    const cc = new Uint8Array(nextCap);
    cc.set(this.charCode);
    this.charCode = cc;

    const iw = new Uint8Array(nextCap);
    iw.set(this.isWord);
    this.isWord = iw;
  }

  insert(raw: string) {
    const word = raw.trim().toUpperCase();
    if (!word) return;
    let node = 0;
    for (let i = 0; i < word.length; i++) {
      const code = word.charCodeAt(i);
      if (code < 65 || code > 90) return;
      let child = this.firstChild[node];
      let found = -1;
      while (child !== -1) {
        if (this.charCode[child] === code) {
          found = child;
          break;
        }
        child = this.nextSibling[child];
      }
      if (found === -1) {
        if (this.nodeCount >= this.firstChild.length) this.grow();
        found = this.nodeCount++;
        this.charCode[found] = code;
        this.nextSibling[found] = this.firstChild[node];
        this.firstChild[node] = found;
      }
      node = found;
    }
    if (!this.isWord[node]) {
      this.isWord[node] = 1;
      this.wordCount++;
    }
  }

  static fromText(text: string): FlatTrie {
    const trie = new FlatTrie();
    let start = 0;
    const len = text.length;
    for (let i = 0; i <= len; i++) {
      if (i === len || text.charCodeAt(i) === 10) {
        const line = text.slice(start, i);
        if (line.length > 0) trie.insert(line);
        start = i + 1;
      }
    }
    return trie;
  }

  findChild(node: number, code: number): number {
    let child = this.firstChild[node];
    while (child !== -1) {
      if (this.charCode[child] === code) return child;
      child = this.nextSibling[child];
    }
    return -1;
  }

  isValidWord(word: string): boolean {
    let node = 0;
    const upper = word.toUpperCase();
    for (let i = 0; i < upper.length; i++) {
      node = this.findChild(node, upper.charCodeAt(i));
      if (node === -1) return false;
    }
    return this.isWord[node] === 1;
  }
}

function letterAt(cell: BoardCell): string {
  return cell ? cell.letter : '';
}

function letterValueAt(cell: BoardCell): number {
  if (!cell || cell.isBlank) return 0;
  return TILE_VALUES[cell.letter] ?? 0;
}

function extractRuns(grid: BoardGrid): string[] {
  const words: string[] = [];
  for (let r = 0; r < 15; r++) {
    let current = '';
    for (let c = 0; c < 15; c++) {
      const ch = letterAt(grid[r][c]);
      if (ch) {
        current += ch;
      } else {
        if (current.length > 1) words.push(current);
        current = '';
      }
    }
    if (current.length > 1) words.push(current);
  }
  return words;
}

function transposeGrid(grid: BoardGrid): BoardGrid {
  return Array.from({ length: 15 }, (_, c) =>
    Array.from({ length: 15 }, (_, r) => grid[r][c]),
  );
}

export function validatePosition(
  grid: BoardGrid,
  rack: readonly string[],
  trie: FlatTrie,
): string[] {
  const errors: string[] = [];
  const words = [...extractRuns(grid), ...extractRuns(transposeGrid(grid))];
  const seenInvalid = new Set<string>();
  for (const word of words) {
    if (!trie.isValidWord(word) && !seenInvalid.has(word)) {
      seenInvalid.add(word);
      errors.push(`Invalid word: ${word}`);
    }
  }

  const used: Record<string, number> = {};
  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      const cell = grid[r][c];
      if (!cell) continue;
      const key = cell.isBlank ? '?' : cell.letter;
      used[key] = (used[key] ?? 0) + 1;
    }
  }

  const rackTiles = rack.map((item) => item.trim().toUpperCase()).filter(Boolean);
  if (rackTiles.length === 0) {
    errors.push('Enter at least one rack tile.');
  } else if (rackTiles.length > 7) {
    errors.push('The rack can contain at most seven tiles.');
  }
  for (const token of rackTiles) {
    if (!(token in TILE_DISTRIBUTION)) {
      errors.push('Rack tiles must be A-Z or ?.');
    } else {
      used[token] = (used[token] ?? 0) + 1;
    }
  }

  for (const letter of Object.keys(used).sort()) {
    const limit = TILE_DISTRIBUTION[letter] ?? 0;
    if (used[letter] > limit) {
      errors.push(`Too many ${letter} tiles: ${used[letter]} used; ${limit} available.`);
    }
  }

  return errors;
}

const ALL_LETTERS_MASK = (1 << 26) - 1;

function computeCrossChecks(board: BoardGrid, trie: FlatTrie): Int32Array[] {
  const checks = Array.from({ length: 15 }, () => new Int32Array(15));
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 15; col++) {
      if (letterAt(board[row][col])) continue;
      let prefix = '';
      for (let r = row - 1; r >= 0 && letterAt(board[r][col]); r--) {
        prefix = letterAt(board[r][col]) + prefix;
      }
      let suffix = '';
      for (let r = row + 1; r < 15 && letterAt(board[r][col]); r++) {
        suffix += letterAt(board[r][col]);
      }
      if (!prefix && !suffix) {
        checks[row][col] = ALL_LETTERS_MASK;
        continue;
      }
      let mask = 0;
      for (let bit = 0; bit < 26; bit++) {
        const ch = String.fromCharCode(65 + bit);
        if (trie.isValidWord(prefix + ch + suffix)) {
          mask |= 1 << bit;
        }
      }
      checks[row][col] = mask;
    }
  }
  return checks;
}

function computeAnchorSquares(board: BoardGrid): { anchors: Set<number>; isAnchor: Uint8Array } {
  const anchors = new Set<number>();
  const isAnchor = new Uint8Array(225);
  let occupied = false;
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 15; col++) {
      if (letterAt(board[row][col])) {
        occupied = true;
        continue;
      }
      if (
        (row > 0 && letterAt(board[row - 1][col])) ||
        (row < 14 && letterAt(board[row + 1][col])) ||
        (col > 0 && letterAt(board[row][col - 1])) ||
        (col < 14 && letterAt(board[row][col + 1]))
      ) {
        const key = row * 15 + col;
        anchors.add(key);
        isAnchor[key] = 1;
      }
    }
  }
  if (!occupied) {
    const center = 7 * 15 + 7;
    anchors.add(center);
    isAnchor[center] = 1;
  }
  return { anchors, isAnchor };
}

function computeLimits(
  board: BoardGrid,
  anchors: Set<number>,
  maxLimit: number,
): Map<number, number> {
  const limits = new Map<number, number>();
  for (const key of anchors) {
    const row = Math.floor(key / 15);
    const col = key % 15;
    let remaining = maxLimit - 1;
    let left = col - 1;
    let distance = 0;
    while (left >= 0) {
      if (!letterAt(board[row][left])) {
        if (remaining === 0) break;
        remaining--;
      }
      distance++;
      left--;
    }
    limits.set(key, distance);
  }
  return limits;
}

export function solvePosition(
  grid: BoardGrid,
  rackInput: readonly string[],
  trie: FlatTrie,
): SolveOutput {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const rack = rackInput.map((item) => item.trim().toUpperCase()).filter(Boolean);
  if (rack.length === 0 || rack.length > 7) {
    return { top5: [], totalMoves: 0, elapsedMs: 0 };
  }

  const seenMoves = new Set<string>();
  const moves: SolvedMove[] = [];

  const evaluate = (
    word: string,
    startRow: number,
    startCol: number,
    horizontal: boolean,
    board: BoardGrid,
    placed: PlacedTile[],
  ) => {
    if (placed.length === 0) return;

    const sorted = [...placed].sort(
      (a, b) => a.row - b.row || a.col - b.col || a.letter.localeCompare(b.letter),
    );
    const key = sorted
      .map((t) => `${t.row},${t.col},${t.letter},${t.isBlank ? 1 : 0}`)
      .join(';');
    if (seenMoves.has(key)) return;
    seenMoves.add(key);

    const newByCol = new Map<number, PlacedTile>();
    for (const t of placed) {
      const colCoord = horizontal ? t.col : t.row;
      newByCol.set(colCoord, t);
    }

    let score = 0;
    let crossScore = 0;
    let wordMultiplier = 1;

    for (let offset = 0; offset < word.length; offset++) {
      const column = startCol + offset;
      const tile = newByCol.get(column);
      if (!tile) {
        score += letterValueAt(board[startRow][column]);
        continue;
      }

      const rawMult = BOARD_MULTIPLIERS[tile.row][tile.col];
      const letterMult = rawMult > 0 ? rawMult : 1;
      const tileWordMult = rawMult < 0 ? -rawMult : 1;
      const baseVal = tile.isBlank ? 0 : (TILE_VALUES[tile.letter] ?? 0);
      const tileLetterScore = baseVal * letterMult;

      score += tileLetterScore;
      wordMultiplier *= tileWordMult;

      let perpScore = 0;
      let perpLen = 1;
      for (const step of [-1, 1]) {
        let r = startRow + step;
        while (r >= 0 && r < 15 && letterAt(board[r][column])) {
          perpScore += letterValueAt(board[r][column]);
          perpLen++;
          r += step;
        }
      }
      if (perpLen > 1) {
        crossScore += (perpScore + tileLetterScore) * tileWordMult;
      }
    }

    let total = score * wordMultiplier + crossScore;
    if (placed.length === 7) total += 50;

    moves.push({
      word,
      score: total,
      horizontal,
      startRow: horizontal ? startRow : startCol,
      startCol: horizontal ? startCol : startRow,
      placed: placed.map((t) => ({ ...t })),
    });
  };

  const generateMoves = (board: BoardGrid, horizontal: boolean) => {
    const crossChecks = computeCrossChecks(board, trie);
    const { anchors, isAnchor } = computeAnchorSquares(board);
    const limits = computeLimits(board, anchors, rack.length);
    const searchedStarts = new Uint8Array(225);

    const extendRight = (
      partial: string,
      node: number,
      rowNum: number,
      colNum: number,
      startRow: number,
      startCol: number,
      placed: PlacedTile[],
      connected: boolean,
    ) => {
      if (trie.isWord[node] === 1 && partial.length >= 2 && placed.length > 0 && connected) {
        if (colNum > 14 || !letterAt(board[rowNum][colNum])) {
          evaluate(partial, startRow, startCol, horizontal, board, placed);
        }
      }
      if (colNum > 14) return;

      const existing = board[rowNum][colNum];
      if (!existing) {
        const mask = crossChecks[rowNum][colNum];
        let child = trie.firstChild[node];
        while (child !== -1) {
          const code = trie.charCode[child];
          const bit = code - 65;
          if ((mask & (1 << bit)) !== 0) {
            const ch = String.fromCharCode(code);
            for (const rackToken of [ch, '?']) {
              const idx = rack.indexOf(rackToken);
              if (idx === -1) continue;
              rack.splice(idx, 1);
              const r = horizontal ? rowNum : colNum;
              const c = horizontal ? colNum : rowNum;
              placed.push({ row: r, col: c, letter: ch, isBlank: rackToken === '?' });
              extendRight(
                partial + ch,
                child,
                rowNum,
                colNum + 1,
                startRow,
                startCol,
                placed,
                connected || isAnchor[rowNum * 15 + colNum] === 1,
              );
              placed.pop();
              rack.splice(idx, 0, rackToken);
            }
          }
          child = trie.nextSibling[child];
        }
      } else {
        const code = existing.letter.charCodeAt(0);
        const nextNode = trie.findChild(node, code);
        if (nextNode !== -1) {
          extendRight(
            partial + existing.letter,
            nextNode,
            rowNum,
            colNum + 1,
            startRow,
            startCol,
            placed,
            true,
          );
        }
      }
    };

    const leftPart = (row: number, col: number, limit: number) => {
      const idx = row * 15 + col;
      if ((col === 0 || !letterAt(board[row][col - 1])) && searchedStarts[idx] === 0) {
        searchedStarts[idx] = 1;
        extendRight('', 0, row, col, row, col, [], false);
      }
      if (limit > 0 && col > 0) {
        leftPart(row, col - 1, limit - 1);
      }
    };

    const sortedAnchors = [...anchors].sort((a, b) => a - b);
    for (const key of sortedAnchors) {
      const row = Math.floor(key / 15);
      const col = key % 15;
      leftPart(row, col, limits.get(key) ?? 0);
    }
  };

  generateMoves(grid, true);
  generateMoves(transposeGrid(grid), false);

  moves.sort((a, b) => b.score - a.score);
  const finished = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    top5: moves.slice(0, 5),
    totalMoves: moves.length,
    elapsedMs: Math.max(0, Math.round(finished - started)),
  };
}
