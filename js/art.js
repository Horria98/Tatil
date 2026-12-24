import { LUCIDE } from './icons.js';
const P = {
  food: '<path d="M7 3v7a2.5 2.5 0 0 0 5 0V3M9.5 3v18M17 21v-7M17 14c-2 0-3-2-3-5.5S15.3 3 17 3z"/>',
  cafe: '<path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10.500h1.500a2.7 2.7 0 0 1 0 5.500H16M8 3c-1 1.3 1 2 0 3.500M12 3c-1 1.3 1 2 0 3.5"/>',
  hotel: '<path d="M3 19V6M3 16h18v3M21 16v-2a4 4 0 0 0-4-4h-6v6"/><circle cx="7" cy="12" r="2"/>',
  museum: '<path d="M3 9.5 12 4l9 5.50zM5.5 10v8M10 10v8M14 10v8M18.5 10v8M3 20.500h18"/>',
  landmark: '<path d="M6 20v-7a6 6 0 0 1 12 0v7zM12 7V4M3 20h18M3 20V8M21 20V8M10 20v-3a2 2 0 0 1 4 0v3"/>',
  nature: '<path d="m3 19 6-10 4 6 2-3 6 7zM16 8.500h.01"/><circle cx="17" cy="6.5" r="1.8"/>',
  shop: '<path d="M5 8h14l1 12H4zM8.5 10.500V7a3.5 3.5 0 0 1 7 0v3.5"/>',
  star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.900L3.5 9.700l5.9-.8z"/>',
  car: '<path d="M4 16v-3l2-6h12l2 6v3zM4 16v3h3v-3M17 16v3h3v-3M4.5 12.500h15M7.5 14.300h.01M16.5 14.300h.01"/>',
  ferry: '<path d="m4 14 8-3 8 3-2.5 5h-11zM7 12.500V7h10v5.500M12 7V4M3 21c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1"/>',
  ticket: '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v10"/>',
  heart: '<path d="M12 20S4 15 4 9.300A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.300C20 15 12 20 12 20z"/>',
  /* طقس */
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.300l1.6 1.600M17.1 17.100l1.6 1.600M18.7 5.300l-1.6 1.600M6.9 17.100l-1.6 1.6"/>',
  moon: '<path d="M19.5 14.500A8 8 0 0 1 9.5 4.500a8 8 0 1 0 10 10z"/>',
  cloud: '<path d="M7 18.500a4.3 4.3 0 0 1-.3-8.6 5.6 5.6 0 0 1 10.7 1.300A3.7 3.7 0 0 1 17.3 18.50z"/>',
  rain: '<path d="M7 14.500a4 4 0 0 1-.3-8 5.5 5.5 0 0 1 10.6 1.2 3.5 3.5 0 0 1 0 6.80zM8.5 17.500l-1 3M12.5 17.500l-1 3M16.5 17.500l-1 3"/>',
  snow: '<path d="M7 14.500a4 4 0 0 1-.3-8 5.5 5.5 0 0 1 10.6 1.2 3.5 3.5 0 0 1 0 6.80zM8 18h.01M12 18h.01M16 18h.01M10 21h.01M14 21h.01"/>',
  umbrella: '<path d="M3.5 12a8.5 8.5 0 0 1 17 0zM12 3.500V2.500M12 12v6.500a2 2 0 0 0 4 0"/>',
  /* واجهة */
  pin: '<path d="M12 21s7-6.3 7-11.500a7 7 0 0 0-14 0C5 14.7 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>',
  grip: '<path d="M5 9h14M5 15h14"/>', share: '<path d="M12 15V3.500M8 7l4-3.500L16 7M6 11H5v9.500h14V11h-1"/>',
  plan: '<path d="M4 6h16v14H4zM4 10.500h16M8 3.500V7M16 3.500V7"/>', wallet: '<path d="M4 7h16v12H4zM4 7l11-3.500V7M20 11h-4.500a2 2 0 0 0 0 4H20"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  check: '<path d="m5 12.5 4.5 4.500L19 7.500"/>',
  edit: '<path d="m4 20 1-4L16 5l3 3L8 19z"/>', trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', move: '<path d="M8 4v16M4.5 16.5 8 20l3.5-3.500M16 20V4M12.5 7.5 16 4l3.5 3.5"/>',
  camera: '<path d="M4 8h4l1.5-2.500h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.3"/>', down: '<path d="M12 4v11M8 11.500l4 4 4-4M5 20h14"/>', swap: '<path d="M4 8.5h15M15 4.5l4 4-4 4M20 15.5H5M9 11.5l-4 4 4 4"/>', chev: '<path d="m7 10 5 5 5-5"/>', pdf: '<path d="M6 3h8l5 5v13H6zM14 3v5h5M9 12.5h7M9 16.5h7"/>', copy: '<path d="M9 9h11v11H9zM15 9V4H4v11h5"/>',
};
export const COLORS = ['#c23b27', '#a61e2e', '#8f1d3f', '#b2356b', '#c02a8f', '#8e3a9d', '#6c4a9c', '#4b3fa0', '#234fa8', '#14357d', '#1c6fb5', '#0b7f88', '#0a6b5e', '#1f7a4d', '#3a7a48', '#56702a', '#7a6a12', '#96610a', '#b0520c', '#8a5434', '#5f3b28', '#53636f', '#37424d', '#1b1f24'];
const draw = n => Object.hasOwn(P, n) ? P[n] : Object.hasOwn(LUCIDE, n) ? LUCIDE[n] : P.star;
export const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${draw(n)}</svg>`;

const skyline = `<svg class="sky" viewBox="0 0 800 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#14357d"/><stop offset="1" stop-color="#2f7fae"/></linearGradient>
<linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1d8f9c"/><stop offset="1" stop-color="#0c5c74"/></linearGradient></defs>
<path fill="url(#sg)" d="M0 0h800v240H0z"/>
<circle cx="300" cy="62" r="25" fill="#f6efdc"/><circle cx="311" cy="56" r="22" fill="#1b4588"/>
<g fill="#fff" opacity=".75"><circle cx="70" cy="40" r="1.7"/><circle cx="160" cy="75" r="1.3"/><circle cx="225" cy="28" r="1.7"/><circle cx="410" cy="34" r="1.6"/><circle cx="480" cy="66" r="1.3"/><circle cx="560" cy="26" r="1.7"/><circle cx="640" cy="58" r="1.4"/><circle cx="742" cy="36" r="1.7"/></g>
<path fill="#3e86b2" d="M0 172c40-26 90-34 140-22 50-30 120-34 170-8 60-34 130-30 180 2 60-30 130-24 170 6 50-22 100-18 140 4v50H0z"/>
<g fill="#1d5590"><path d="M560 192v-46h40v46zM566 146c0-12 28-12 28 0zM573 135v-16h14v16zM570 119l10-24 10 24zM520 192v-22h40v22zM600 192v-28h46v28zM646 192v-18h50v18zM470 192v-16h50v16z"/></g>
<g fill="#102c66"><path d="M250 192v-32h190v32zM290 160c0-46 110-46 110 0zM262 160c0-22 44-22 44 0zM384 160c0-22 44-22 44 0zM318 130c0-14 54-14 54 0zM343.5 100h3v18h-3z"/>
<path d="M236 192V92l5-20 5 20v100zM446 192V92l5-20 5 20v100zM210 192v-84l4-17 4 17v84zM474 192v-84l4-17 4 17v84zM233 112h16v4h-16zM443 112h16v4h-16z"/></g>
<g fill="#ffd98a"><path d="M300 192v-14a5 5 0 0 1 10 0v14zM322 192v-14a5 5 0 0 1 10 0v14zM358 192v-14a5 5 0 0 1 10 0v14zM380 192v-14a5 5 0 0 1 10 0v14zM577 170h6v8h-6zM610 172h5v7h-5zM626 172h5v7h-5z"/></g>
<path fill="url(#wg)" d="M0 191h800v49H0z"/>
<g fill="none" stroke="#a9dfe2" stroke-width="2" stroke-linecap="round" opacity=".6"><path d="M40 215h50M150 226h34M270 208h60M480 224h56M620 210h40M700 228h50"/></g>
<g><path fill="#c23b27" d="M376 217h92l-9 13h-73z"/><path fill="#fff" d="M388 206h66v11h-66zM398 197h44v9h-44z"/><path fill="#c23b27" d="M415 185h11v12h-11z"/><path fill="#14357d" d="M394 209h6v4h-6zM405 209h6v4h-6zM416 209h6v4h-6zM427 209h6v4h-6zM438 209h6v4h-6z"/></g>
<g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M500 150q5-5 8 0 4-5 8 0M180 128q5-5 8 0 4-5 8 0M530 128q4-4 7 0 3-4 7 0"/></g></svg>`;

