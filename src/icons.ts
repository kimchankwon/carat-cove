const draw = (inside: string, kind = 'icon') => `<svg class="${kind}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inside}</svg>`;

export const ICONS: Record<string, string> = {
  pockets: draw('<path d="M8 7V5.6A2.6 2.6 0 0 1 10.6 3h2.8A2.6 2.6 0 0 1 16 5.6V7"/><path d="M5 11a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="#f7a8b4"/><path d="M8.5 14h7v4.2h-7z" fill="#fffaf6"/><path d="M12 14v1.6"/>'),
  decorate: draw('<path d="M5 12V8.5A3.5 3.5 0 0 1 8.5 5h7A3.5 3.5 0 0 1 19 8.5V12" fill="#dfe8ff"/><path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z" fill="#92a8d1"/><path d="M6 18v2M18 18v2"/>'),
  journal: draw('<path d="M5 4.5h10.5A2.5 2.5 0 0 1 18 7v13H7.5A2.5 2.5 0 0 1 5 17.5z" fill="#ffe08a"/><path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H18" fill="#fffaf6"/><path d="M9 8h5"/>'),
  emotes: draw('<circle cx="12" cy="12" r="8.5" fill="#ffe08a"/><path d="M8.3 13.4c1.7 3.4 5.7 3.4 7.4 0z" fill="#fffaf6"/><path d="M9 9.4v.6M15 9.4v.6" stroke-width="2.4"/>'),
  songs: draw('<path d="M9 17.5V6l10-2v11.5"/><ellipse cx="6.6" cy="17.6" rx="2.5" ry="2.1" fill="#f7a8b4"/><ellipse cx="16.6" cy="15.6" rx="2.5" ry="2.1" fill="#92a8d1"/>'),
  settings: draw('<path d="M4 7h9M19 7h1M4 17h2M12 17h8"/><circle cx="16" cy="7" r="2.6" fill="#bfe8d0"/><circle cx="9" cy="17" r="2.6" fill="#f7a8b4"/>'),
  visit: draw('<path d="M3.5 17.5h17l-2 3h-13z" fill="#92a8d1"/><path d="M12 4v11.500"/><path d="M12 4.500 19 14.500h-7z" fill="#f7a8b4"/><path d="M10 7.500 5.500 14.500H10z" fill="#fffaf6"/>'),
  cloud: draw('<path d="M7.500 18a4 4 0 0 1-.3-8A5.200 5.200 0 0 1 17.300 9.500 4.300 4.300 0 0 1 17 18z" fill="#dfe8ff"/><path d="M12 15.500v-4.500M10 12.800l2-2 2 2"/>'),
  shop: draw('<path d="M5 10v9.5h14V10" fill="#fffaf6"/><path d="M4 5h16l1.2 4.4a2.4 2.4 0 0 1-4.6.6 2.4 2.4 0 0 1-4.6 0 2.4 2.4 0 0 1-4.6 0 2.4 2.4 0 0 1-4.6-.6z" fill="#f7a8b4"/><path d="M10 19.5V15h4v4.5" fill="#92a8d1"/>'),
  craft: draw('<path d="M13 9.5 5.2 17.3a1.9 1.9 0 0 0 2.7 2.7L15.7 12" fill="#e0b184"/><path d="m11 6.5 3-3 6.5 6.5-3 3z" fill="#92a8d1"/>'),
  news: draw('<path d="M4 5h13v14H6a2 2 0 0 1-2-2z" fill="#fffaf6"/><path d="M17 9h3v8a2 2 0 0 1-3 1.7z" fill="#92a8d1"/><path d="M7 8.5h7M7 12h3M7 15h3"/><path d="M12 12h2v3h-2z" fill="#f7a8b4"/>'),
  gift: draw('<path d="M5 11h14v9H5z" fill="#f7a8b4"/><path d="M4 7.5h16V11H4z" fill="#92a8d1"/><path d="M12 7.5V20M12 7.5C9 7.5 7.5 6 8 4.600s3.5-.6 4 2.900c.5-3.5 3.5-4.3 4-2.900s-1 2.9-4 2.900z"/>'),
  letter: draw('<path d="M4 6h16v12H4z" fill="#ffe9b0"/><path d="m4 7 8 6.500L20 7"/>'),
  home: draw('<path d="M6 11v9h12v-9" fill="#fffaf6"/><path d="M3.5 12 12 4.5 20.5 12z" fill="#f7a8b4"/><path d="M10 20v-4.500h4V20" fill="#92a8d1"/>'),
  mirror: draw('<ellipse cx="12" cy="9.5" rx="5.5" ry="6.5" fill="#dfe8ff"/><path d="M12 16v4.500M8 20.500h8M10 7.500l2.5-2"/>'),
  poster: draw('<path d="m12 3.5 2.5 5.3 5.8.7-4.3 4 1.1 5.800L12 16.500l-5.1 2.800L8 13.500l-4.3-4 5.8-.7z" fill="#ffd45c"/>'),
  pets: draw('<path d="M7.8 14.5c0-2.1 2-3.7 4.2-3.7s4.2 1.6 4.2 3.7c0 2.5-1.5 4.3-4.2 4.3s-4.2-1.8-4.2-4.3z" fill="#f7a8b4"/><ellipse cx="6.2" cy="10.2" rx="1.8" ry="2.2" fill="#f7a8b4"/><ellipse cx="9.9" cy="7.4" rx="1.8" ry="2.3" fill="#f7a8b4"/><ellipse cx="14.1" cy="7.4" rx="1.8" ry="2.3" fill="#f7a8b4"/><ellipse cx="17.8" cy="10.2" rx="1.8" ry="2.2" fill="#f7a8b4"/>'),
  petshop: draw('<path d="M5 10v9.5h14V10" fill="#fffaf6"/><path d="M4 5h16l1.2 4.4a2.4 2.4 0 0 1-4.6.6 2.4 2.4 0 0 1-4.6 0 2.4 2.4 0 0 1-4.6 0 2.4 2.4 0 0 1-4.6-.6z" fill="#bfe8d0"/><ellipse cx="12" cy="16.4" rx="2.3" ry="1.6" fill="currentColor" stroke="none"/><circle cx="9.2" cy="13.7" r="1.15" fill="currentColor" stroke="none"/><circle cx="12" cy="12.8" r="1.15" fill="currentColor" stroke="none"/><circle cx="14.8" cy="13.7" r="1.15" fill="currentColor" stroke="none"/>'),
  arcade: draw('<path d="M4 15.5A2.5 2.5 0 0 1 6.5 13h11a2.5 2.5 0 0 1 2.5 2.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z" fill="#92a8d1"/><path d="M10 13V8.8"/><circle cx="10" cy="6.6" r="3" fill="#f7a8b4"/><circle cx="15.8" cy="16.4" r="1.4" fill="#ffe08a"/>'),
  food: draw('<path d="M7.5 12c.8-2.6 2.6-3.8 4.5-3.8s3.7 1.2 4.5 3.8z" fill="#e0b184"/><path d="M4.5 12h15l1.3 6.2a1.5 1.5 0 0 1-1.5 1.8H4.7a1.5 1.5 0 0 1-1.5-1.8z" fill="#f7a8b4"/><path d="M10 16h4"/>'),
  vet: draw('<path d="M12 20s-7.5-4.8-7.5-10a4.3 4.3 0 0 1 7.5-2.8A4.3 4.3 0 0 1 19.5 10c0 5.2-7.5 10-7.5 10z" fill="#f7a8b4"/><path d="m11.5 13.8 5.2-5.2a1.7 1.7 0 0 1 2.4 2.4l-5.2 5.2a1.7 1.7 0 0 1-2.4-2.4z" fill="#fffaf6"/><path d="M14.4 11.4h.01M16.2 13.2h.01" stroke-width="2"/>'),
  nap: draw('<path d="M14.2 16.4A6.4 6.4 0 0 1 7.6 8.2a6.4 6.4 0 1 0 6.6 8.2z" fill="#ffe9a8"/><path d="M14.5 5.5h5l-5 5.5h5"/>'),
  cuddle: draw('<path d="M10 18.8s-6.2-4-6.2-8.2A3.6 3.6 0 0 1 10 8.2a3.6 3.6 0 0 1 6.2 2.4c0 4.2-6.2 8.2-6.2 8.2z" fill="#f7a8b4"/><path d="M16 19.2s-4.4-2.8-4.4-5.8a2.6 2.6 0 0 1 4.4-1.8 2.6 2.6 0 0 1 4.4 1.8c0 3-4.4 5.8-4.4 5.8z" fill="#dfe8ff"/>'),
  toss: draw('<path d="M10.5 12h9l-1.1 7.8a1.2 1.2 0 0 1-1.2 1h-4.4a1.2 1.2 0 0 1-1.2-1z" fill="#92a8d1"/><path d="M9.5 12h11"/><path d="M4.5 8.5 6.8 6l3 .9.4 3-2.6 1.5-2.7-.8z" fill="#fffaf6"/><path d="M11 6.2c2.2-.8 4.2.5 4.8 3.2"/>'),
  bump: draw('<path d="M4 12.6 3.8 10l2.2 1.6M7.2 11.6 9 10l-.1 2.5" fill="#f7a8b4"/><circle cx="6.4" cy="15.2" r="3.4" fill="#f7a8b4"/><path d="M15.1 12.5 15 10l1.8 1.6M18 11.6 20.2 10l-.2 2.6" fill="#dfe8ff"/><circle cx="17.6" cy="15.2" r="3.4" fill="#dfe8ff"/><path d="M12 4.5v3M9.3 6l1.4 1.5M14.7 6l-1.4 1.5"/>'),
  hushfall: draw('<path d="M13 17.6A6.6 6.6 0 0 1 8.4 6.2a6.6 6.6 0 1 0 4.6 11.4z" fill="#ffe9a8"/><path d="m16.5 7 3.5 4.5-3.5 4.5-3.5-4.5z" fill="#dfe8ff"/><path d="M14.5 4.2h.01M19.8 6.2h.01" stroke-width="2.2"/>'),
  bolt: draw('<path d="M13.6 3.5 6.2 13h5.2l-1 7.5L17.8 11h-5.2z" fill="#ffd45c"/>'),
};
ICONS.movein = ICONS.home;

