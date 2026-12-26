import * as THREE from 'three';
import { byId } from './characters.ts';
import { Figure, PET_SIZE, loadArt, petArt } from './figures.ts';
import { breedOf } from './pets.ts';
import { PHRASES } from './phrases.ts';
import { Playback, type Pace, type Step } from './playback.ts';
import type { Stage } from './stage.ts';

export interface Person { id: string; nickname: string; player: string; pet: string | null; host: boolean }

const TRAIL = 1.25;
const at = { x: 0, y: 0 };

class Friend {
  readonly tape = new Playback();
  readonly tag = document.createElement('div');
  readonly bubble = document.createElement('div');
  pace: Pace | null = null;
  private figure: Figure | null = null;
  private pet: { figure: Figure; x: number; z: number; side: number } | null = null;
  private wearing = '';
  private was: Pace | null = null;
  private side = 1;

  constructor(public person: Person, private readonly group: THREE.Group, layer: HTMLElement) {
    this.tag.className = 'tag';
    this.bubble.className = 'bubble shout said';
    this.tag.hidden = this.bubble.hidden = true;
    layer.append(this.tag, this.bubble);
    this.tag.textContent = person.nickname;
  }

  async dress(person: Person) {
    this.person = person;
    const { player, pet } = person;
    const wanted = `${player}/${pet}`;
    if (wanted === this.wearing || !byId.has(player)) return;
    this.wearing = wanted;
    const [art, petLook] = await Promise.all([loadArt(player), pet && breedOf.has(pet) ? petArt(pet) : null]);
    if (this.wearing !== wanted) return;
    this.figure?.dispose();
    this.pet?.figure.dispose();
    this.figure = new Figure(art).addTo(this.group);
    this.figure.show(false);
    this.pet = petLook && { figure: new Figure(petLook, PET_SIZE, true).addTo(this.group), x: NaN, z: NaN, side: 1 };
    this.pet?.figure.show(false);
  }

  update(dt: number, now: number, place: string, stage: Stage, floor: (x: number, z: number) => boolean) {
    const pace = this.pace = this.tape.at(now);
    const seen = Boolean(pace && pace.place === place && this.figure);
    this.figure?.show(seen);
    this.pet?.figure.show(seen && pace!.act !== 'sleep');
    if (!seen) { this.tag.hidden = this.bubble.hidden = true; this.was = pace; return; }
    const { x, z, act, lift, yaw } = pace!;
    const from = this.was?.place === place ? this.was : pace!;
    const dx = x - from.x;
    const speed = dt > 0 ? Math.min(9, Math.hypot(dx, z - from.z) / dt) : 0;
    if (act === 'sleep') this.figure!.yaw = yaw;
    else if (Math.abs(dx) > 0.002) this.side = Math.sign(dx);
    else if (speed < 0.1) this.side = yaw < 0 ? -1 : 1;
    this.figure!.update(dt, x, z, act ? 0 : speed, this.side, act, lift);
    if (this.pet) this.walk(dt, x, z, speed, floor);
    this.was = pace;
    stage.toScreen(x, 2.3 + lift, z, at);
    const out = at.x < -80 || at.x > window.innerWidth + 80 || at.y < -40 || at.y > window.innerHeight + 80;
    this.tag.hidden = out;
    if (!out) this.tag.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%)`;
    const { phrase } = this.tape;
    const words = phrase && phrase.until > now && Object.hasOwn(PHRASES, phrase.id) ? PHRASES[phrase.id] : '';
    this.bubble.hidden = out || !words;
    if (words && this.bubble.textContent !== words) this.bubble.textContent = words;
    if (words) this.bubble.style.transform = `translate(${(at.x + 14).toFixed(1)}px, ${(at.y - 52).toFixed(1)}px)`;
  }

  private walk(dt: number, x: number, z: number, speed: number, floor: (x: number, z: number) => boolean) {
    const pet = this.pet!;
    const away = Math.hypot(pet.x - x, pet.z - z);
    if (!(away < 8)) {
      const [side] = [-TRAIL, TRAIL, 0].filter((step) => floor(x + step, z));
      Object.assign(pet, { x: x + (side ?? 0), z: z + 0.1 });
    } else if (away > TRAIL) {
      const pull = 1 - Math.exp(-dt * 7);
      const goal = 1 - TRAIL / away;
      const dx = (x - pet.x) * goal * pull;
      pet.x += dx;
      pet.z += (z - pet.z) * goal * pull;
      if (Math.abs(dx) > 0.002) pet.side = Math.sign(dx);
    }
    pet.figure.update(dt, pet.x, pet.z, away > TRAIL + 0.08 ? Math.max(1, speed) : 0, pet.side, null);
  }

  dispose() {
    this.wearing = '';
    this.figure?.dispose();
    this.pet?.figure.dispose();
    this.tag.remove();
    this.bubble.remove();
  }
}

export class Party {
  readonly group = new THREE.Group();
  private friends = new Map<string, Friend>();
  private layer = document.getElementById('bubbles')!;

  gather(people: Person[]) {
    const here = new Set(people.map(({ id }) => id));
    for (const [id, friend] of this.friends) if (!here.has(id)) { friend.dispose(); this.friends.delete(id); }
    for (const person of people) {
      let friend = this.friends.get(person.id);
      if (!friend) this.friends.set(person.id, friend = new Friend(person, this.group, this.layer));
      void friend.dress(person);
    }
  }

  hear(id: string, now: number, step: Step) {
    this.friends.get(id)?.tape.hear(now, step);
  }

  update(dt: number, now: number, place: string, stage: Stage, floor: (x: number, z: number) => boolean) {
    for (const friend of this.friends.values()) friend.update(dt, now, place, stage, floor);
  }

  paces() {
    return [...this.friends.values()].flatMap(({ person, pace }) => (pace ? [{ person, pace }] : []));
  }

  clear() {
    this.gather([]);
  }
}
