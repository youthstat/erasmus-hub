import mouse00 from './mouse_00.png';
import mouse01 from './mouse_01.png';
import mouse02 from './mouse_02.png';
import mouse03 from './mouse_03.png';
import mouse04 from './mouse_04.png';
import mouse05 from './mouse_05.png';
import mouse06 from './mouse_06.png';
import mouse07 from './mouse_07.png';
import mouse08 from './mouse_08.png';
import mouse09 from './mouse_09.png';

import deco00 from './deco_00.png';
import deco01 from './deco_01.png';
import deco02 from './deco_02.png';
import deco04 from './deco_04.png';
import deco06 from './deco_06.png';
import deco07 from './deco_07.png';
import deco08 from './deco_08.png';
import deco09 from './deco_09.png';
import deco10 from './deco_10.png';
import deco11 from './deco_11.png';
import deco12 from './deco_12.png';
import deco14 from './deco_14.png';
import deco15 from './deco_15.png';
import deco17 from './deco_17.png';
import deco18 from './deco_18.png';
import deco20 from './deco_20.png';
import deco21 from './deco_21.png';
import deco23 from './deco_23.png';
import deco24 from './deco_24.png';
import deco25 from './deco_25.png';
import deco26 from './deco_26.png';
import deco27 from './deco_27.png';
import deco28 from './deco_28.png';
import deco29 from './deco_29.png';
import deco30 from './deco_30.png';
import deco31 from './deco_31.png';
import deco33 from './deco_33.png';
import deco35 from './deco_35.png';
import deco36 from './deco_36.png';
import deco37 from './deco_37.png';
import deco38 from './deco_38.png';
import deco39 from './deco_39.png';
import deco42 from './deco_42.png';
import deco43 from './deco_43.png';
import deco44 from './deco_44.png';
import deco45 from './deco_45.png';
import deco46 from './deco_46.png';

import { ERASMUS_SPRITES, ERASMUS_STICKERS } from '../erasmus/index.js';
import { COSTUME_BY_ID } from '../../config/costumes.js';

export const DIARY_MOUSE_STICKERS = [
  { id: 'm_notes', label: 'Journaling', src: mouse00 },
  { id: 'm_heart', label: 'Grateful', src: mouse01 },
  { id: 'm_tea', label: 'Cozy Calm', src: mouse02 },
  { id: 'm_joy', label: 'Joyful', src: mouse03 },
  { id: 'm_tired', label: 'Low Battery', src: mouse04 },
  { id: 'm_sad', label: 'Tender', src: mouse05 },
  { id: 'm_breathe', label: 'Breathe', src: mouse06 },
  { id: 'm_idea', label: 'Insight', src: mouse07 },
  { id: 'm_spa', label: 'Self-Care', src: mouse08 },
  { id: 'm_night', label: 'Night Peace', src: mouse09 },
];

export const DIARY_PATTY_STICKERS = [
  { id: 'p_wave', label: 'Patty Wave', src: ERASMUS_SPRITES.pattyWave },
  { id: 'p_happy', label: 'Patty Happy', src: ERASMUS_SPRITES.pattyHappy },
  { id: 'p_heart', label: 'Patty Heart', src: ERASMUS_SPRITES.pattyHeart },
  { id: 'p_reading', label: 'Patty Reading', src: ERASMUS_SPRITES.pattyReading },
  { id: 'p_sleep', label: 'Patty Sleep', src: ERASMUS_SPRITES.pattySleep },
  { id: 'p_glasses', label: 'Cool Patty', src: ERASMUS_SPRITES.pattyGlasses },
  { id: 'p_celebrate', label: 'Celebration', src: ERASMUS_SPRITES.pattyCelebrate },
  { id: 'p_cry', label: 'Tearful Patty', src: ERASMUS_SPRITES.pattyCry },
  { id: 'p_suitcase', label: 'Traveler', src: ERASMUS_SPRITES.pattySuitcase },
  { id: 'p_passport', label: 'Explorer', src: ERASMUS_SPRITES.pattyPassport },
  { id: 'p_trio_walk', label: 'Friends Walk', src: ERASMUS_SPRITES.trioWalk },
  { id: 'p_trio_cheer', label: 'Friends Cheer', src: ERASMUS_SPRITES.trioCheer },
];