const SUN = '<circle cx="12" cy="12" r="4.4" fill="#ffd45c"/><path d="M12 3.200v1.800M12 19v1.800M3.2 12H5M19 12h1.800M5.8 5.8 7 7M17 17l1.2 1.200M5.8 18.2 7 17M17 7l1.2-1.2"/>';
const MOON = '<path d="M18.5 14.200A7.3 7.3 0 0 1 9.8 5.500a7.3 7.3 0 1 0 8.7 8.700z" fill="#ffe9a8"/><path d="M17 5v2.600M15.7 6.300h2.6"/>';
const HORIZON = '<path d="M7.6 15a4.4 4.4 0 0 1 8.8 0z" fill="#ffb27a"/><path d="M3.5 15h17M7 18.500h10M12 6v2M5.6 8.6 7 10M18.4 8.6 17 10"/>';
const CLOUD = '<path d="M7.5 14.500a3.5 3.5 0 0 1 .3-7A4.7 4.7 0 0 1 17 8.600a3 3 0 0 1-.4 5.900z" fill="#dfe8ff"/>';

export function skyIcon(hour: number, weather: 'clear' | 'rain' | 'snow') {
  if (weather === 'rain') return draw(`${CLOUD}<path d="m9 17.5-.8 2.200M12.5 17.500l-.8 2.200M16 17.500l-.8 2.2"/>`, 'icon sky');
  if (weather === 'snow') return draw(`${CLOUD}<path d="M9 18.500h.01M12.5 20h.01M16 18.500h.01" stroke-width="2.6"/>`, 'icon sky');
  return draw(hour >= 19.2 || hour < 5.5 ? MOON : hour < 7.5 || hour >= 17.3 ? HORIZON : SUN, 'icon sky');
}
