import { SPRITES } from '../components/mascot/sprites.js';
import { HUB_STICKERS } from '../assets/stickers/index.js';

import witch from '../assets/costumes/witch.webp';
import vampire from '../assets/costumes/vampire.webp';
import tracksuit from '../assets/costumes/tracksuit.webp';
import ballerina from '../assets/costumes/ballerina.webp';
import plumber_red from '../assets/costumes/plumber_red.webp';
import ghost from '../assets/costumes/ghost.webp';

import sailor_hero from '../assets/costumes/sailor_hero.webp';
import electric from '../assets/costumes/electric.webp';
import forest_spirit from '../assets/costumes/forest_spirit.webp';
import kitty_overalls from '../assets/costumes/kitty_overalls.webp';
import cyber_gamer from '../assets/costumes/cyber_gamer.webp';
import secret_agent from '../assets/costumes/secret_agent.webp';
import detective from '../assets/costumes/detective.webp';

import floral_artist from '../assets/costumes/floral_artist.webp';
import calavera from '../assets/costumes/calavera.webp';
import luchador from '../assets/costumes/luchador.webp';
import golden_sari from '../assets/costumes/golden_sari.webp';
import flamenco from '../assets/costumes/flamenco.webp';
import parisian from '../assets/costumes/parisian.webp';
import musketeer from '../assets/costumes/musketeer.webp';

import roman_toga from '../assets/costumes/roman_toga.webp';
import bunny from '../assets/costumes/bunny.webp';
import cow from '../assets/costumes/cow.webp';
import bee from '../assets/costumes/bee.webp';
import frog from '../assets/costumes/frog.webp';
import shark from '../assets/costumes/shark.webp';
import dino from '../assets/costumes/dino.webp';

import devil from '../assets/costumes/devil.webp';
import angel from '../assets/costumes/angel.webp';
import black_cat from '../assets/costumes/black_cat.webp';
import pirate from '../assets/costumes/pirate.webp';
import cowboy from '../assets/costumes/cowboy.webp';
import pink_cowgirl from '../assets/costumes/pink_cowgirl.webp';
import astronaut from '../assets/costumes/astronaut.webp';

import pastel_gamer from '../assets/costumes/pastel_gamer.webp';
import wizard_student from '../assets/costumes/wizard_student.webp';
import ninja from '../assets/costumes/ninja.webp';
import panda from '../assets/costumes/panda.webp';
import dark_queen from '../assets/costumes/dark_queen.webp';
import punk from '../assets/costumes/punk.webp';
import alien from '../assets/costumes/alien.webp';

// Newly added & enhanced Kawaii costumes
import kawaii_squid_triangle from '../assets/costumes/kawaii_squid_triangle.webp';
import kawaii_squid_square from '../assets/costumes/kawaii_squid_square.webp';
import kawaii_squid_circle from '../assets/costumes/kawaii_squid_circle.webp';
import kawaii_squid_player from '../assets/costumes/kawaii_squid_player.webp';
import kawaii_harry_wand from '../assets/costumes/kawaii_harry_wand.webp';
import kawaii_wizard_scarf from '../assets/costumes/kawaii_wizard_scarf.webp';
import kawaii_dark_cloak from '../assets/costumes/kawaii_dark_cloak.webp';
import kawaii_spider from '../assets/costumes/kawaii_spider.webp';
import kawaii_iron from '../assets/costumes/kawaii_iron.webp';
import kawaii_loki from '../assets/costumes/kawaii_loki.webp';
import kawaii_panther from '../assets/costumes/kawaii_panther.webp';
import kawaii_explorer from '../assets/costumes/kawaii_explorer.webp';
import kawaii_freddy from '../assets/costumes/kawaii_freddy.webp';
import kawaii_karate from '../assets/costumes/kawaii_karate.webp';
import kawaii_cossack from '../assets/costumes/kawaii_cossack.webp';
import kawaii_mib from '../assets/costumes/kawaii_mib.webp';
import kawaii_hazmat from '../assets/costumes/kawaii_hazmat.webp';
import kawaii_rogue from '../assets/costumes/kawaii_rogue.webp';
import kawaii_king from '../assets/costumes/kawaii_king.webp';
import kawaii_queen from '../assets/costumes/kawaii_queen.webp';
import kawaii_sailor_boy from '../assets/costumes/kawaii_sailor_boy.webp';
import kawaii_unicorn from '../assets/costumes/kawaii_unicorn.webp';
import kawaii_ladybug from '../assets/costumes/kawaii_ladybug.webp';

