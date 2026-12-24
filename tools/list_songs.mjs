import { readdirSync, writeFileSync } from 'node:fs';

const folder = new URL('../public/songs/', import.meta.url);
const files = readdirSync(folder);
const songs = files.filter((file) => /\.(mp3|m4a|ogg|wav)$/i.test(file)).sort().map((file) => {
  const stem = file.replace(/\.[^.]+$/, '');
  const [artist, ...title] = stem.split(' - ');
  const lyrics = `${stem}.lrc`;
  return { file, title: title.join(' - ') || artist, artist: title.length ? artist : '', lyrics: files.includes(lyrics) ? lyrics : null };
});
writeFileSync(new URL('index.json', folder), JSON.stringify(songs));
console.log(`${songs.length} songs listed`);
