import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import {
  BOARD_MULTIPLIERS,
  SAMPLE_RACK,
  TILE_VALUES,
  cloneGrid,
  createEmptyGrid,
  createSampleGrid,
  type BoardGrid,
  type PlacedTile,
  type SolvedMove,
} from '../scrabble/engine';
import type { WorkerRequest, WorkerResponse } from '../scrabble/worker';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function multiplierMeta(value: number): { kind: string; label: string } {
  if (value === -3) return { kind: 'tw', label: '3W' };
  if (value === -2) return { kind: 'dw', label: '2W' };
  if (value === 3) return { kind: 'tl', label: '3L' };
  if (value === 2) return { kind: 'dl', label: '2L' };
  return { kind: 'plain', label: '' };
}

export function ScrabbleSolver() {
  const [grid, setGrid] = useState<BoardGrid>(() => createSampleGrid());
  const [rack, setRack] = useState<string[]>(() => [...SAMPLE_RACK]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [top5, setTop5] = useState<SolvedMove[]>([]);
  const [totalMoves, setTotalMoves] = useState(0);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [applied, setApplied] = useState(false);
  const [appliedTiles, setAppliedTiles] = useState<PlacedTile[]>([]);
  const [snapshot, setSnapshot] = useState<{ grid: BoardGrid; rack: string[] } | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [selectedCell, setSelectedCell] = useState<[number, number] | null>(null);
  const [selectedRack, setSelectedRack] = useState<number | null>(null);
  const [blankTarget, setBlankTarget] = useState<[number, number] | null>(null);
  const [statusNote, setStatusNote] = useState('loading 279,496-word dictionary…');

  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);
  const boardCellRefs = useRef<(HTMLButtonElement | null)[][]>(
    Array.from({ length: 15 }, () => Array<HTMLButtonElement | null>(15).fill(null)),
  );
  const rackSlotRefs = useRef<(HTMLButtonElement | null)[]>(Array<HTMLButtonElement | null>(7).fill(null));

  useEffect(() => {
    const worker = new Worker(new URL('../scrabble/worker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    const onMessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.type === 'ready') {
        setReady(true);
        setStatusNote('press solve to calculate moves.');
      } else if (msg.type === 'error') {
        setBusy(false);
        setErrors([msg.message]);
        setStatusNote('could not load dictionary.');
      } else if (msg.type === 'result') {
        if (msg.id !== reqIdRef.current) return;
        setBusy(false);
        setErrors(msg.errors);
        setTop5(msg.top5);
        setTotalMoves(msg.totalMoves);
        setElapsedMs(msg.elapsedMs);
        if (msg.errors.length > 0) {
          setStatusNote('fix the position above to solve.');
        } else if (msg.top5.length > 0) {
          setStatusNote('hover a move to preview, or click to apply it.');
        } else {
          setStatusNote('no legal moves found for this position.');
        }
      }
    };

    worker.addEventListener('message', onMessage);
    return () => {
      worker.removeEventListener('message', onMessage);
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const clearSolutions = useCallback((note = 'position changed — press solve to calculate moves.') => {
    reqIdRef.current++;
    setBusy(false);
    setErrors([]);
    setTop5([]);
    setTotalMoves(0);
    setElapsedMs(null);
    setHoveredIndex(null);
    setStatusNote(note);
  }, []);

  const runSolve = useCallback(
    (nextGrid: BoardGrid, nextRack: string[]) => {
      const worker = workerRef.current;
      if (!worker || !ready) return;
      const hasRack = nextRack.some((t) => t.trim().length > 0);
      if (!hasRack) {
        clearSolutions('enter at least one tile on the rack.');
        return;
      }
      const id = ++reqIdRef.current;
      setBusy(true);
      const payload: WorkerRequest = { type: 'solve', id, grid: nextGrid, rack: nextRack };
      worker.postMessage(payload);
    },
    [ready, clearSolutions],
  );

  const previewMove = hoveredIndex !== null && !applied ? top5[hoveredIndex] ?? null : null;

  const previewMap = useMemo(() => {
    const map = new Map<string, PlacedTile>();
    if (previewMove) {
      for (const tile of previewMove.placed) {
        map.set(`${tile.row},${tile.col}`, tile);
      }
    }
    return map;
  }, [previewMove]);

  const appliedSet = useMemo(() => {
    const set = new Set<string>();
    for (const tile of appliedTiles) {
      set.add(`${tile.row},${tile.col}`);
    }
    return set;
  }, [appliedTiles]);

  const focusCell = (row: number, col: number) => {
    const r = Math.max(0, Math.min(14, row));
    const c = Math.max(0, Math.min(14, col));
    setSelectedCell([r, c]);
    setSelectedRack(null);
    boardCellRefs.current[r]?.[c]?.focus();
  };

  const focusRackSlot = (index: number) => {
    const i = Math.max(0, Math.min(6, index));
    setSelectedRack(i);
    setSelectedCell(null);
    rackSlotRefs.current[i]?.focus();
  };

  const setBoardCell = (row: number, col: number, letter: string, isBlank = false) => {
    if (applied) return;
    setGrid((prev) => {
      const next = cloneGrid(prev);
      next[row][col] = letter ? { letter, isBlank } : null;
      return next;
    });
    clearSolutions();
  };

  const setRackSlot = (index: number, value: string) => {
    if (applied) return;
    setRack((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
    clearSolutions();
  };

  const handleCellKeyDown = (row: number, col: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (key === 'ArrowRight') {
      event.preventDefault();
      focusCell(row, col + 1);
      return;
    }
    if (key === 'ArrowLeft') {
      event.preventDefault();
      focusCell(row, col - 1);
      return;
    }
    if (key === 'ArrowDown') {
      event.preventDefault();
      focusCell(row + 1, col);
      return;
    }
    if (key === 'ArrowUp') {
      event.preventDefault();
      focusCell(row - 1, col);
      return;
    }
    if (applied) return;
    if (key === 'Backspace' || key === 'Delete') {
      event.preventDefault();
      if (grid[row][col]) {
        setBoardCell(row, col, '');
      } else if (key === 'Backspace' && col > 0) {
        setBoardCell(row, col - 1, '');
        focusCell(row, col - 1);
      }
      return;
    }
    if (key === '?') {
      event.preventDefault();
      setBlankTarget([row, col]);
      return;
    }
    if (/^[a-zA-Z]$/.test(key)) {
      event.preventDefault();
      setBoardCell(row, col, key.toUpperCase(), false);
      if (col < 14) focusCell(row, col + 1);
    }
  };

  const handleRackKeyDown = (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (key === 'ArrowRight') {
      event.preventDefault();
      focusRackSlot(index + 1);
      return;
    }
    if (key === 'ArrowLeft') {
      event.preventDefault();
      focusRackSlot(index - 1);
      return;
    }
    if (applied) return;
    if (key === 'Backspace' || key === 'Delete') {
      event.preventDefault();
      if (rack[index]) {
        setRackSlot(index, '');
      } else if (key === 'Backspace' && index > 0) {
        setRackSlot(index - 1, '');
        focusRackSlot(index - 1);
      }
      return;
    }
    if (/^[a-zA-Z?]$/.test(key)) {
      event.preventDefault();
      setRackSlot(index, key.toUpperCase());
      if (index < 6) focusRackSlot(index + 1);
    }
  };

  const applyMove = (move: SolvedMove) => {
    if (applied) return;
    const preGrid = cloneGrid(grid);
    const preRack = [...rack];
    const nextGrid = cloneGrid(grid);
    const nextRack = [...rack];

    for (const tile of move.placed) {
      if (nextGrid[tile.row][tile.col]) return;
      const token = tile.isBlank ? '?' : tile.letter;
      const idx = nextRack.indexOf(token);
      if (idx === -1) return;
      nextRack[idx] = '';
      nextGrid[tile.row][tile.col] = { letter: tile.letter, isBlank: tile.isBlank };
    }

    setSnapshot({ grid: preGrid, rack: preRack });
    setGrid(nextGrid);
    setRack(nextRack);
    setApplied(true);
    setAppliedTiles(move.placed);
    setHoveredIndex(null);
    setBlankTarget(null);
    setStatusNote(`${move.word}: ${move.score} points. reset to try another move.`);
  };

  const handleReset = () => {
    if (!snapshot) return;
    setGrid(cloneGrid(snapshot.grid));
    setRack([...snapshot.rack]);
    setApplied(false);
    setAppliedTiles([]);
    setSnapshot(null);
    setHoveredIndex(null);
  };

  const handleExample = () => {
    setGrid(createSampleGrid());
    setRack([...SAMPLE_RACK]);
    setApplied(false);
    setAppliedTiles([]);
    setSnapshot(null);
    setBlankTarget(null);
    clearSolutions('press solve to calculate moves.');
  };

  const handleClear = () => {
    reqIdRef.current++;
    setGrid(createEmptyGrid());
    setRack(['', '', '', '', '', '', '']);
    setApplied(false);
    setAppliedTiles([]);
    setSnapshot(null);
    setHoveredIndex(null);
    setBlankTarget(null);
    setErrors([]);
    setTop5([]);
    setTotalMoves(0);
    setElapsedMs(null);
    setBusy(false);
    setStatusNote('board cleared — enter a position and rack tiles.');
  };

  const hasRackTiles = rack.some((t) => t.trim().length > 0);

  return (
    <div className="scrabble-widget" aria-label="Interactive Scrabble solver">
      <div className="scrabble-stage">
        <div className="scrabble-board-column">
          <div
            className="scrabble-board"
            role="grid"
            aria-label="15 by 15 Scrabble board"
            data-locked={applied || undefined}
          >
            {grid.map((row, r) =>
              row.map((cell, c) => {
                const key = `${r},${c}`;
                const previewTile = previewMap.get(key);
                const isApplied = appliedSet.has(key);
                const isSelected = selectedCell?.[0] === r && selectedCell?.[1] === c;
                const { kind, label } = multiplierMeta(BOARD_MULTIPLIERS[r][c]);
                const shown = cell ?? previewTile ?? null;
                const score = shown ? (shown.isBlank ? 0 : TILE_VALUES[shown.letter] ?? 0) : 0;
                const isCenter = r === 7 && c === 7;

                return (
                  <button
                    key={key}
                    ref={(el) => {
                      boardCellRefs.current[r][c] = el;
                    }}
                    type="button"
                    role="gridcell"
                    className="scrabble-cell"
                    data-mult={kind}
                    data-center={isCenter || undefined}
                    data-filled={Boolean(cell) || undefined}
                    data-preview={Boolean(!cell && previewTile) || undefined}
                    data-applied={isApplied || undefined}
                    data-blank={shown?.isBlank || undefined}
                    data-selected={isSelected || undefined}
                    aria-label={`Row ${r + 1} column ${c + 1}${shown ? `, ${shown.letter}${shown.isBlank ? ' blank' : ''}` : label ? `, ${label}` : ', empty'}`}
                    onClick={() => {
                      setSelectedCell([r, c]);
                      setSelectedRack(null);
                      setBlankTarget(null);
                    }}
                    onKeyDown={(event) => handleCellKeyDown(r, c, event)}
                  >
                    {shown ? (
                      <>
                        <span className="scrabble-letter">{shown.letter}</span>
                        <span className="scrabble-points">{score}</span>
                      </>
                    ) : (
                      <span className="scrabble-mult">{isCenter ? '★' : label}</span>
                    )}
                  </button>
                );
              }),
            )}
          </div>

          {blankTarget && (
            <div className="scrabble-blank-picker" role="dialog" aria-label="Choose letter for blank tile">
              <span className="scrabble-blank-label">
                blank at r{blankTarget[0] + 1}·c{blankTarget[1] + 1}:
              </span>
              <div className="scrabble-blank-grid">
                {ALPHABET.map((letter) => (
                  <button
                    key={letter}
                    type="button"
                    className="scrabble-blank-key"
                    onClick={() => {
                      const [br, bc] = blankTarget;
                      setBoardCell(br, bc, letter, true);
                      setBlankTarget(null);
                      focusCell(br, bc);
                    }}
                  >
                    {letter}
                  </button>
                ))}
                <button
                  type="button"
                  className="scrabble-blank-cancel"
                  onClick={() => setBlankTarget(null)}
                >
                  cancel
                </button>
              </div>
            </div>
          )}

          <div className="scrabble-rack-wrap">
            <span className="scrabble-rack-label">tile rack</span>
            <div className="scrabble-rack" role="group" aria-label="7-tile rack">
              {rack.map((tile, index) => {
                const value = tile ? TILE_VALUES[tile] ?? 0 : 0;
                const isSelected = selectedRack === index;
                return (
                  <button
                    key={index}
                    ref={(el) => {
                      rackSlotRefs.current[index] = el;
                    }}
                    type="button"
                    className="scrabble-rack-tile"
                    data-filled={Boolean(tile) || undefined}
                    data-blank={tile === '?' || undefined}
                    data-selected={isSelected || undefined}
                    aria-label={`Rack slot ${index + 1}${tile ? `, ${tile}` : ', empty'}`}
                    onClick={() => {
                      setSelectedRack(index);
                      setSelectedCell(null);
                    }}
                    onKeyDown={(event) => handleRackKeyDown(index, event)}
                  >
                    {tile ? (
                      <>
                        <span className="scrabble-letter">{tile}</span>
                        <span className="scrabble-points">{value}</span>
                      </>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="scrabble-sidebar">
          <div className="scrabble-controls">
            <button
              type="button"
              className="scrabble-btn scrabble-btn--primary"
              disabled={!ready || busy || applied || !hasRackTiles}
              onClick={() => runSolve(grid, rack)}
            >
              {busy ? 'solving…' : 'solve'}
            </button>
            <button
              type="button"
              className="scrabble-btn"
              disabled={!applied || busy}
              onClick={handleReset}
            >
              reset
            </button>
            <button
              type="button"
              className="scrabble-btn"
              disabled={busy}
              onClick={handleExample}
            >
              example
            </button>
            <button
              type="button"
              className="scrabble-btn"
              disabled={busy}
              onClick={handleClear}
            >
              clear
            </button>
          </div>

          <div className="scrabble-results-head">
            <span className="scrabble-results-title">top moves</span>
            {elapsedMs !== null && errors.length === 0 && (
              <span className="scrabble-meta">
                {elapsedMs} ms · {totalMoves.toLocaleString()} legal
              </span>
            )}
          </div>

          {errors.length > 0 ? (
            <ul className="scrabble-errors" role="alert">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          ) : (
            <ul className="scrabble-solutions" aria-label="Suggested moves">
              {top5.length > 0 ? (
                top5.map((move, index) => (
                  <li key={`${move.word}-${move.startRow}-${move.startCol}-${move.horizontal}-${index}`}>
                    <button
                      type="button"
                      className="scrabble-solution"
                      disabled={applied}
                      onMouseEnter={() => setHoveredIndex(index)}
                      onMouseLeave={() => setHoveredIndex(null)}
                      onFocus={() => setHoveredIndex(index)}
                      onBlur={() => setHoveredIndex(null)}
                      onClick={() => applyMove(move)}
                    >
                      <span className="scrabble-solution-word">{move.word}</span>
                      <span className="scrabble-solution-pos">
                        {move.horizontal ? '→' : '↓'} r{move.startRow + 1}·c{move.startCol + 1}
                      </span>
                      <span className="scrabble-solution-score">{move.score}</span>
                    </button>
                  </li>
                ))
              ) : (
                <li className="scrabble-empty">
                  {!ready
                    ? 'loading dictionary…'
                    : elapsedMs !== null
                      ? 'no legal moves found.'
                      : 'press solve to calculate moves.'}
                </li>
              )}
            </ul>
          )}

          {(top5.length > 0 || errors.length > 0 || busy) && (
            <p className="scrabble-status" role="status">
              {statusNote}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
