type PianoNote = {
  midi: number;
  name: string;
  label: string;
  key: string;
  after?: number;
};

export const notes: PianoNote[] = [
  { midi: 55, name: 'G↓', label: 'Låga G', key: 'Z' },
  { midi: 56, name: 'G♯', label: 'Låga giss', key: 'X', after: -2 },
  { midi: 57, name: 'A↓', label: 'Låga A', key: 'C' },
  { midi: 58, name: 'A♯', label: 'Låga aiss', key: 'V', after: -1 },
  { midi: 59, name: 'B↓', label: 'Låga B', key: 'B' },
  { midi: 60, name: 'C', label: 'Mitten-C', key: 'A' },
  { midi: 61, name: 'C♯', label: 'Ciss', key: 'W', after: 1 },
  { midi: 62, name: 'D', label: 'D', key: 'S' },
  { midi: 63, name: 'D♯', label: 'Diss', key: 'E', after: 2 },
  { midi: 64, name: 'E', label: 'E', key: 'D' },
  { midi: 65, name: 'F', label: 'F', key: 'F' },
  { midi: 66, name: 'F♯', label: 'Fiss', key: 'T', after: 4 },
  { midi: 67, name: 'G', label: 'G', key: 'G' },
  { midi: 68, name: 'G♯', label: 'Giss', key: 'Y', after: 5 },
  { midi: 69, name: 'A', label: 'A', key: 'H' },
  { midi: 70, name: 'A♯', label: 'Aiss', key: 'U', after: 6 },
  { midi: 71, name: 'B', label: 'B', key: 'J' },
  { midi: 72, name: 'C', label: 'Höga C', key: 'K' },
];

type LessonStep = {
  prompt: string;
  sequence: number[];
  beats?: number[];
  phraseEnds?: number[];
};
type Lesson = {
  id: string;
  title: string;
  topic: string;
  intro: string;
  tip: string;
  lowRange?: boolean;
} & ((LessonStep & { steps?: never }) | { steps: LessonStep[] });

// Upper melody, transposed from A major to C major.
// Hickson (ed.), The First Class Tune-Book, 4th ed., 1840, pp. 100–101.
// https://imslp.org/wiki/The_Singing_Master_(Various)
const starPhrases: LessonStep[] = [
  {
    prompt: 'Tryck på Lyssna först. Spela sedan de markerade tonerna i din egen takt.',
    sequence: [60, 60, 67, 67, 69, 69, 67],
  },
  {
    prompt: 'Nu går tonerna neråt. Spela två av varje ton tills du kommer till mitten-C.',
    sequence: [65, 65, 64, 64, 62, 62, 60],
  },
  {
    prompt: 'Börja på G. Spela samma ton två gånger innan du går vidare till nästa.',
    sequence: [67, 67, 65, 65, 64, 64, 62],
  },
  {
    prompt: 'Spela samma sju toner en gång till. Börja på G igen.',
    sequence: [67, 67, 65, 65, 64, 64, 62],
  },
  {
    prompt: 'Nu kommer början tillbaka. Spela två mitten-C och följ sedan de markerade tonerna.',
    sequence: [60, 60, 67, 67, 69, 69, 67],
  },
  {
    prompt: 'Öva den sista frasen. Gå neråt tills du landar på mitten-C.',
    sequence: [65, 65, 64, 64, 62, 62, 60],
  },
];

// First verse of the lead voice, transposed from F major to C major.
// Weckerlin (ed.), Chansons et rondes enfantines, Garnier, 1870, p. 85.
// https://fr.wikisource.org/wiki/Frère_Jacques_(Weckerlin_1870)
const jacobPhrases: LessonStep[] = [
  { prompt: 'Börja på mitten-C. Spela tre toner uppåt och hoppa sedan tillbaka till början.', sequence: [60, 62, 64, 60], beats: [1, 1, 1, 1] },
  { prompt: 'Spela de fyra första tonerna en gång till.', sequence: [60, 62, 64, 60], beats: [1, 1, 1, 1] },
  { prompt: 'Börja på E och gå upp till G. Lyssna på hur den sista tonen får mer tid.', sequence: [64, 65, 67], beats: [1, 1, 2] },
  { prompt: 'Spela samma tre toner en gång till. Börja på E igen.', sequence: [64, 65, 67], beats: [1, 1, 2] },
  { prompt: 'Lyssna på de fyra snabba tonerna i början. Spela sedan alla sex i din egen takt.', sequence: [67, 69, 67, 65, 64, 60], beats: [0.5, 0.5, 0.5, 0.5, 1, 1] },
  { prompt: 'Spela den snabba frasen en gång till. Börja på G.', sequence: [67, 69, 67, 65, 64, 60], beats: [0.5, 0.5, 0.5, 0.5, 1, 1] },
  { prompt: 'Nu kommer klockorna. Spela mitten-C, sedan låga G längst till vänster och tillbaka till mitten-C.', sequence: [60, 55, 60], beats: [1, 1, 2] },
  { prompt: 'Spela klockorna en gång till. Följ mitten-C, låga G och mitten-C.', sequence: [60, 55, 60], beats: [1, 1, 2] },
];