// Street, Cinema & Cozy Lifestyle Chibi Collection (16 characters)
import chibi_explorer_braid from '../assets/costumes/chibi_explorer_braid.webp';
import chibi_gothic_bride from '../assets/costumes/chibi_gothic_bride.webp';
import chibi_glam_pink_fur from '../assets/costumes/chibi_glam_pink_fur.webp';
import chibi_noir_bob from '../assets/costumes/chibi_noir_bob.webp';
import chibi_yellow_tracksuit from '../assets/costumes/chibi_yellow_tracksuit.webp';
import chibi_parisian_beret from '../assets/costumes/chibi_parisian_beret.webp';
import chibi_flapper_20s from '../assets/costumes/chibi_flapper_20s.webp';
import chibi_cozy_bookworm from '../assets/costumes/chibi_cozy_bookworm.webp';
import chibi_leopard_chic from '../assets/costumes/chibi_leopard_chic.webp';
import chibi_lofi_runner from '../assets/costumes/chibi_lofi_runner.webp';
import chibi_morning_rollers from '../assets/costumes/chibi_morning_rollers.webp';
import chibi_moto_biker from '../assets/costumes/chibi_moto_biker.webp';
import chibi_flower_hippie from '../assets/costumes/chibi_flower_hippie.webp';
import chibi_gala_evening from '../assets/costumes/chibi_gala_evening.webp';
import chibi_spa_day from '../assets/costumes/chibi_spa_day.webp';
import chibi_street_photographer from '../assets/costumes/chibi_street_photographer.webp';

// Starter solid colors (free for everyone)
export const FREE_BACKGROUNDS = [
  { id: 'sun', hex: '#FFE600', label: 'Sun Yellow', kind: 'color', free: true, pricePts: 0, priceCoins: 0 },
  { id: 'pink', hex: '#FDB5D0', label: 'Berry Pink', kind: 'color', free: true, pricePts: 0, priceCoins: 0 },
  { id: 'neon', hex: '#00E676', label: 'Neon Mint', kind: 'color', free: true, pricePts: 0, priceCoins: 0 },
  { id: 'lilac', hex: '#B89CFF', label: 'Lilac', kind: 'color', free: true, pricePts: 0, priceCoins: 0 },
  { id: 'sky', hex: '#5CE1E6', label: 'Sky Cyan', kind: 'color', free: true, pricePts: 0, priceCoins: 0 },
  { id: 'orange', hex: '#FF6E2D', label: 'Tangerine', kind: 'color', free: true, pricePts: 0, priceCoins: 0 },
  { id: 'cobalt', hex: '#2E5BFF', label: 'Cobalt Blue', kind: 'color', free: true, pricePts: 0, priceCoins: 0 },
  { id: 'white', hex: '#FFFFFF', label: 'Crisp White', kind: 'color', free: true, pricePts: 0, priceCoins: 0 },
];