/* مشهد عام لبقية الدول */
const scene = `<svg class="sky" viewBox="0 0 800 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="sg2" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#14357d"/><stop offset="1" stop-color="#3b8fb8"/></linearGradient><linearGradient id="wg2" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1d8f9c"/><stop offset="1" stop-color="#0c5c74"/></linearGradient></defs>
<path fill="url(#sg2)" d="M0 0h800v240H0z"/><circle cx="318" cy="66" r="24" fill="#f6efdc"/>
<g fill="#fff" opacity=".75"><circle cx="70" cy="40" r="1.7"/><circle cx="160" cy="75" r="1.3"/><circle cx="410" cy="34" r="1.6"/><circle cx="560" cy="26" r="1.7"/><circle cx="640" cy="58" r="1.4"/><circle cx="742" cy="36" r="1.7"/></g>
<path fill="#5a9fc4" d="M0 192l110-70 60 38 90-66 110 74 80-50 90 56 110-72 150 90z"/>
<path fill="#1d5590" d="M150 192l130-92 60 44 40-28 110 76zM470 192l110-66 120 66z"/><path fill="#fff" d="M280 100l-34 24 16 3 14-8 12 12 14-9 10 2zM580 126l-24 14 14 3 10-6 12 7 12-4z"/>
<g fill="#102c66"><path d="M0 192v-14c60-16 130-16 210 4 90-10 190-12 290 2 100-12 200-12 300-6v14z"/><path d="M232 184l12-34 12 34zM252 186l10-28 10 28zM470 186l11-32 11 32zM490 187l8-24 8 24z"/></g>
<path fill="url(#wg2)" d="M0 191h800v49H0z"/><g fill="none" stroke="#a9dfe2" stroke-width="2" stroke-linecap="round" opacity=".6"><path d="M40 215h50M150 226h34M270 208h60M480 224h56M620 210h40M700 228h50"/></g>
<path fill="#c23b27" d="M388 217h70l-10 12h-50z"/><path fill="#fff" d="M421 158v55h-30zM426 170l24 43h-24z"/>
<g transform="translate(362 128) rotate(-12) scale(.8)"><path fill="#fff" d="M0 6c0-4 6-6 12-6h48c8 0 14 3 14 6s-6 6-14 6H12C6 12 0 10 0 6zM30 8h16L30 28h-8zM32 3h12L34-12h-7zM2 4l-6-14h7l9 11z"/></g>
<path stroke="#fff" stroke-width="2" stroke-dasharray="5 7" opacity=".6" fill="none" d="M292 146q34-3 64-12"/></svg>`;
export const skyFor = country => country === 'TR' ? skyline : scene;
