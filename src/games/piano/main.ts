import { playNote, prepareAudio, setMuted } from './audio';
import { lessons, notes } from './lessons';

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const lessonButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-lesson]')];
const keys = [...document.querySelectorAll<HTMLButtonElement>('[data-note]')];
const keyByNote = new Map(keys.map(key => [Number(key.dataset.note), key]));
const noteByShortcut = new Map(notes.map(note => [note.key, note.midi]));
const dialog = get<HTMLDialogElement>('help-dialog');
const demo = get<HTMLButtonElement>('demo');
const sound = get<HTMLButtonElement>('sound');
const instructionButton = get<HTMLButtonElement>('read-instructions');
const instructionStatus = get('instruction-status');
const instructionTracks = import.meta.glob<string>('./instructions/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
});
const instructionAudio = new Audio();
instructionAudio.preload = 'none';
const shortcuts = get<HTMLInputElement>('shortcuts');
const sequence = get('sequence');
const prompt = get('prompt');
const title = get('lesson-title');
const next = get<HTMLButtonElement>('next');
const storageKey = 'frodostudios:pianokompis:1';

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    return {
      completed: new Set(lessons.filter(lesson => Array.isArray(saved?.completed) && saved.completed.includes(lesson.id)).map(lesson => lesson.id)),
      lessonIndex: Math.max(0, lessons.findIndex(lesson => lesson.id === saved?.lesson)),
      shortcuts: saved?.shortcuts !== false,
    };
  } catch {
    return { completed: new Set<string>(), lessonIndex: 0, shortcuts: true };
  }
}

const saved = loadProgress();
const completed = saved.completed;
let lessonIndex = saved.lessonIndex;
let stepIndex = 0;
let noteIndex = 0;
let demoIndex = -1;
let demoTimer: number | undefined;
let free = false;
let muted = false;
shortcuts.checked = saved.shortcuts;

function saveProgress() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      lesson: lessons[lessonIndex].id,
      completed: [...completed],
      shortcuts: shortcuts.checked,
    }));
  } catch {
    // The current session still works when storage is disabled.
  }
}

