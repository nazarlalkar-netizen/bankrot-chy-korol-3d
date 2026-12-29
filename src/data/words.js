import { WORDS_ZHYZA } from './words/wordsZhyza.js';
import { WORDS_MEMES } from './words/wordsMemes.js';
import { WORDS_TRICKY } from './words/wordsTricky.js';
import { WORDS_POP_CULTURE } from './words/wordsPopCulture.js';
import { WORDS_NIGHTMARE } from './words/wordsNightmare.js';
import { WORDS_ABSURD } from './words/wordsAbsurd.js';

export const CATEGORIES = [
  'УКР ЖИЗА 100%',
  'МЕМНИЙ СЛЕНГ І ТІКТОК',
  'ПІДВОХ І ЗЛАМ МОЗКУ',
  'КІНО, ІГРИ ТА МУЗИКА',
  'ХАРДКОР ДЛЯ ГЕНІЇВ',
  'УГАР І АБСУРД',
];

/**
 * 312 гострих, іронічних і мемних українських слів у 6 модулях (52 у кожній категорії).
 * Кожне слово має поле hostJoke для ведучого в прямому ефірі.
 */
export const WORDS = [
  ...WORDS_ZHYZA,
  ...WORDS_MEMES,
  ...WORDS_TRICKY,
  ...WORDS_POP_CULTURE,
  ...WORDS_NIGHTMARE,
  ...WORDS_ABSURD,
];
