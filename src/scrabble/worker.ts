import {
  FlatTrie,
  solvePosition,
  validatePosition,
  type BoardGrid,
  type SolvedMove,
} from './engine';

export type WorkerRequest = {
  type: 'solve';
  id: number;
  grid: BoardGrid;
  rack: string[];
};

export type WorkerResponse =
  | { type: 'ready'; wordCount: number }
  | { type: 'error'; message: string }
  | {
      type: 'result';
      id: number;
      errors: string[];
      top5: SolvedMove[];
      totalMoves: number;
      elapsedMs: number;
    };

const emit = (payload: WorkerResponse) => {
  (globalThis as unknown as { postMessage: (msg: WorkerResponse) => void }).postMessage(payload);
};

let triePromise: Promise<FlatTrie> | null = null;

function loadTrie(): Promise<FlatTrie> {
  if (!triePromise) {
    triePromise = fetch('/projects/scrabble/words.txt')
      .then((response) => {
        if (!response.ok) throw new Error(`Dictionary failed to load (${response.status}).`);
        return response.text();
      })
      .then((text) => FlatTrie.fromText(text));
  }
  return triePromise;
}

loadTrie().then(
  (trie) => emit({ type: 'ready', wordCount: trie.wordCount }),
  (err: unknown) =>
    emit({
      type: 'error',
      message: err instanceof Error ? err.message : 'Could not load dictionary.',
    }),
);

globalThis.addEventListener('message', (event: Event) => {
  const data = (event as MessageEvent<WorkerRequest>).data;
  if (!data || data.type !== 'solve') return;
  loadTrie().then(
    (trie) => {
      const errors = validatePosition(data.grid, data.rack, trie);
      if (errors.length > 0) {
        emit({ type: 'result', id: data.id, errors, top5: [], totalMoves: 0, elapsedMs: 0 });
        return;
      }
      const { top5, totalMoves, elapsedMs } = solvePosition(data.grid, data.rack, trie);
      emit({ type: 'result', id: data.id, errors: [], top5, totalMoves, elapsedMs });
    },
    (err: unknown) => {
      emit({
        type: 'result',
        id: data.id,
        errors: [err instanceof Error ? err.message : 'Could not solve position.'],
        top5: [],
        totalMoves: 0,
        elapsedMs: 0,
      });
    },
  );
});