function updateProgress() {
  get('star-count').textContent = `${completed.size} / ${lessons.length}`;
  get('stars').setAttribute('aria-label', `${completed.size} av ${lessons.length} stjärnor`);
  get('course-count').textContent = `${completed.size} av ${lessons.length} klara`;
  get<HTMLProgressElement>('progress').value = completed.size;
  lessonButtons.forEach((button, index) => {
    const isComplete = completed.has(lessons[index].id);
    button.classList.toggle('is-complete', isComplete);
    if (isComplete) button.setAttribute('aria-label', `${lessons[index].title}, klar`);
    if (index === lessonIndex && !free) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
}

function currentStep() {
  const lesson = lessons[lessonIndex];
  return lesson.steps ? lesson.steps[stepIndex] : lesson;
}

function hasNextStep() {
  return stepIndex + 1 < (lessons[lessonIndex].steps?.length ?? 1);
}

function showNext(label: string) {
  next.firstChild!.textContent = label + ' ';
  next.hidden = false;
}

function renderSequence(tones: number[]) {
  sequence.replaceChildren(...tones.map(midi => {
    const item = document.createElement('li');
    const note = notes.find(note => note.midi === midi)!;
    item.textContent = midi === 72 ? 'C↑' : note.name;
    if (midi === 72 || midi < 60) item.setAttribute('aria-label', note.label);
    return item;
  }));
}

function updateNotes() {
  const { sequence: tones, phraseEnds } = currentStep();
  const isDemo = demoIndex >= 0;
  const current = isDemo ? demoIndex : noteIndex;
  const phraseEnd = phraseEnds?.find(end => current < end) ?? tones.length;
  const phraseStart = phraseEnds?.[phraseEnds.indexOf(phraseEnd) - 1] ?? 0;
  if (sequence.dataset.phraseStart !== String(phraseStart)) {
    renderSequence(tones.slice(phraseStart, phraseEnd));
    sequence.dataset.phraseStart = String(phraseStart);
  }
  [...sequence.children].forEach((item, index) => {
    const toneIndex = phraseStart + index;
    item.classList.toggle('played', toneIndex < current);
    if (toneIndex === current) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
  keys.forEach(key => key.toggleAttribute('data-target', !free && Number(key.dataset.note) === tones[current]));
  get('note-count').textContent = isDemo ? 'Lyssnar…' : `${noteIndex} / ${tones.length} toner`;
  demo.querySelector('span')!.textContent = isDemo ? 'Stoppa' : 'Lyssna';
  demo.querySelector('use')!.setAttribute('href', isDemo ? '#icon-stop' : '#icon-play');
}

function stopDemo() {
  window.clearTimeout(demoTimer);
  demoIndex = -1;
  updateNotes();
}

function updateInstructionButton(playing: boolean) {
  instructionButton.querySelector('span')!.textContent = playing ? 'Stoppa uppläsning' : 'Läs upp';
  instructionButton.querySelector('use')!.setAttribute('href', playing ? '#icon-stop' : '#icon-volume');
}

function stopInstruction() {
  instructionAudio.pause();
  if (instructionAudio.currentTime) instructionAudio.currentTime = 0;
  updateInstructionButton(false);
  instructionStatus.textContent = '';
}

function readInstruction() {
  if (!instructionAudio.paused) {
    stopInstruction();
    return;
  }
  if (muted) {
    instructionStatus.textContent = 'Slå på ljudet för att höra instruktionen.';
    return;
  }

  if (demoIndex >= 0) {
    stopDemo();
    prompt.textContent = currentStep().prompt;
  }
  const lesson = lessons[lessonIndex];
  const recording = lesson.steps ? `${lesson.id}-${stepIndex + 1}` : lesson.id;
  const track = instructionTracks[`./instructions/${recording}.mp3`];
  if (!track) {
    instructionStatus.textContent = 'Uppläsningen kunde inte laddas.';
    return;
  }

  instructionStatus.textContent = '';
  if (instructionAudio.error) {
    const retryUrl = new URL(track, window.location.href);
    retryUrl.searchParams.set('retry', String(Date.now()));
    instructionAudio.src = retryUrl.href;
  } else if (instructionAudio.getAttribute('src') !== track) {
    instructionAudio.src = track;
  }
  updateInstructionButton(true);
  void instructionAudio.play().catch(error => {
    if (error.name === 'AbortError') return;
    stopInstruction();
    instructionStatus.textContent = 'Uppläsningen kunde inte spelas. Försök igen.';
  });
}

function renderStep() {
  const lesson = lessons[lessonIndex];
  const step = currentStep();
  noteIndex = 0;
  stopInstruction();
  const lowRange = !free && Boolean(lesson.lowRange);
  get('keys').toggleAttribute('data-low-range', lowRange);
  get('keys').toggleAttribute('data-free', free);
  keys.forEach(key => {
    const midi = Number(key.dataset.note);
    key.hidden = lowRange ? midi > 69 : midi < 60;
  });
  delete sequence.dataset.phraseStart;
  stopDemo();
  get('instruction-controls').hidden = free;
  title.textContent = free ? 'Spela fritt' : lesson.title;
  get('lesson-tag').textContent = free ? 'Fritt spel' : `Lektion ${lessonIndex + 1} av ${lessons.length}`;
  get('lesson-intro').textContent = free ? 'Testa alla tangenter och hitta på något eget.' : lesson.intro;
  const stepLabel = lesson.steps ? `Steg ${stepIndex + 1} av ${lesson.steps.length}` : 'Din tur!';
  get('play-title').textContent = free ? 'Ditt piano' : stepLabel;
  const restartLabel = lesson.steps ? 'Börja om steget' : 'Börja om övningen';
  get('restart').setAttribute('aria-label', restartLabel);
  get('restart').title = restartLabel;
  get('play-actions').hidden = free;
  get('sequence-row').hidden = free;
  next.hidden = true;
  prompt.textContent = free ? 'Prova både vita och svarta tangenter.' : step.prompt;
  get('tip-text').textContent = free ? 'Spela från vänster till höger. Hör du hur tonerna blir högre?' : lesson.tip;
  get('lesson-mode').setAttribute('aria-pressed', String(!free));
  get('free-mode').setAttribute('aria-pressed', String(free));

  updateProgress();
  updateNotes();
}

function chooseLesson(index: number, focus = true) {
  lessonIndex = index;
  stepIndex = 0;
  free = false;
  renderStep();
  saveProgress();
  if (focus) title.focus();
}

function strike(midi: number) {
  const key = keyByNote.get(midi);
  if (!key) return;
  key.getAnimations().forEach(animation => animation.cancel());
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    key.animate([{ filter: 'brightness(.82)', translate: '0 3px' }, { filter: 'brightness(1)', translate: '0 0' }], 210);
  }
  void playNote(midi);
}

function hit(midi: number) {
  if (demoIndex >= 0) {
    stopDemo();
    prompt.textContent = currentStep().prompt;
  }
  strike(midi);
  if (free) return;

  const lesson = lessons[lessonIndex];
  const { sequence: tones } = currentStep();
  const target = tones[noteIndex];
  if (target === undefined) return;
  if (midi !== target) {
    const note = notes.find(note => note.midi === target)!;
    prompt.textContent = `Prova ${note.label}. Den tangenten lyser lila.`;
    return;
  }

  noteIndex += 1;
  updateNotes();
  if (noteIndex < tones.length) {
    const note = notes.find(note => note.midi === tones[noteIndex])!;
    prompt.textContent = `Bra! Spela ${note.label}.`;
    return;
  }

  if (hasNextStep()) {
    prompt.textContent = 'Bra spelat! Gå vidare när du är redo.';
    showNext('Nästa steg');
    return;
  }

  const earnedStar = !completed.has(lesson.id);
  completed.add(lesson.id);
  saveProgress();
  updateProgress();
  get('play-title').textContent = 'Snyggt spelat!';
  prompt.textContent = earnedStar ? 'Lektionen är klar. Du fick en stjärna!' : 'Du klarade lektionen igen!';
  if (completed.size === lessons.length) prompt.textContent = 'Du har klarat alla lektioner och samlat alla stjärnor!';
  showNext(lessonIndex === lessons.length - 1 ? 'Spela fritt' : 'Nästa lektion');
}

function playDemo(index: number) {
  const { sequence: tones, beats } = currentStep();
  const midi = tones[index];
  if (midi === undefined) {
    stopDemo();
    prompt.textContent = noteIndex === tones.length ? 'Tryck på pilen vid Lyssna för att börja om.' : 'Nu är det din tur!';
    return;
  }
  demoIndex = index;
  updateNotes();
  strike(midi);
  const lastInPhrase = lessons[lessonIndex].steps && index === tones.length - 1;
  const duration = beats?.[index] ?? (lastInPhrase ? 2 : 1);
  demoTimer = window.setTimeout(() => playDemo(index + 1), duration * 580);
}

function updateShortcuts() {
  const enabled = shortcuts.checked;
  keys.forEach(key => {
    if (enabled) key.setAttribute('aria-keyshortcuts', key.dataset.shortcut!);
    else key.removeAttribute('aria-keyshortcuts');
  });
  get('keys').classList.toggle('no-shortcuts', !enabled);
  get('keyboard-hint').querySelector('span')!.textContent = enabled
    ? 'Tryck på tangenterna eller använd bokstäverna.'
    : 'Tryck på pianotangenterna för att spela.';
}

function openFreePlay() {
  void prepareAudio();
  free = true;
  renderStep();
  title.focus();
}

function toggleSound() {
  muted = !muted;
  setMuted(muted);
  if (free && !muted) void prepareAudio();
  stopInstruction();
  sound.setAttribute('aria-pressed', String(!muted));
  sound.querySelector('use')!.setAttribute('href', muted ? '#icon-mute' : '#icon-volume');
}

keys.forEach(key => {
  const midi = Number(key.dataset.note);
  key.addEventListener('pointerdown', event => {
    if (free && event.button === 0) hit(midi);
  });
  key.addEventListener('click', event => {
    if (!free || event.detail === 0) hit(midi);
  });
});
lessonButtons.forEach((button, index) => button.addEventListener('click', () => chooseLesson(index)));
get('lesson-mode').addEventListener('click', () => {
  if (free) chooseLesson(lessonIndex);
  else lessonButtons[lessonIndex].focus();
});
get('free-mode').addEventListener('click', openFreePlay);
get('sound').addEventListener('click', toggleSound);
instructionButton.addEventListener('click', readInstruction);
instructionAudio.addEventListener('ended', stopInstruction);
get('restart').addEventListener('click', renderStep);
get('help').addEventListener('click', () => dialog.showModal());
next.addEventListener('click', () => {
  if (hasNextStep()) {
    stepIndex += 1;
    renderStep();
    get('play-title').focus();
  } else if (lessonIndex < lessons.length - 1) {
    chooseLesson(lessonIndex + 1);
  } else {
    openFreePlay();
  }
});

demo.addEventListener('click', () => {
  if (demoIndex >= 0) {
    stopDemo();
    prompt.textContent = currentStep().prompt;
  } else {
    stopInstruction();
    prompt.textContent = muted ? 'Titta på tangenterna. Ljudet är av.' : 'Lyssna och titta på tangenterna.';
    playDemo(0);
  }
});

shortcuts.addEventListener('change', () => {
  updateShortcuts();
  saveProgress();
});

window.addEventListener('keydown', event => {
  if (!shortcuts.checked || dialog.open || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
  const midi = noteByShortcut.get(event.key.toUpperCase());
  if (midi === undefined || keyByNote.get(midi)?.hidden) return;
  event.preventDefault();
  hit(midi);
});

renderStep();
updateShortcuts();
