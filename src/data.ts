export const profile = {
  name: 'Abdullah Ehsan',
  // Bio paragraph pieces; {waterloo}, {nexaquanta}, {gpt2}, {agents} and {rag} become interactive elements on the homepage.
  bio: [
    "i’m abdullah, a computer science student at {waterloo}. lately i’ve been writing a {gpt2}.",
    "before that, i was a software engineering intern at {nexaquanta}, building {agents} and {rag} systems.",
  ],
  email: 'a2ehsan@uwaterloo.ca',
  github: 'https://github.com/aehsan275',
  linkedin: 'https://www.linkedin.com/in/abdullah-ehsan-960425399/',
  x: 'https://x.com/abdullahehsn',
};

const scrabbleScreenshot = {
  image: '/projects/scrabble/solver.jpg',
  imageSize: { width: 1128, height: 954 },
  imageKind: 'screenshot',
} as const;

export const projects = [
  {
    id: 'gpt2-rkt',
    title: 'gpt-2 in racket λ',
    preview: {
      image: '/projects/gpt2-rkt/recorded-run.png',
      imageSize: { width: 712, height: 722 },
    },
    description: 'a gpt-2 small inference engine in pure racket, built with',
    descriptionLink: { label: 'amaar', href: 'https://amaarsy.com/' },
    tech: ['racket', 'transformers', 'futures'],
    note: '',
    repository: 'https://github.com/amaarsyed/gpt2-rkt',
    href: 'https://gpt2-rkt.vercel.app/?from=abdullah',
  },
  {
    id: 'scrabble-solver',
    preview: scrabbleScreenshot,
    details: [] as readonly string[],
    writeup: {
      subtitle: '',
      sections: [
        {
          id: 'the-project',
          label: 'the project',
          title: 'the project',
          paragraphs: [
            'i built this python scrabble solver for a school project. it searches a dictionary of 279,496 words and shows the five highest-scoring moves it finds. the tricky part was getting a move to fit the board in both directions: every new tile can change a word across and a word down.',
            "while looking on google, i found andrew appel and guy jacobson's 1988 paper, the world's fastest scrabble program, and decided to try building a solver using its approach. i expected the paper to be difficult to read, so i was surprised by how much i understood. it introduced me to tries and recursive backtracking.",
          ],
        },
        {
          id: 'try-it',
          label: 'try it',
          title: 'try it',
          paragraphs: [],
          interactive: 'scrabble-solver' as const,
        },
        {
          id: 'finding-moves',
          label: 'finding moves',
          title: 'finding moves that fit',
          paragraphs: [
            'instead of checking the whole dictionary against every square, the solver starts around empty squares next to existing tiles, called anchors. on an empty board it uses the centre square. for each anchor, it considers possible starting squares to its left, limited by the board edge and the number of rack tiles available.',
            'cross-checking was the part that fried my brain. a tile placed in a horizontal word can form a vertical word too. before searching, the program scans above and below each empty square and stores the letters that would make a valid crossing word. if there are no vertical neighbours, the set contains every letter. i had to be careful about the order of letters above and below the square; the scan above the square runs backwards, so i reverse those letters before checking the dictionary.',
          ],
        },
        {
          id: 'placement-bug',
          label: 'the bug',
          title: 'when a word ended up in the wrong place',
          paragraphs: [
            'one of the harder bugs was that the solver found words but put them in invalid positions. on an earlier version of the board above, it reported BOCAGE even though the placement overlapped existing letters. after an attempted fix, the debug output showed column numbers from -8 down to -13. python allows negative list indices, so an incorrect coordinate could point back into the board instead of immediately failing.',
            "the search built part of a word before the anchor, but the position used to place the finished word didn't consistently account for where that part started. i changed the search to consider starting squares explicitly and keep the coordinates of newly placed tiles. it checks board boundaries while searching and swaps coordinates back when recording vertical moves. keeping the new tiles separate also helps the scoring code avoid reusing premiums under existing tiles.",
          ],
        },
        {
          id: 'building-scoring',
          label: 'search and scoring',
          title: 'building and scoring a word',
          paragraphs: [
            "i load the word list into a trie. each node has a python dictionary mapping letters to child nodes and a boolean marking whether a word ends there. during the search, if there is no child for the next letter, that branch stops. the paper also describes compressing a trie into a directed acyclic word graph, or dawg; i kept the trie and didn't implement the compression.",
            'from a starting square, the solver works to the right through the trie. a letter placed on an empty square must be available on the rack and allowed by that square’s cross-check. the search removes the tile, explores the continuation, then puts it back before trying another letter. a blank can stand for a needed letter and scores zero. when it reaches a tile already on the board, it follows that letter without taking one from the rack. vertical moves use the same search on a transposed board.',
            "the solver scores the main word and any crossing words, applies letter and word multipliers to new tiles, and adds 50 points for using all seven rack tiles. it ranks by immediate score; it doesn't evaluate the remaining rack or future turns.",
          ],
        },
        {
          id: 'checking-results',
          label: 'checking',
          title: 'checking the result',
          paragraphs: [
            'i checked positions in the interface, including selecting a suggestion and resetting the board and rack. the program validates existing board words and tile counts before solving. the screenshot uses a position based on OdKUq.png with two tiles removed so a full rack fits the tile distribution. selecting the top result placed seven highlighted tiles and cleared the rack; the two S tiles came from blanks and scored zero.',
            "the benchmark times nine solves on fixed-seed random positions with zero, two, or four moves on the board, including blank-tile racks. on one run on this computer, the average was 0.1665 seconds, the median was 0.0780 seconds, and the slowest was 0.3688 seconds. the timer excludes dictionary loading, position generation, and the interface. this is a small speed measurement, not a comparison against the paper's timings or proof that every generated move is legal; the benchmark positions themselves are built with the same solver.",
          ],
        },
      ],
    },
    title: 'scrabble solver',
    summary: 'finds and ranks legal moves from your board and rack.',
    description: 'reproducing appel and jacobson’s 1988',
    descriptionLink: {
      label: 'paper',
      href: 'https://users.cs.northwestern.edu/~robby/uc-courses/22001-2008-winter/worlds-fastest-scrabble-appel-jacobson.pdf',
    },
    detail:
      'uses anchor squares, cross-checks and trie search to prune invalid moves. a tkinter board lets you enter a rack, try positions and inspect the results.',
    tech: ['python', 'tkinter', 'trie'],
    note: '',
    repository: 'https://github.com/aehsan275/scrabblesolver',
  },
] as const;
export type Project = (typeof projects)[number];
export const localProjects = projects.filter(
  (project): project is Exclude<Project, { href: string }> => !('href' in project),
);

export const thoughts = [
  {
    id: 'why-success-feels-average',
    title: 'why success feels average',
    summary: 'you get there, and somehow the distance was the only part that felt real.',
    details: [
      "its kinda crazy how quickly everything u once wanted just becomes normal. like a few months ago i would've done anything to be where i am rn, and now that im actually here, its js another part of everyday life. things that once seemed so far away barely even feel like achievements anymore, because the moment u get somewhere, ur idea of what counts as impressive changes.",
      "and i think thats one of the weirdest things abt ambition. every time u reach a goal, the goalposts move. u meet people doing things u didn't even know were possible, realize how much more there is to learn, and suddenly the things u used to be proud of seem pretty ordinary. not necessarily because they matter any less, but because ur perspective has changed.",
      "and maybe thats just how growth works. the version of u that once dreamed of being here probably wouldn't even recognize what u consider normal now. but its interesting how we spend so much time thinking abt where we're going that we rarely realize how far we've already come.",
    ],
  },
] as const;