// Purchasable gradient backgrounds
export const PAID_GRADIENT_BACKGROUNDS = [
  { id: 'grad_sunset', gradient: 'linear-gradient(135deg, #FF6E2D 0%, #FFE600 100%)', label: 'Sunset Glow', kind: 'gradient', free: false, pricePts: 15, priceCoins: 1500 },
  { id: 'grad_cyber', gradient: 'linear-gradient(135deg, #2E5BFF 0%, #EC4899 100%)', label: 'Cyber Pop', kind: 'gradient', free: false, pricePts: 15, priceCoins: 1500 },
  { id: 'grad_aurora', gradient: 'linear-gradient(135deg, #00E676 0%, #5CE1E6 55%, #B89CFF 100%)', label: 'Aurora Mint', kind: 'gradient', free: false, pricePts: 15, priceCoins: 1500 },
  { id: 'grad_velvet', gradient: 'linear-gradient(135deg, #1E1B4B 0%, #7E22CE 58%, #FDB5D0 100%)', label: 'Starlight Velvet', kind: 'gradient', free: false, pricePts: 15, priceCoins: 1500 },
  { id: 'grad_peach', gradient: 'linear-gradient(135deg, #FFAD87 0%, #FDB5D0 55%, #FFF1CC 100%)', label: 'Peach Sorbet', kind: 'gradient', free: false, pricePts: 15, priceCoins: 1500 },
  { id: 'grad_matcha', gradient: 'linear-gradient(135deg, #D9F99D 0%, #34D399 55%, #0D9488 100%)', label: 'Matcha Breeze', kind: 'gradient', free: false, pricePts: 15, priceCoins: 1500 },
  { id: 'grad_lavender', gradient: 'linear-gradient(135deg, #C084FC 0%, #818CF8 50%, #38BDF8 100%)', label: 'Dreamy Sky', kind: 'gradient', free: false, pricePts: 15, priceCoins: 1500 },
  { id: 'grad_midnight', gradient: 'linear-gradient(135deg, #0F172A 0%, #312E81 55%, #FF2E54 100%)', label: 'Midnight Neon', kind: 'gradient', free: false, pricePts: 15, priceCoins: 1500 },
];

export const CUSTOM_COLOR_PRICE = { pts: 10, game2048: 1000 };

export const MOUSE_BACKGROUNDS = [
  ...FREE_BACKGROUNDS,
  ...PAID_GRADIENT_BACKGROUNDS,
];

export const BG_BY_ID = new Map(MOUSE_BACKGROUNDS.map((b) => [b.id, b]));
export const BG_BY_HEX = new Map(
  MOUSE_BACKGROUNDS.filter((b) => b.hex).map((b) => [b.hex.toLowerCase(), b]),
);

export function normalizeHex(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^custom:/i, '');
  return /^#[0-9a-f]{6}$/i.test(cleaned) ? cleaned.toUpperCase() : null;
}

export function customColorId(hex) {
  const norm = normalizeHex(hex);
  return norm ? `custom:${norm}` : null;
}

export function findBgEntry(bgValue) {
  if (!bgValue) return MOUSE_BACKGROUNDS[0];
  const raw = String(bgValue).trim();
  const preset = BG_BY_ID.get(raw) || BG_BY_HEX.get(raw.toLowerCase());
  if (preset) return preset;

  const customHex = normalizeHex(raw);
  if (customHex) {
    const matchingStarter = BG_BY_HEX.get(customHex.toLowerCase());
    if (matchingStarter) return matchingStarter;
    return {
      id: `custom:${customHex}`,
      hex: customHex,
      label: `Custom ${customHex}`,
      kind: 'custom',
      free: false,
      pricePts: CUSTOM_COLOR_PRICE.pts,
      priceCoins: CUSTOM_COLOR_PRICE.game2048,
    };
  }
  return null;
}

export function bgStorageValue(bgEntryOrRaw) {
  if (!bgEntryOrRaw) return '#FFE600';
  if (typeof bgEntryOrRaw === 'string') {
    const found = findBgEntry(bgEntryOrRaw);
    return found ? (found.hex || found.id) : bgEntryOrRaw;
  }
  return bgEntryOrRaw.hex || bgEntryOrRaw.id;
}

