import { PAINTS } from './data.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Inline, original vector art: consistent side-on cars across garage, cards and race. */
export function carSvg(spec = {}) {
  const color = spec.body || '#ef7a26';
  const light = spec.light || '#ffb05a';
  const dark = spec.dark || '#a84612';
  const stripe = spec.stripe || '#f8ecd9';
  const accent = spec.accent || '#171513';
  const rim = spec.rim || '#ead2a2';
  const shape = spec.shape || 'coupe';
  const number = esc(spec.number || '27');
  const glass = '#b7c2bd';
  const safeId = `paint${color.replace(/[^a-z0-9]/gi, '')}`;

  let roofPath = 'M83 101 L110 63 Q121 48 143 46 L228 46 Q247 47 266 66 L291 101 Z';
  if (shape === 'hatch') roofPath = 'M82 101 L91 68 Q96 52 116 48 L218 48 Q239 49 253 70 L269 101 Z';
  if (shape === 'bakkie') roofPath = 'M82 101 L108 64 Q116 49 137 47 L192 47 Q210 48 222 69 L226 101 Z';
  if (shape === 'muscle') roofPath = 'M82 101 L118 68 Q130 53 151 51 L224 51 Q241 53 260 74 L283 101 Z';
  if (shape === 'sedan') roofPath = 'M78 101 L110 69 Q124 51 148 49 L218 49 Q239 50 258 72 L286 101 Z';
  const backWindow = shape === 'bakkie'
    ? '<path d="M119 69l20-14h47v40h-68z" fill="#202b31"/><path d="M191 55h5q12 2 20 14v26h-25z" fill="#253136"/>'
    : shape === 'hatch'
      ? `<path d="M100 69l17-14h87v37h-89z" fill="#263238"/><path d="M207 55l10 1q18 3 29 19l7 17h-46z" fill="#182328"/>`
      : `<path d="M116 68l25-14h81q10 2 18 13l12 20H98z" fill="#263238"/><path d="M208 55l14 2q10 2 18 13l12 17h-38z" fill="#182328" opacity=".88"/>`;
  const sideStripe = spec.stripeStyle === 'dual'
    ? `<path d="M70 109h226l-9 7H66zm5 12h215l-7 5H72z" fill="${stripe}"/><path d="M94 133h174l-6 4H93z" fill="${accent}" opacity=".8"/>`
    : `<path d="M69 114h225l-8 9H66z" fill="${stripe}"/><path d="M73 126h214l-5 5H70z" fill="${accent}" opacity=".65"/>`;
  const flames = spec.flames ? `<path d="M292 105q27-8 41-18-4 12-19 20 15 1 27-5-8 14-30 16l-18-3z" fill="#ffdc68"/><path d="M295 108q20-6 28-13-4 10-16 14z" fill="#f17a28"/>` : '';
  const scoop = spec.scoop ? `<path d="M167 45l3-12h31l4 12z" fill="${dark}"/><path d="M173 41h23" stroke="${accent}" stroke-width="3"/>` : '';
  const spoiler = spec.spoiler ? `<path d="M82 85l-21-5 3 5 18 9z" fill="${dark}"/><path d="M59 80l-5-5h29v5z" fill="${accent}"/>` : '';
  const rollbar = spec.rollbar ? `<path d="M201 51l3-19h5l-1 18m11 2 3-18h5l-2 20" fill="none" stroke="${accent}" stroke-width="3"/>` : '';
  const crown = spec.crown ? `<path d="M166 45l5-12 11 9 10-12 10 12 11-9 4 13z" fill="${accent}" stroke="${rim}" stroke-width="2"/>` : '';
  const hood = `<path d="M239 101h54q10 0 13 9l4 13h-28l-2-11h-42z" fill="${light}" opacity=".75"/>`;

  return `<svg viewBox="0 0 350 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(spec.model || 'Suid-Afrikaanse dragmotor')}">
    <defs><linearGradient id="${safeId}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${light}"/><stop offset=".22" stop-color="${color}"/><stop offset=".48" stop-color="${light}"/><stop offset=".62" stop-color="${color}"/><stop offset="1" stop-color="${dark}"/></linearGradient><linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8da4a2"/><stop offset=".45" stop-color="#263238"/><stop offset="1" stop-color="#101619"/></linearGradient></defs>
    <ellipse cx="183" cy="151" rx="145" ry="12" fill="#141410" opacity=".43"/>
    <path d="M52 112q5-18 27-21l29-3 24-28q12-17 37-18l57 1q22 1 38 21l25 27 24 4q13 2 16 16l2 14H48z" fill="${dark}" stroke="#191a17" stroke-width="3"/>
    ${roofPath ? `<path d="${roofPath}" fill="url(#${safeId})" stroke="${dark}" stroke-width="2"/>` : ''}
    ${backWindow}
    <path d="M199 55v35" stroke="${dark}" stroke-width="4"/><path d="M220 94h27" stroke="${dark}" stroke-width="2" opacity=".7"/>
    <path d="M48 111q6-15 27-17l16-1v34H50zm248-17 20 4q12 3 14 16l1 12h-35z" fill="url(#${safeId})" stroke="${dark}" stroke-width="1.5"/>
    ${sideStripe}${hood}${flames}${scoop}${spoiler}${rollbar}${crown}
    <path d="M51 113h22v13H48z" fill="${light}" stroke="#f5eacb" stroke-width="1"/><path d="M317 109h15v12h-17z" fill="#eddd9b" stroke="#fff0be" stroke-width="1"/><path d="M51 128h278" stroke="#171813" stroke-width="5"/><path d="M60 130h20m225 0h16" stroke="#77766d" stroke-width="2"/>
    <path d="M83 101h213" stroke="#fff6d8" stroke-width="1" opacity=".36"/><path d="M83 96l10-1m181 2 12 2" stroke="#171813" stroke-width="2"/><path d="M151 97v9m70-10v9" stroke="#171813" stroke-width="1.5"/><rect x="142" y="99" width="8" height="2" rx="1" fill="#e8dfc8"/><rect x="224" y="99" width="8" height="2" rx="1" fill="#e8dfc8"/>
    <rect x="139" y="108" width="66" height="18" rx="3" fill="${accent}" opacity=".82"/><text x="172" y="121" text-anchor="middle" fill="${stripe}" font-family="sans-serif" font-size="12" font-weight="900" letter-spacing="1">${number}</text>
    <g><circle cx="105" cy="132" r="27" fill="#161713"/><circle cx="105" cy="132" r="17" fill="${rim}"/><circle cx="105" cy="132" r="10" fill="#282923"/><circle cx="105" cy="132" r="4" fill="${rim}"/><path d="M105 116v32m-16-16h32m-27-11 22 22m0-22-22 22" stroke="#8e897a" stroke-width="2"/></g>
    <g><circle cx="276" cy="132" r="27" fill="#161713"/><circle cx="276" cy="132" r="17" fill="${rim}"/><circle cx="276" cy="132" r="10" fill="#282923"/><circle cx="276" cy="132" r="4" fill="${rim}"/><path d="M276 116v32m-16-16h32m-27-11 22 22m0-22-22 22" stroke="#8e897a" stroke-width="2"/></g>
  </svg>`;
}

export function playerCarSvg(paintId = PAINTS[0].id) {
  return carSvg(PAINTS.find((p) => p.id === paintId) || PAINTS[0]);
}
