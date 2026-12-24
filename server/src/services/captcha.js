import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import sharp from 'sharp';
import { AppError } from '../utils/errors.js';
import { config } from '../config.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TTL_MS = 10 * 60 * 1000;
const WIDTH = 240;
const HEIGHT = 80;
const SECRET = config.captchaSecret;
const GLYPHS = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110']
};

// Captcha text is drawn as vector blocks so it does not depend on fonts
// installed in the runtime (serverless images often have none).
function glyphBlocks(char, item) {
  const rows = GLYPHS[char] || GLYPHS.X;
  const cell = item.size / 7;
  const left = item.x - (cell * 5) / 2;
  const top = item.y - (cell * 7) / 2;
  const size = (cell * 1.04).toFixed(2);
  const radius = (cell * 0.16).toFixed(2);
  const blocks = [];
  rows.forEach((row, rowIndex) => {
    [...row].forEach((bit, colIndex) => {
      if (bit !== '1') return;
      const x = (left + colIndex * cell).toFixed(2);
      const y = (top + rowIndex * cell).toFixed(2);
      blocks.push(`<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${radius}" />`);
    });
  });
  return blocks.join('');
}

const PALETTES = {
  light: {
    text: ['#111111', '#FF5A1F', '#1A1A1A', '#C2410C'],
    lines: ['#FF5A1F', '#9A9A9A'],
    dots: ['#FF5A1F', '#CCCCCC']
  },
  dark: {
    text: ['#FFFFFF', '#FF7A45', '#F4F4F4', '#FF9A66'],
    lines: ['#FF5A1F', '#777777'],
    dots: ['#FF5A1F', '#777777']
  }
};

function signature(nonce, expiresAt, answer) {
  return createHmac('sha256', SECRET).update(`${nonce}.${expiresAt}.${answer}`).digest('hex').slice(0, 32);
}

function createArtwork(code) {
  const chars = [...code].map((char, index) => ({
    char,
    x: 36 + index * 42 + randomInt(-2, 3),
    y: 54 + randomInt(-3, 4),
    rotation: randomInt(-8, 9),
    size: randomInt(33, 39)
  }));
  const lines = Array.from({ length: 6 }, () => ({
    x1: randomInt(6, WIDTH - 6),
    y1: randomInt(6, HEIGHT - 6),
    x2: randomInt(6, WIDTH - 6),
    y2: randomInt(6, HEIGHT - 6),
    accent: randomInt(0, 2) === 0,
    opacity: (randomInt(20, 44) / 100).toFixed(2),
    width: randomInt(1, 3)
  }));
  const dots = Array.from({ length: 34 }, () => ({
    cx: randomInt(6, WIDTH - 6),
    cy: randomInt(6, HEIGHT - 6),
    r: randomInt(1, 3),
    accent: randomInt(0, 2) === 0
  }));
  return { chars, lines, dots };
}

function buildSvg(artwork, theme) {
  const palette = PALETTES[theme];
  const lines = artwork.lines.map((line) => {
    const stroke = palette.lines[line.accent ? 0 : 1];
    return `<line x1="${line.x1}" y1="${line.y1}" x2="${line.x2}" y2="${line.y2}" stroke="${stroke}" stroke-opacity="${line.opacity}" stroke-width="${line.width}" />`;
  }).join('');
  const dots = artwork.dots.map((dot) => {
    const fill = palette.dots[dot.accent ? 0 : 1];
    return `<circle cx="${dot.cx}" cy="${dot.cy}" r="${dot.r}" fill="${fill}" fill-opacity="0.45" />`;
  }).join('');
  const chars = artwork.chars.map((item, index) => {
    const fill = palette.text[index % palette.text.length];
    return `<g fill="${fill}" transform="rotate(${item.rotation} ${item.x} ${item.y})">${glyphBlocks(item.char, item)}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">${lines}${dots}${chars}</svg>`;
}

export async function createCaptcha() {
  const code = Array.from({ length: 5 }, () => ALPHABET[randomInt(0, ALPHABET.length)]).join('');
  const nonce = randomBytes(10).toString('hex');
  const expiresAt = Date.now() + TTL_MS;
  const id = `${nonce}.${expiresAt}.${signature(nonce, expiresAt, code)}`;
  const artwork = createArtwork(code);
  let images;
  try {
    images = await Promise.all(['light', 'dark'].map(async (theme) => {
      const png = await sharp(Buffer.from(buildSvg(artwork, theme))).png().toBuffer();
      return `data:image/png;base64,${png.toString('base64')}`;
    }));
  } catch {
    throw new AppError(503, 'CAPTCHA_UNAVAILABLE', 'Captcha verification is unavailable. Try again.');
  }
  return {
    id,
    image: images[0],
    imageDark: images[1],
    expiresInSeconds: Math.round(TTL_MS / 1000)
  };
}

export async function verifyCaptcha(token) {
  const raw = String(token || '');
  if (!raw) {
    throw new AppError(400, 'CAPTCHA_REQUIRED', 'Complete the captcha check');
  }
  const separator = raw.indexOf(':');
  if (separator < 1) {
    throw new AppError(400, 'CAPTCHA_FAILED', 'Captcha verification failed. Try again.');
  }
  const id = raw.slice(0, separator);
  const answer = raw.slice(separator + 1).trim().toUpperCase();
  const [nonce, expiresRaw, mac] = id.split('.');
  const expiresAt = Number(expiresRaw);
  if (!nonce || !mac || !Number.isFinite(expiresAt) || Date.now() > expiresAt) {
    throw new AppError(400, 'CAPTCHA_FAILED', 'Captcha verification failed. Try again.');
  }
  const expected = signature(nonce, expiresAt, answer);
  const submitted = Buffer.from(mac, 'hex');
  const computed = Buffer.from(expected, 'hex');
  if (submitted.length !== computed.length || !timingSafeEqual(submitted, computed)) {
    throw new AppError(400, 'CAPTCHA_FAILED', 'Captcha verification failed. Try again.');
  }
  return true;
}
