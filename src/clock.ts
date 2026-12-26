import { hashText } from './math.ts';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Hemisphere = 'south' | 'north';
export type Weather = 'clear' | 'rain' | 'snow';

export const HOUR = 3600000;
const NORTH: Season[] = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];

const SOUTHERN = /^(Australia|Antarctica|Indian\/(Mauritius|Reunion|Antananarivo))|\/(Auckland|Fiji|Tongatapu|Apia|Noumea|Port_Moresby|Jakarta|Makassar|Jayapura|Dili|Johannesburg|Harare|Maputo|Lusaka|Luanda|Windhoek|Gaborone|Nairobi|Dar_es_Salaam|Sao_Paulo|Bahia|Recife|Fortaleza|Buenos_Aires|Montevideo|Asuncion|Santiago|La_Paz|Lima|Punta_Arenas|Cordoba|Mendoza)$/;

export function homeHemisphere(zone = Intl.DateTimeFormat().resolvedOptions().timeZone): Hemisphere {
  return SOUTHERN.test(zone) ? 'south' : 'north';
}

export class Clock {
  offset = 0;
  shift = 0;
  hemisphere: Hemisphere = 'south';

  now() {
    return Date.now() + this.offset;
  }

  wall() {
    return this.now() + this.shift;
  }

  date() {
    return new Date(this.wall());
  }

  hour() {
    const date = this.date();
    return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  }

  season(): Season {
    return seasonOf(this.date().getMonth(), this.hemisphere);
  }

  day() {
    return dayKey(this.wall());
  }

  weather(): Weather {
    const block = Math.floor(this.date().getHours() / 4);
    const wet = hashText(`${this.day()}w${block}`) % 100 < 18;
    if (!wet) return 'clear';
    return this.season() === 'winter' ? 'snow' : 'rain';
  }

  setHour(hour: number) {
    const date = new Date();
    date.setHours(Math.floor(hour), Math.round((hour % 1) * 60), 0, 0);
    this.offset = date.getTime() - Date.now();
  }
}

export function seasonOf(month: number, hemisphere: Hemisphere): Season {
  return NORTH[hemisphere === 'north' ? month : (month + 6) % 12];
}

export function dayKey(time: number) {
  const date = new Date(time - 5 * HOUR);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export const zoneNow = () => -new Date().getTimezoneOffset();

export const isNight = (hour: number) => hour < 5.5 || hour >= 19;
