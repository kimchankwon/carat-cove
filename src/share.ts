import { MINITEEN } from './characters.ts';
import { zoneNow } from './clock.ts';
import { pieces, readSave } from './keep.ts';
import type { Placed, Save, Village } from './village.ts';

type Rest = Pick<Save, 'player' | 'residents' | 'moods' | 'squabble' | 'days' | 'pets' | 'out'> & { day: string; hemisphere: string };
type Paths = Record<string, number>;
export interface Edit {
  put?: Record<string, Placed[]>;
  gone?: Record<string, number[]>;
  paths?: Paths;
  rest?: Rest;
}
export interface Shot { places: Map<string, Map<number, string>>; paths: Paths; rest: string }
export interface View { save: Save; zone: number; offset: number }

const MINUTE = 60_000;
const YEAR = 366 * 24 * 60 * MINUTE;

const restOf = ({ save }: Village): Rest => ({
  player: save.player, residents: save.residents, moods: save.moods, squabble: save.squabble, days: save.days, day: save.today.day, hemisphere: save.settings.hemisphere, out: save.out,
  pets: save.pets.map((pet) => ({ ...pet, seen: 0, food: Math.round(pet.food / 20) * 20, energy: Math.round(pet.energy / 20) * 20, joy: Math.round(pet.joy / 20) * 20, cuddled: 0 })),
});

function saveOf(rest: Rest, places: Save['places'], paths: Paths) {
  const { player, residents, moods, squabble, days, day, hemisphere, pets, out } = rest;
  return { version: 1, player, residents, moods, squabble, days, pets, out, places, paths, today: { day }, settings: { hemisphere } };
}

export function viewOf(village: Village) {
  const { places, paths } = village.save;
  return JSON.stringify({ save: saveOf(restOf(village), places, paths), zone: zoneNow(), offset: village.clock.offset });
}

export function readView(text: string): View {
  const raw = JSON.parse(text) as { save: unknown; zone: unknown; offset: unknown };
  const zone = typeof raw.zone === 'number' && Math.abs(raw.zone) <= 840 ? raw.zone : zoneNow();
  const offset = typeof raw.offset === 'number' && Math.abs(raw.offset) <= YEAR ? raw.offset : 0;
  return { save: readSave(JSON.stringify(raw.save)), zone, offset };
}

export const shiftFor = ({ zone, offset }: View) => (zone - zoneNow()) * MINUTE + offset;

export function shotOf(village: Village): Shot {
  const { places, paths } = village.save;
  return {
    places: new Map(Object.entries(places).map(([place, list]) => [place, new Map(list.map((one) => [one.id, JSON.stringify(one)]))])),
    paths: { ...paths },
    rest: JSON.stringify(restOf(village)),
  };
}

export function differ(before: Shot, after: Shot): Edit | null {
  const edit: Edit = {};
  for (const [place, list] of after.places) {
    const old = before.places.get(place);
    const put = [...list].filter(([id, text]) => old?.get(id) !== text).map(([, text]) => JSON.parse(text) as Placed);
    const gone = [...old?.keys() ?? []].filter((id) => !list.has(id));
    if (put.length || !old) (edit.put ??= {})[place] = put;
    if (gone.length) (edit.gone ??= {})[place] = gone;
  }
  const paths: Paths = {};
  for (const key of new Set([...Object.keys(before.paths), ...Object.keys(after.paths)])) if (before.paths[key] !== after.paths[key]) paths[key] = after.paths[key] ?? 0;
  if (Object.keys(paths).length) edit.paths = paths;
  if (before.rest !== after.rest) edit.rest = JSON.parse(after.rest);
  return Object.keys(edit).length ? edit : null;
}

const isPlace = (place: string) => place === 'island' || place === 'house' || MINITEEN.some(({ id }) => id === place);

export function applyEdit(save: Save, text: string) {
  const edit = JSON.parse(text) as Edit;
  const changed = new Set<string>();
  for (const [place, gone] of Object.entries(edit.gone ?? {})) if (isPlace(place) && Array.isArray(gone)) {
    save.places[place] = (save.places[place] ?? []).filter(({ id }) => !gone.includes(id));
    changed.add(place);
  }
  for (const [place, list] of Object.entries(edit.put ?? {})) if (isPlace(place)) {
    const put = pieces(list);
    const fresh = new Map(put.map((one) => [one.id, one]));
    const kept = (save.places[place] ?? []).map((one) => {
      const next = fresh.get(one.id);
      fresh.delete(one.id);
      return next ?? one;
    });
    save.places[place] = [...kept, ...fresh.values()];
    changed.add(place);
  }
  const paths = Object.entries(edit.paths ?? {}).filter(([key, kind]) => /^\d+,\d+$/.test(key) && [0, 1, 2, 3].includes(kind));
  for (const [key, kind] of paths) if (kind) save.paths[key] = kind; else delete save.paths[key];
  if (edit.rest) {
    const { player, residents, moods, squabble, days, pets, out, today, settings } = readSave(JSON.stringify(saveOf(edit.rest, save.places, save.paths)));
    Object.assign(save, { player, residents, moods, squabble, days, pets, out });
    save.today.day = today.day;
    save.settings.hemisphere = settings.hemisphere;
  }
  return { changed: [...changed], paths: paths.length > 0, rest: Boolean(edit.rest) };
}