// Existing mouse looks used across the hub windows — all FREE
const FREE_CLASSIC_ITEMS = [
  { id: 'plain', name: 'Plain Mouse', img: SPRITES.hello.src, cat: 'classic', free: true },
  { id: 'win_love', name: 'Heart Rattie', img: SPRITES.love.src, cat: 'classic', free: true },
  { id: 'win_wave', name: 'Happy Wave', img: SPRITES.wave.src, cat: 'classic', free: true },
  { id: 'win_watch', name: 'Schedule Keeper', img: SPRITES.watch1.src, cat: 'classic', free: true },
  { id: 'win_gift', name: 'Secret Gift', img: SPRITES.gift1.src, cat: 'classic', free: true },
  { id: 'win_mafia', name: 'Killer Agent', img: SPRITES.mafia1.src, cat: 'classic', free: true },
  { id: 'win_oscar', name: 'Oscar Star', img: SPRITES.oscar1.src, cat: 'classic', free: true },
  { id: 'win_guilty', name: 'Punishment Box', img: SPRITES.guilty1.src, cat: 'classic', free: true },
  { id: 'win_2048', name: '2048 Gamer', img: SPRITES.play2048_1.src, cat: 'classic', free: true },
  { id: 'win_gossip', name: 'Gossip Whisper', img: SPRITES.gossip1.src, cat: 'classic', free: true },
  { id: 'win_reflect', name: 'Reflection Sage', img: SPRITES.reflect1.src, cat: 'classic', free: true },
  { id: 'win_thief', name: 'Sneaky Heist', img: SPRITES.thief1.src, cat: 'classic', free: true },
];

