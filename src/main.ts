import '@fontsource/jua/latin-400.css';
import '@fontsource-variable/nunito';
import './style.css';
import { MINITEEN, byId } from './characters.ts';
import { drawPortrait, loadArt } from './figures.ts';
import { keepFile } from './files.ts';
import { Game } from './game.ts';
import { readSave } from './keep.ts';
import { recall, type Next } from './link.ts';
import { Village } from './village.ts';

const query = new URLSearchParams(location.search);
const title = document.getElementById('title')!;
const meter = { frame: 0, work: 0 };
const card = (words: string, buttons: string) => { title.innerHTML = `<h1>Carat <br>Cove</h1><div class="start note"><p>${words}</p><div>${buttons}</div></div>`; };

function open() {
  try {
    return new Game(document.getElementById('view') as HTMLCanvasElement);
  } catch (error) {
    card('Your browser could not start 3D graphics. Turn on hardware acceleration in its settings, or try another browser.', '<button class="go" onclick="location.reload()">Try again</button>');
    throw error;
  }
}

const game = open();
const cloud = import.meta.env.VITE_CONVEX_URL;
if (cloud) game.connect = async () => new (await import('./online.ts')).Online(game, cloud);
document.body.dataset.cloud = String(Boolean(cloud));
let next: Next | null = null;
if (query.has('hour')) game.clock.setHour(Number(query.get('hour')));
if (query.has('days')) game.clock.offset += Number(query.get('days')) * 86400000;
const { keeper } = game;
window.addEventListener('storage', (event) => keeper.heard(event.key));
keeper.onTaken = () => {
  game.asleep();
  card('Your island is open in another tab, so this one has stopped saving.', '<button class="go" data-act="reload">Play here instead</button>');
};

async function begin(village: Village) {
  game.audio.start();
  title.replaceChildren();
  await backdropReady;
  keeper.claim();
  await game.enter(village, true);
  if (!next) return;
  const waiting = next;
  next = null;
  game.carryOn(waiting);
}
game.begin = begin;

function chooser() {
  title.innerHTML = `<h1>Carat <br>Cove</h1><div class="start"><h2>Who are you?</h2>${game.ui.faces(MINITEEN.map((m) => m.id), 'pickplayer')}${cloud ? '<button class="plain" data-act="cloudload">Load my island from the cloud</button>' : ''}</div>`;
  portraits();
}

function portraits() {
  title.querySelectorAll<HTMLCanvasElement>('canvas[data-face]').forEach(async (canvas) => drawPortrait(canvas, await loadArt(canvas.dataset.face!)));
}

function saveBroken(text: string) {
  keepFile('carat-cove-damaged.json', new Blob([text], { type: 'application/json' }));
}

title.addEventListener('click', (event) => {
  const target = (event.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!target) return;
  event.stopPropagation();
  if (target.dataset.act === 'pickplayer') void begin(Village.create(target.dataset.value!, game.clock));
  else if (target.dataset.act === 'continue') {
    const latest = keeper.load();
    if (!latest || !('save' in latest)) { location.reload(); return; }
    const village = new Village(latest.save, game.clock);
    village.catchUp();
    void begin(village);
  } else if (target.dataset.act === 'reload') location.reload();
  else if (target.dataset.act === 'keepbroken') saveBroken((found as { broken: string }).broken);
  else if (target.dataset.act === 'startover') chooser();
  else if (target.dataset.act === 'cloudload') game.carryOn({ do: 'load' });
});

document.body.addEventListener('change', async (event) => {
  const input = event.target as HTMLInputElement;
  if (input.id === 'songfiles' && input.files) await game.jukebox.addFiles(input.files);
  if (input.id === 'importfile' && input.files?.[0]) {
    try {
      const village = new Village(readSave(await input.files[0].text()), game.clock);
      village.catchUp();
      game.ui.close();
      await game.online?.visits.end();
      await game.enter(village, true);
    } catch {
      game.ui.toast('That file isn\'t a Carat Cove village.');
    }
  }
});

let last = performance.now();
let counted = 0;
let since = last;
const fps = document.getElementById('fps')!;
function frame(now: number) {
  requestAnimationFrame(frame);
  if (game.away) { last = now; return; }
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  meter.frame = now - last;
  last = now;
  const start = performance.now();
  game.update(dt);
  game.stage.render();
  meter.work = performance.now() - start;
  game.stage.adapt(meter.frame);
  counted++;
  if (now - since > 500) {
    if (!fps.hidden) fps.textContent = `${Math.round((counted * 1000) / (now - since))} fps  ${meter.work.toFixed(1)} ms  ${game.stage.calls} draws`;
    counted = 0;
    since = now;
  }
}

const found = keeper.load();
const saved = found && 'save' in found ? found : null;
const backdrop = saved ? new Village(saved.save, game.clock) : Village.create('tamtam', game.clock);
if (saved) {
  title.innerHTML = `<h1>Carat <br>Cove</h1><div class="start small"><canvas width="240" height="240" data-face="${saved.save.player}"></canvas><div><h2>Welcome back, ${byId.get(saved.save.player)!.name}</h2><p>Day ${Math.max(1, backdrop.save.days)}, ${backdrop.save.residents.length} neighbours, ${backdrop.stars()} village stars</p><button class="go" data-act="continue">Continue</button></div></div>`;
  portraits();
  if (saved.rescued) game.ui.toast('Your last save was damaged, so this is the one before it.');
} else if (found) card('Your saved island is damaged and won\'t open. Keep a copy of the file before you start a new one.', '<button class="go" data-act="keepbroken">Keep a copy</button><button class="go quiet" data-act="startover">Start a new island</button>');
else chooser();
const backdropReady = game.enter(backdrop, false);
void backdropReady.then(() => {
  requestAnimationFrame((now) => { last = now; frame(now); });
  game.prewarm();
}).catch(() => card('The characters did not load. Check your connection and try again.', '<button class="go" data-act="reload">Try again</button>'));

async function arrive() {
  const code = query.get('visit');
  if (code) next = { do: 'join', code };
  if (query.has('convexAuthCode') || query.has('convexAuthError')) {
    const waiting = recall();
    try {
      const online = game.online = await game.connect!();
      if (await online.finishLogin(location.search)) next = waiting;
      else game.ui.toast('Google login didn\'t finish. Try again when you\'re ready.');
    } catch {
      game.ui.toast('Google login didn\'t finish. Check your connection and try again.');
    }
  }
  if (location.search) history.replaceState(null, '', location.pathname + (query.has('hour') || query.has('days') ? `?${new URLSearchParams([...query].filter(([key]) => key === 'hour' || key === 'days'))}` : ''));
  if (next?.do === 'load' && !saved) {
    const waiting = next;
    next = null;
    game.carryOn(waiting);
  } else if (next && game.mode !== 'title') {
    const waiting = next;
    next = null;
    game.carryOn(waiting);
  }
}
if (cloud) void arrive();

Object.assign(window, { cove: { game, meter, Village } });