function wholeSong(phrases: LessonStep[]): LessonStep {
  const sequence: number[] = [];
  const beats: number[] = [];
  const phraseEnds: number[] = [];
  for (const phrase of phrases) {
    sequence.push(...phrase.sequence);
    beats.push(...(phrase.beats ?? phrase.sequence.map((_, index) => index === phrase.sequence.length - 1 ? 2 : 1)));
    phraseEnds.push(sequence.length);
  }
  return {
    prompt: 'Tryck på Lyssna för att höra hela sången. Spela den sedan från början till slut i din egen takt.',
    sequence,
    beats,
    phraseEnds,
  };
}

export const lessons: Lesson[] = [
  {
    id: 'hitta-c',
    title: 'Hitta tonen C',
    topic: 'Din första ton',
    intro: 'C är den vita tangenten precis till vänster om två svarta tangenter. Hittar du den?',
    prompt: 'Spela C tre gånger.',
    tip: 'På ett riktigt piano finns flera C. Börja med det nära mitten.',
    sequence: [60, 60, 60],
  },
  {
    id: 'c-och-d',
    title: 'Spela C och D',
    topic: 'Två tangenter',
    intro: 'D är den vita tangenten direkt till höger om C. Växla mellan de två tonerna.',
    prompt: 'Spela tonerna från vänster till höger.',
    tip: 'Prova höger tumme på C och pekfingret på D.',
    sequence: [60, 62, 60, 62],
  },
  {
    id: 'tre-toner',
    title: 'Tre toner i rad',
    topic: 'C, D och E',
    intro: 'E ligger direkt till höger om D. Spela tre toner uppåt och vänd sedan tillbaka.',
    prompt: 'Spela en ton i taget.',
    tip: 'Lägg höger tumme på C, pekfingret på D och långfingret på E.',
    sequence: [60, 62, 64, 62, 60],
  },
  {
    id: 'fem-fingrar',
    title: 'Fem fingrar',
    topic: 'Från C till G',
    intro: 'Lägg höger tumme på C. Låt de andra fingrarna vila på varsin vit tangent.',
    prompt: 'Spela uppåt från C till G och tillbaka.',
    tip: 'Ringfingret spelar F och lillfingret spelar G.',
    sequence: [60, 62, 64, 65, 67, 65, 64, 62, 60],
  },
  {
    id: 'tva-c',
    title: 'Lågt och högt',
    topic: 'Två olika C',
    intro: 'Tonerna blir högre åt höger och lägre åt vänster. Lyssna på de två C-tangenterna.',
    prompt: 'Växla mellan mitten-C och höga C.',
    tip: 'På datorn är A mitten-C och K höga C.',
    sequence: [60, 72, 60, 72, 60],
  },
  {
    id: 'tonfras',
    title: 'Sätt ihop tonerna',
    topic: 'Din första tonfras',
    intro: 'Nu får du sätta ihop tonerna till en liten fras. Lyssna först och spela i din egen takt.',
    prompt: 'Följ tonerna hela vägen till slutet.',
    tip: 'Ta en paus efter de första fyra tonerna om du vill.',
    sequence: [64, 60, 62, 65, 67, 64, 62, 60],
  },
  {
    id: 'blinka-lilla-stjarna',
    title: 'Blinka lilla stjärna',
    topic: 'Din första sång',
    intro: 'Öva en fras i taget och spela sedan hela Blinka lilla stjärna.',
    tip: 'På ett riktigt piano kan du låta sista tonen i varje fras klinga lite längre.',
    steps: [
      ...starPhrases,
      wholeSong(starPhrases),
    ],
  },
  {
    id: 'broder-jakob',
    title: 'Broder Jakob',
    topic: 'Från första tonen till klockorna',
    intro: 'Öva Broder Jakob en fras i taget och spela sedan hela sången.',
    tip: 'Pilen vid G längst till vänster visar att det är ett lägre G.',
    lowRange: true,
    steps: [...jacobPhrases, wholeSong(jacobPhrases)],
  },
];