// All separately cut & enhanced costumes — all PAID
const NEW_PAID_ITEMS = [
  // Row 0
  { id: 'witch', name: 'Witch Cloak', img: witch, cat: 'spooky' },
  { id: 'vampire', name: 'Vampire Count', img: vampire, cat: 'spooky' },
  { id: 'tracksuit', name: 'Street Tracksuit', img: tracksuit, cat: 'pop' },
  { id: 'ballerina', name: 'Pink Ballerina', img: ballerina, cat: 'culture' },
  { id: 'plumber_red', name: 'Red Plumber', img: plumber_red, cat: 'pop' },
  { id: 'ghost', name: 'Spooky Ghost', img: ghost, cat: 'spooky' },

  // Row 1
  { id: 'sailor_hero', name: 'Sailor Hero', img: sailor_hero, cat: 'pop' },
  { id: 'electric', name: 'Electric Mouse', img: electric, cat: 'pop' },
  { id: 'forest_spirit', name: 'Forest Spirit', img: forest_spirit, cat: 'animals' },
  { id: 'kitty_overalls', name: 'Kitty Overalls', img: kitty_overalls, cat: 'pop' },
  { id: 'cyber_gamer', name: 'Cyber Gamer', img: cyber_gamer, cat: 'pop' },
  { id: 'secret_agent', name: 'Secret Agent', img: secret_agent, cat: 'adventure' },
  { id: 'detective', name: 'Detective', img: detective, cat: 'adventure' },

  // Row 2
  { id: 'floral_artist', name: 'Floral Artist', img: floral_artist, cat: 'culture' },
  { id: 'calavera', name: 'Calavera Fiesta', img: calavera, cat: 'culture' },
  { id: 'luchador', name: 'Luchador', img: luchador, cat: 'culture' },
  { id: 'golden_sari', name: 'Golden Sari', img: golden_sari, cat: 'culture' },
  { id: 'flamenco', name: 'Flamenco Dancer', img: flamenco, cat: 'culture' },
  { id: 'parisian', name: 'Parisian Baker', img: parisian, cat: 'culture' },
  { id: 'musketeer', name: 'Musketeer', img: musketeer, cat: 'adventure' },

  // Row 3
  { id: 'roman_toga', name: 'Roman Toga', img: roman_toga, cat: 'culture' },
  { id: 'bunny', name: 'Bunny Hoodie', img: bunny, cat: 'animals' },
  { id: 'cow', name: 'Spotted Cow', img: cow, cat: 'animals' },
  { id: 'bee', name: 'Honey Bee', img: bee, cat: 'animals' },
  { id: 'frog', name: 'Frog Onesie', img: frog, cat: 'animals' },
  { id: 'shark', name: 'Shark Hoodie', img: shark, cat: 'animals' },
  { id: 'dino', name: 'Little Dino', img: dino, cat: 'animals' },

  // Row 4
  { id: 'devil', name: 'Little Devil', img: devil, cat: 'spooky' },
  { id: 'angel', name: 'Guardian Angel', img: angel, cat: 'spooky' },
  { id: 'black_cat', name: 'Black Cat', img: black_cat, cat: 'animals' },
  { id: 'pirate', name: 'Pirate Captain', img: pirate, cat: 'adventure' },
  { id: 'cowboy', name: 'Sheriff Cowboy', img: cowboy, cat: 'adventure' },
  { id: 'pink_cowgirl', name: 'Pink Cowgirl', img: pink_cowgirl, cat: 'adventure' },
  { id: 'astronaut', name: 'Astronaut', img: astronaut, cat: 'adventure' },

  // Row 5
  { id: 'pastel_gamer', name: 'Pastel Gamer', img: pastel_gamer, cat: 'pop' },
  { id: 'wizard_student', name: 'Magic Student', img: wizard_student, cat: 'spooky' },
  { id: 'ninja', name: 'Shadow Ninja', img: ninja, cat: 'adventure' },
  { id: 'panda', name: 'Panda Onesie', img: panda, cat: 'animals' },
  { id: 'dark_queen', name: 'Dark Queen', img: dark_queen, cat: 'spooky' },
  { id: 'punk', name: 'Punk Rocker', img: punk, cat: 'pop' },
  { id: 'alien', name: 'Space Alien', img: alien, cat: 'adventure' },

  // Newly added & enhanced Kawaii collection
  { id: 'kawaii_cossack', name: 'Ukrainian Costume', img: kawaii_cossack, cat: 'culture' },
  { id: 'kawaii_unicorn', name: 'Rainbow Unicorn', img: kawaii_unicorn, cat: 'animals' },
  { id: 'kawaii_spider', name: 'Spider-Mouse', img: kawaii_spider, cat: 'pop' },
  { id: 'kawaii_iron', name: 'Iron Armor Mouse', img: kawaii_iron, cat: 'pop' },
  { id: 'kawaii_loki', name: 'Horned Trickster', img: kawaii_loki, cat: 'pop' },
  { id: 'kawaii_panther', name: 'Panther Hero', img: kawaii_panther, cat: 'pop' },
  { id: 'kawaii_karate', name: 'Karate Master', img: kawaii_karate, cat: 'culture' },
  { id: 'kawaii_king', name: 'Royal King', img: kawaii_king, cat: 'culture' },
  { id: 'kawaii_queen', name: 'Royal Princess', img: kawaii_queen, cat: 'culture' },
  { id: 'kawaii_sailor_boy', name: 'Harbor Sailor', img: kawaii_sailor_boy, cat: 'adventure' },
  { id: 'kawaii_squid_triangle', name: 'Triangle Guard', img: kawaii_squid_triangle, cat: 'pop' },
  { id: 'kawaii_squid_square', name: 'Square Officer', img: kawaii_squid_square, cat: 'pop' },
  { id: 'kawaii_squid_circle', name: 'Pink Circle Guard', img: kawaii_squid_circle, cat: 'pop' },
  { id: 'kawaii_squid_player', name: 'Player 007 Suit', img: kawaii_squid_player, cat: 'pop' },
  { id: 'kawaii_harry_wand', name: 'Magic Wand Student', img: kawaii_harry_wand, cat: 'spooky' },
  { id: 'kawaii_wizard_scarf', name: 'Scarf Wizard', img: kawaii_wizard_scarf, cat: 'spooky' },
  { id: 'kawaii_dark_cloak', name: 'Shadow Cloak', img: kawaii_dark_cloak, cat: 'spooky' },
  { id: 'kawaii_mib', name: 'Shades Agent', img: kawaii_mib, cat: 'adventure' },
  { id: 'kawaii_explorer', name: 'Fedora Explorer', img: kawaii_explorer, cat: 'adventure' },
  { id: 'kawaii_hazmat', name: 'Lab Hazmat', img: kawaii_hazmat, cat: 'adventure' },
  { id: 'kawaii_rogue', name: 'Hooded Rogue', img: kawaii_rogue, cat: 'adventure' },
  { id: 'kawaii_freddy', name: 'Striped Nightmare', img: kawaii_freddy, cat: 'spooky' },
  { id: 'kawaii_ladybug', name: 'Ladybug Onesie', img: kawaii_ladybug, cat: 'animals' },

  // Street, Cinema & Cozy Lifestyle Chibi Collection (16 characters)
  { id: 'chibi_explorer_braid', name: 'Tomb Explorer', img: chibi_explorer_braid, cat: 'adventure' },
  { id: 'chibi_gothic_bride', name: 'Gothic Bride', img: chibi_gothic_bride, cat: 'spooky' },
  { id: 'chibi_glam_pink_fur', name: 'Glam Pink Fur', img: chibi_glam_pink_fur, cat: 'pop' },
  { id: 'chibi_noir_bob', name: 'Noir Film Bob', img: chibi_noir_bob, cat: 'pop' },
  { id: 'chibi_yellow_tracksuit', name: 'Katana Tracksuit', img: chibi_yellow_tracksuit, cat: 'pop' },
  { id: 'chibi_parisian_beret', name: 'Parisian Beret', img: chibi_parisian_beret, cat: 'culture' },
  { id: 'chibi_flapper_20s', name: 'Roaring 20s Flapper', img: chibi_flapper_20s, cat: 'culture' },
  { id: 'chibi_cozy_bookworm', name: 'Cozy Bookworm', img: chibi_cozy_bookworm, cat: 'culture' },
  { id: 'chibi_leopard_chic', name: 'Leopard Chic', img: chibi_leopard_chic, cat: 'pop' },
  { id: 'chibi_lofi_runner', name: 'Lo-Fi Runner', img: chibi_lofi_runner, cat: 'pop' },
  { id: 'chibi_morning_rollers', name: 'Morning Rollers', img: chibi_morning_rollers, cat: 'culture' },
  { id: 'chibi_moto_biker', name: 'Moto Biker', img: chibi_moto_biker, cat: 'adventure' },
  { id: 'chibi_flower_hippie', name: 'Flower Hippie', img: chibi_flower_hippie, cat: 'culture' },
  { id: 'chibi_gala_evening', name: 'Gala Gown', img: chibi_gala_evening, cat: 'culture' },
  { id: 'chibi_spa_day', name: 'Cucumber Spa', img: chibi_spa_day, cat: 'culture' },
  { id: 'chibi_street_photographer', name: 'Street Photographer', img: chibi_street_photographer, cat: 'adventure' },
].map((item) => ({ ...item, free: false }));

