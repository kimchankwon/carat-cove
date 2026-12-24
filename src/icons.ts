const draw = (inside: string, kind = 'icon') => `<svg class="${kind}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inside}</svg>`;

export const ICONS: Record<string, string> = {
  pockets: draw('<path d="M8 7V5.6A2.6 2.6 0 0 1 10.6 3h2.8A2.6 2.6 0 0 1 16 5.6V7"/><path d="M5 11a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="#f7a8b4"/><path d="M8.5 14h7v4.2h-7z" fill="#fffaf6"/><path d="M12 14v1.6"/>'),
  decorate: draw('<path d="M5 12V8.5A3.5 3.5 0 0 1 8.5 5h7A3.5 3.5 0 0 1 19 8.5V12" fill="#dfe8ff"/><path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z" fill="#92a8d1"/><path d="M6 18v2M18 18v2"/>'),
  journal: draw('<path d="M5 4.5h10.5A2.5 2.5 0 0 1 18 7v13H7.5A2.5 2.5 0 0 1 5 17.5z" fill="#ffe08a"/><path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H18" fill="#fffaf6"/><path d="M9 8h5"/>'),
  emotes: draw('<circle cx="12" cy="12" r="8.5" fill="#ffe08a"/><path d="M8.3 13.4c1.7 3.4 5.7 3.4 7.4 0z" fill="#fffaf6"/><path d="M9 9.4v.6M15 9.4v.6" stroke-width="2.4"/>'),
  songs: draw('<path d="M9 17.5V6l10-2v11.5"/><ellipse cx="6.6" cy="17.6" rx="2.5" ry="2.1" fill="#f7a8b4"/><ellipse cx="16.6" cy="15.6" rx="2.5" ry="2.1" fill="#92a8d1"/>'),
  settings: draw('<path d="M4 7h9M19 7h1M4 17h2M12 17h8"/><circle cx="16" cy="7" r="2.6" fill="#bfe8d0"/><circle cx="9" cy="17" r="2.6" fill="#f7a8b4"/>'),
  shop: draw('<path d="M5 10v9.5h14V10" fill="#fffaf6"/><path d="M4 5h16l1.2 4.4a2.4 2.4 0 0 1-4.6.6 2.4 2.4 0 0 1-4.6 0 2.4 2.4 0 0 1-4.6 0 2.4 2.4 0 0 1-4.6-.6z" fill="#f7a8b4"/><path d="M10 19.5V15h4v4.5" fill="#92a8d1"/>'),
  craft: draw('<path d="M13 9.5 5.2 17.3a1.9 1.9 0 0 0 2.7 2.7L15.7 12" fill="#e0b184"/><path d="m11 6.5 3-3 6.5 6.5-3 3z" fill="#92a8d1"/>'),
  news: draw('<path d="M4 5h13v14H6a2 2 0 0 1-2-2z" fill="#fffaf6"/><path d="M17 9h3v8a2 2 0 0 1-3 1.7z" fill="#92a8d1"/><path d="M7 8.5h7M7 12h3M7 15h3"/><path d="M12 12h2v3h-2z" fill="#f7a8b4"/>'),
  gift: draw('<path d="M5 11h14v9H5z" fill="#f7a8b4"/><path d="M4 7.5h16V11H4z" fill="#92a8d1"/><path d="M12 7.5V20M12 7.5C9 7.5 7.5 6 8 4.600s3.5-.6 4 2.900c.5-3.5 3.5-4.3 4-2.900s-1 2.9-4 2.900z"/>'),
  letter: draw('<path d="M4 6h16v12H4z" fill="#ffe9b0"/><path d="m4 7 8 6.500L20 7"/>'),
  home: draw('<path d="M6 11v9h12v-9" fill="#fffaf6"/><path d="M3.5 12 12 4.5 20.5 12z" fill="#f7a8b4"/><path d="M10 20v-4.500h4V20" fill="#92a8d1"/>'),
  mirror: draw('<ellipse cx="12" cy="9.5" rx="5.5" ry="6.5" fill="#dfe8ff"/><path d="M12 16v4.500M8 20.500h8M10 7.500l2.5-2"/>'),
  poster: draw('<path d="m12 3.5 2.5 5.3 5.8.7-4.3 4 1.1 5.800L12 16.500l-5.1 2.800L8 13.500l-4.3-4 5.8-.7z" fill="#ffd45c"/>'),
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