const CURATED_COSTUME_IDS = [
  'chibi_cozy_bookworm',
  'chibi_spa_day',
  'chibi_flower_hippie',
  'chibi_gala_evening',
  'chibi_parisian_beret',
  'chibi_lofi_runner',
  'chibi_morning_rollers',
  'chibi_street_photographer',
  'chibi_explorer_braid',
  'chibi_glam_pink_fur',
  'chibi_moto_biker',
  'chibi_flapper_20s',
  'kawaii_cossack',
  'kawaii_unicorn',
  'floral_artist',
  'bunny',
  'frog',
  'bee',
  'astronaut',
  'sailor_hero',
];

export const DIARY_COSTUME_STICKERS = CURATED_COSTUME_IDS
  .map((cid) => COSTUME_BY_ID.get(cid))
  .filter(Boolean)
  .map((c) => ({ id: `c_${c.id}`, label: c.name, src: c.img }));

export const DIARY_DECO_STICKERS = [
  { id: 'd_cheese', label: 'Cheese', src: deco25 },
  { id: 'd_mug', label: 'Warm Mug', src: deco10 },
  { id: 'd_tape_plaid', label: 'Plaid Tape', src: deco26 },
  { id: 'd_tape_stars', label: 'Starry Tape', src: deco43 },
  { id: 'd_pin', label: 'Pushpin', src: deco27 },
  { id: 'd_battery', label: 'Heart Battery', src: deco44 },
  { id: 'd_scribble', label: 'Tangled Mind', src: deco42 },
  { id: 'd_bang', label: 'Important!', src: deco28 },
  { id: 'd_bow', label: 'Ribbon Bow', src: deco07 },
  { id: 'd_paw', label: 'Paw Print', src: deco30 },
  { id: 'd_speech', label: 'Love Note', src: deco12 },
  { id: 'd_daisy', label: 'Cream Daisy', src: deco01 },
  { id: 'd_tulip', label: 'Tulip', src: deco02 },
  { id: 'd_heart_tulip', label: 'Heart Tulip', src: deco18 },
  { id: 'd_flower', label: 'Blossom', src: deco20 },
  { id: 'd_fern', label: 'Fern Twig', src: deco04 },
  { id: 'd_sprig', label: 'Botanical', src: deco21 },
  { id: 'd_leaves', label: 'Olive Leaves', src: deco00 },
  { id: 'd_mint_sprig', label: 'Mint Sprig', src: deco31 },
  { id: 'd_leaf', label: 'Cozy Leaf', src: deco39 },
  { id: 'd_star_gold', label: 'Gold Star', src: deco06 },
  { id: 'd_star_orange', label: 'Orange Star', src: deco33 },
  { id: 'd_moon_c', label: 'Crescent Moon', src: deco14 },
  { id: 'd_moon_w', label: 'Half Moon', src: deco24 },
  { id: 'd_sparkle_gold', label: 'Gold Sparkle', src: deco15 },
  { id: 'd_sparkle_sm', label: 'Mini Sparkle', src: deco36 },
  { id: 'd_sparkle_tiny', label: 'Star Dot', src: deco38 },
  { id: 'd_sparkle_slate', label: 'Slate Sparkle', src: deco17 },
  { id: 'd_sparkle_dark', label: 'Dark Sparkle', src: deco09 },
  { id: 'd_sparkle_mid', label: 'Twilight Sparkle', src: deco37 },
  { id: 'd_heart_plaid', label: 'Plaid Heart', src: deco46 },
  { id: 'd_heart_pink', label: 'Blush Heart', src: deco29 },
  { id: 'd_heart_orange', label: 'Warm Heart', src: deco11 },
  { id: 'd_heart_cream', label: 'Cream Heart', src: deco23 },
  { id: 'd_heart_sage', label: 'Sage Heart', src: deco35 },
  { id: 'd_heart_slate', label: 'Slate Heart', src: deco08 },
  { id: 'd_marks', label: 'Accent Marks', src: deco45 },
  { id: 'e_campfire', label: 'Campfire', src: ERASMUS_STICKERS.campfire },
  { id: 'e_camera', label: 'Camera', src: ERASMUS_STICKERS.camera },
  { id: 'e_lantern', label: 'Lantern', src: ERASMUS_STICKERS.lantern },
];

export const ALL_DIARY_STICKERS = [
  ...DIARY_MOUSE_STICKERS,
  ...DIARY_PATTY_STICKERS,
  ...DIARY_COSTUME_STICKERS,
  ...DIARY_DECO_STICKERS,
];
export const DIARY_STICKER_BY_ID = new Map(ALL_DIARY_STICKERS.map((s) => [s.id, s]));