export const FREE_COSTUME_COUNT = FREE_CLASSIC_ITEMS.length;
export const COSTUMES = [...FREE_CLASSIC_ITEMS, ...NEW_PAID_ITEMS];
export const COSTUME_BY_ID = new Map(COSTUMES.map((c) => [c.id, c]));

export const COSTUME_CATEGORIES = [
  { id: 'all', label: `All (${COSTUMES.length})`, sticker: HUB_STICKERS.badgeStar },
  { id: 'classic', label: `Free Classics (${FREE_CLASSIC_ITEMS.length})`, sticker: HUB_STICKERS.wardrobeClassic },
  { id: 'owned', label: 'My wardrobe', sticker: HUB_STICKERS.wardrobeBanner },
  { id: 'spooky', label: 'Spooky & Magic', sticker: HUB_STICKERS.wardrobeSpooky },
  { id: 'pop', label: 'Heroes & Pop', sticker: HUB_STICKERS.wardrobeHeroes },
  { id: 'culture', label: 'World & Style', sticker: HUB_STICKERS.wardrobeWorld },
  { id: 'animals', label: 'Animals', sticker: HUB_STICKERS.wardrobeAnimals },
  { id: 'adventure', label: 'Adventure', sticker: HUB_STICKERS.wardrobeAdventure },
];

/**
 * Escalating outfit unlock pricing:
 * Increases linearly by +5 PTS (+500 Outfit Coins) each purchase:
 * 1st purchase (boughtCount = 0): 30 PTS  or  3,000 Outfit Coins
 * 2nd purchase (boughtCount = 1): 35 PTS  or  3,500 Outfit Coins
 * 3rd purchase (boughtCount = 2): 40 PTS  or  4,000 Outfit Coins
 * 4th purchase (boughtCount = 3): 45 PTS  or  4,500 Outfit Coins...
 */
export function nextCostumePrice(boughtCount = 0) {
  const n = Math.max(0, Math.floor(Number(boughtCount) || 0));
  return {
    pts: 30 + n * 5,
    game2048: 3000 + n * 500,
  };
}
