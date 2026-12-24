import '@fontsource/jua/latin-400.css';
import '@fontsource-variable/nunito';
import './style.css';
import { MINITEEN, byId } from './characters.ts';
import { drawPortrait, loadArt } from './figures.ts';
import { Game } from './game.ts';
import { SAVE_KEY, Village } from './village.ts';

const query = new URLSearchParams(location.search);
const game = new Game(document.getElementById('view') as HTMLCanvasElement);
if (query.has('hour')) game.clock.setHour(Number(query.get('hour')));
if (query.has('days')) game.clock.offset += Number(query.get('days')) * 86400000;
const title = document.getElementById('title')!;
const meter = { frame: 0, work: 0 };

function stored() {
  try {
    const text = localStorage.getItem(SAVE_KEY);
    return text ? Village.parse(text) : null;
  } catch {
    return null;
  }
}

async function begin(village: Village) {
  game.audio.start();
  title.replaceChildren();
  await game.enter(village, true);
}

function chooser() {
  title.innerHTML = `<h1>Carat<br>Cove</h1><div class="start"><h2>Who are you?</h2>${game.ui.faces(MINITEEN.map((m) => m.id), 'pickplayer')}</div>`;
  portraits();
}

function portraits() {
  title.querySelectorAll<HTMLCanvasElement>('canvas[data-face]').forEach(async (canvas) => drawPortrait(canvas, await loadArt(canvas.dataset.face!)));
}

title.addEventListener('click', (event) => {
  const target = (event.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!target) return;
  event.stopPropagation();
  if (target.dataset.act === 'pickplayer') void begin(Village.create(target.dataset.value!, game.clock));
  else if (target.dataset.act === 'continue') {
    const save = stored();
    if (!save) { chooser(); return; }
    const village = new Village(save, game.clock);
    village.catchUp();
    void begin(village);
  }
});

document.body.addEventListener('change', async (event) => {
  const input = event.target as HTMLInputElement;
  if (input.id === 'songfiles' && input.files) await game.jukebox.addFiles(input.files);
  if (input.id === 'importfile' && input.files?.[0]) {
    try {
      const village = new Village(Village.parse(await input.files[0].text()), game.clock);
      village.catchUp();
      game.ui.close();
      await game.enter(village, true);
    } catch {
      game.ui.toast('That file is not a Carat Cove village.');
    }
  }
});

let last = performance.now();
let counted = 0;
let since = last;
const fps = document.getElementById('fps')!;
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  meter.frame = now - last;
  last = now;
  const start = performance.now();
  game.update(dt);
  game.stage.render();
  meter.work = performance.now() - start;
  game.stage.adapt(dt);
  counted++;
  if (now - since > 500) {
    if (!fps.hidden) fps.textContent = `${Math.round((counted * 1000) / (now - since))} fps  ${meter.work.toFixed(1)} ms  ${game.stage.calls} draws`;
    counted = 0;
    since = now;
  }
}

const save = stored();
const backdrop = save ? new Village(save, game.clock) : Village.create('tamtam', game.clock);
if (save) title.innerHTML = `<h1>Carat<br>Cove</h1><div class="start small"><button class="go" data-act="continue">Continue as ${byId.get(save.player)!.name}</button></div>`;
else chooser();
void game.enter(backdrop, false).then(() => {
  requestAnimationFrame((now) => { last = now; frame(now); });
  game.prewarm();
});

Object.assign(window, { cove: { game, meter, Village } });
