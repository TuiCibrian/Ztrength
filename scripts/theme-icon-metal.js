'use strict';

const { Buffer } = require('node:buffer');
const sharp = require('sharp');

const CANVAS = 1024;
const CENTRE = CANVAS / 2;

const INK = '#14171b';
const SILVER_STOPS = Object.freeze([
  Object.freeze({ at: 0, color: '#fbfcfd' }),
  Object.freeze({ at: 0.48, color: '#d3d8df' }),
  Object.freeze({ at: 1, color: '#b4bbc5' }),
]);

// The logo is drawn lying down in a 512 canvas and turned upright, where it is 388 tall.
const LOGO_CENTRE = 256;
const LOGO_HEIGHT = 388;
const DISCS =
  'M118 141H152Q160 141 160 149V363Q160 371 152 371H118Q110 371 110 363V149Q110 141 118 141ZM360 141H394Q402 141 402 149V363Q402 371 394 371H360Q352 371 352 363V149Q352 141 360 141ZM70 186H90Q98 186 98 194V318Q98 326 90 326H70Q62 326 62 318V194Q62 186 70 186ZM422 186H442Q450 186 450 194V318Q450 326 442 326H422Q414 326 414 318V194Q414 186 422 186Z';
const BAR =
  'M150 141H163C185 205 205 229 256 229C318 229 345 262 362 330V371H349C327 307 307 283 256 283C194 283 167 250 150 182Z';
/** Only the bar is thickened: a stroke on the discs would close the gaps between them. */
const BAR_STROKE = 6;
// The stroke must not stick out past the discs' edges, which the bar's ends share.
const BAR_CLIP = '<clipPath id="bar"><rect x="0" y="141" width="512" height="230"/></clipPath>';

// Android shows the middle two thirds of an adaptive layer, so its gradient spans just that.
const ADAPTIVE_VIEWPORT = Object.freeze({ top: CANVAS / 6, bottom: (CANVAS * 5) / 6 });
const SQUARE_VIEWPORT = Object.freeze({ top: 0, bottom: CANVAS });

const SURFACES = Object.freeze({
  adaptive: Object.freeze({
    viewport: ADAPTIVE_VIEWPORT,
    plain: Object.freeze({ cx: CENTRE, cy: CENTRE, height: 560 }),
    badged: Object.freeze({ cx: 468, cy: 500, height: 480 }),
  }),
  opaque: Object.freeze({
    viewport: SQUARE_VIEWPORT,
    plain: Object.freeze({ cx: CENTRE, cy: CENTRE, height: 660 }),
    badged: Object.freeze({ cx: 480, cy: 500, height: 620 }),
  }),
  play: Object.freeze({
    viewport: SQUARE_VIEWPORT,
    plain: Object.freeze({ cx: CENTRE, cy: CENTRE, height: 660 }),
  }),
  monochrome: Object.freeze({
    viewport: null,
    plain: Object.freeze({ cx: CENTRE, cy: CENTRE, height: 560 }),
  }),
});

function logo({ cx, cy, height }, color) {
  const transform = `translate(${cx} ${cy}) scale(${height / LOGO_HEIGHT}) translate(${-LOGO_CENTRE} ${-LOGO_CENTRE}) rotate(90 ${LOGO_CENTRE} ${LOGO_CENTRE})`;

  return `<g transform="${transform}" fill="${color}">${BAR_CLIP}<path d="${DISCS}"/><path d="${BAR}" stroke="${color}" stroke-width="${BAR_STROKE}" stroke-linejoin="round" clip-path="url(#bar)"/></g>`;
}

function silver({ top, bottom }) {
  const stops = SILVER_STOPS.map(
    ({ at, color }) => `<stop offset="${at}" stop-color="${color}"/>`
  ).join('');

  return `<defs><linearGradient id="silver" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${bottom}">${stops}</linearGradient></defs><rect width="${CANVAS}" height="${CANVAS}" fill="url(#silver)"/>`;
}

async function renderMetalIcon({
  width,
  height,
  surface,
  badge = null,
  badgePath,
  badgeArtRadius,
}) {
  const { viewport, plain, badged } = SURFACES[surface];
  const background = viewport ? silver(viewport) : '';
  const art = logo(badge ? badged : plain, viewport ? INK : '#ffffff');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${CANVAS} ${CANVAS}" preserveAspectRatio="xMidYMid slice">${background}${art}</svg>`;
  const image = sharp(Buffer.from(svg)).ensureAlpha();

  if (!badge) {
    return image.png().toBuffer();
  }

  const unit = Math.min(width, height) / CANVAS;
  const size = Math.max(1, Math.round((badge.radius / badgeArtRadius) * unit));
  const badgeImage = await sharp(badgePath).resize(size, size).png().toBuffer();

  return image
    .composite([
      {
        input: badgeImage,
        left: Math.round((width - CANVAS * unit) / 2 + badge.cx * unit - size / 2),
        top: Math.round((height - CANVAS * unit) / 2 + badge.cy * unit - size / 2),
      },
    ])
    .png()
    .toBuffer();
}

module.exports = {
  renderMetalIcon,
};
