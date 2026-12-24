import { arg, fillVillage, launch, start } from './browser.mjs';

const url = arg('url', 'http://localhost:5417/');
const seconds = Number(arg('seconds', 12));
const browser = await launch({ uncapped: true, headed: false });
const { page } = await start(browser, { url, width: 1512, height: 860, scale: 2, query: `hour=${arg('hour', '21')}` });
await fillVillage(page);
await page.waitForTimeout(3000);
const cdp = await page.context().newCDPSession(page);
await page.evaluate(() => {
  const { game } = window.cove;
  const stops = [[62, 63], [82, 46], [95, 46], [82, 46], [62, 63], [62, 95], [62, 63], [47, 50]];
  let stop = 0;
  window.frames = 0;
  game.input.pilot = (input) => { input.run = true; };
  setInterval(() => { if (!game.path.length) game.walkTo(...stops[stop++ % stops.length], null); }, 250);
  const tick = () => { window.frames++; requestAnimationFrame(tick); };
  tick();
});
await cdp.send('Profiler.enable');
await cdp.send('Profiler.start');
await cdp.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
const from = await page.evaluate(() => window.frames);
await page.waitForTimeout(seconds * 1000);
const frames = (await page.evaluate(() => window.frames)) - from;
const { profile: heap } = await cdp.send('HeapProfiler.stopSampling');
const { profile } = await cdp.send('Profiler.stop');
await browser.close();

const label = ({ functionName, url: file, lineNumber, columnNumber }) => `${functionName || 'anonymous'} ${file.split('/').pop()}:${lineNumber + 1}:${columnNumber}`;
const time = new Map();
const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
profile.samples.forEach((id, i) => {
  const name = label(nodes.get(id).callFrame);
  time.set(name, (time.get(name) ?? 0) + profile.timeDeltas[i] / 1000);
});
const bytes = new Map();
const visit = (node) => {
  const name = label(node.callFrame);
  bytes.set(name, (bytes.get(name) ?? 0) + node.selfSize);
  node.children.forEach(visit);
};
visit(heap.head);
const top = (map, unit) => [...map].sort((a, b) => b[1] - a[1]).slice(0, 22).map(([name, amount]) => `${(amount / frames).toFixed(unit === 'ms' ? 4 : 0).padStart(9)} ${unit}  ${name}`).join('\n');
console.log(`${frames} frames\n\nCPU per frame\n${top(time, 'ms')}\n\nAllocated per frame, ${(([...bytes.values()].reduce((a, b) => a + b, 0)) / frames / 1024).toFixed(1)} KB\n${top(bytes, 'B')}`);
