import { Clock } from '../src/clock.ts';
import { groundOpen, sandAmount } from '../src/island.ts';
import { Village } from '../src/village.ts';

const village = Village.create('tamtam', new Clock());
const counts = {};
village.placed('island').forEach((item) => { counts[item.kind] = (counts[item.kind] ?? 0) + 1; });
const symbols = { home: 'H', house: 'P', shop: 'S', tree: 't', pine: 'p', bridge: '=', rock: 'o' };
for (let z = 0; z < 112; z += 3) {
  let row = '';
  for (let x = 0; x < 144; x += 2) {
    const item = village.itemAt('island', x, z);
    if (!groundOpen[z * 144 + x]) row += '~';
    else if (item) row += symbols[item.kind] ?? (item.kind.startsWith('tree-') ? 'f' : ',');
    else if (village.save.paths[`${x},${z}`]) row += '#';
    else row += sandAmount(x, z) > 0.5 ? '.' : ' ';
  }
  console.log(row);
}
console.log(counts, `save ${JSON.stringify(village.save).length} bytes, ${village.stars()} stars`);
