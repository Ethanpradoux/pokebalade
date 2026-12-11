// Données partagées entre le service worker, le script de page et la popup.

const SPRITES_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/';
const TOTAL_POKEMON = 1025;
const TEAM_MAX = 6;
// Expérience de l'équipe : 1 point par minute à l'écran, + XP_PER_CATCH par capture
const EVOLVE_XP = 40;
const XP_PER_CATCH = 3;

const REGIONS = [
  { key: 'kanto',  name: 'Kanto',  gen: 1, start: 1,   end: 151,  starters: [1, 4, 7] },
  { key: 'johto',  name: 'Johto',  gen: 2, start: 152, end: 251,  starters: [152, 155, 158] },
  { key: 'hoenn',  name: 'Hoenn',  gen: 3, start: 252, end: 386,  starters: [252, 255, 258] },
  { key: 'sinnoh', name: 'Sinnoh', gen: 4, start: 387, end: 493,  starters: [387, 390, 393] },
  { key: 'unys',   name: 'Unys',   gen: 5, start: 494, end: 649,  starters: [495, 498, 501] },
  { key: 'kalos',  name: 'Kalos',  gen: 6, start: 650, end: 721,  starters: [650, 653, 656] },
  { key: 'alola',  name: 'Alola',  gen: 7, start: 722, end: 809,  starters: [722, 725, 728] },
  { key: 'galar',  name: 'Galar & Hisui', gen: 8, start: 810, end: 905, starters: [810, 813, 816] },
  { key: 'paldea', name: 'Paldea', gen: 9, start: 906, end: 1025, starters: [906, 909, 912] },
];

const LEGENDARY = [
  144, 145, 146, 150, 243, 244, 245, 249, 250, 377, 378, 379, 380, 381, 382, 383, 384,
  480, 481, 482, 483, 484, 485, 486, 487, 488, 638, 639, 640, 641, 642, 643, 644, 645, 646,
  716, 717, 718, 772, 773, 785, 786, 787, 788, 789, 790, 791, 792, 800,
  888, 889, 890, 891, 892, 894, 895, 896, 897, 898, 905,
  1001, 1002, 1003, 1004, 1007, 1008, 1014, 1015, 1016, 1017, 1024,
];
const MYTHICAL = [
  151, 251, 385, 386, 489, 490, 491, 492, 493, 494, 647, 648, 649,
  719, 720, 721, 801, 802, 807, 808, 809, 893, 1025,
];
const ULTRA_BEASTS = [793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806];

// Probabilités d'apparition
const SPAWN_RATES = { mythical: 0.01, legendary: 0.035 };

const TYPES_FR = {
  normal: 'Normal', fire: 'Feu', water: 'Eau', grass: 'Plante', electric: 'Électrik', ice: 'Glace',
  fighting: 'Combat', poison: 'Poison', ground: 'Sol', flying: 'Vol', psychic: 'Psy', bug: 'Insecte',
  rock: 'Roche', ghost: 'Spectre', dragon: 'Dragon', dark: 'Ténèbres', steel: 'Acier', fairy: 'Fée',
};
const TYPE_COLORS = {
  normal: '#9fa19f', fire: '#e62829', water: '#2980ef', grass: '#3fa129', electric: '#fac000', ice: '#3dcef3',
  fighting: '#ff8000', poison: '#9141cb', ground: '#915121', flying: '#81b9ef', psychic: '#ef4179', bug: '#91a119',
  rock: '#afa981', ghost: '#704170', dragon: '#5060e1', dark: '#624d4e', steel: '#60a1b8', fairy: '#ef70ef',
};

const hasType = (c, ...t) => c.p.types.some((x) => t.includes(x));

// Les Balls se débloquent avec le nombre total de captures.
// mod(c) renvoie le multiplicateur de capture ; c = { p: infos du Pokémon, turn, caughtBefore, hour, total, asleep, teamIds, id }
const BALLS = [
  { key: 'poke-ball', name: 'Poké Ball', unlock: 0, desc: 'La Ball classique. ×1', mod: () => 1 },
  { key: 'great-ball', name: 'Super Ball', unlock: 3, desc: 'Meilleure que la Poké Ball. ×1,5', mod: () => 1.5 },
  { key: 'premier-ball', name: 'Honor Ball', unlock: 8, desc: 'Une Poké Ball en tenue de gala. ×1', mod: () => 1 },
  { key: 'heal-ball', name: 'Soin Ball', unlock: 12, desc: 'Douce et apaisante. ×1', mod: () => 1 },
  { key: 'net-ball', name: 'Filet Ball', unlock: 16, desc: '×3,5 sur les types Eau et Insecte.', mod: (c) => (hasType(c, 'water', 'bug') ? 3.5 : 1) },
  { key: 'nest-ball', name: 'Faiblo Ball', unlock: 20, desc: '×3 sur les Pokémon non évolués.', mod: (c) => (!c.p.evolvesFrom ? 3 : 1) },
  { key: 'dive-ball', name: 'Scuba Ball', unlock: 25, desc: '×3,5 sur les types Eau et Glace.', mod: (c) => (hasType(c, 'water', 'ice') ? 3.5 : 1) },
  { key: 'ultra-ball', name: 'Hyper Ball', unlock: 30, desc: 'Très performante. ×2', mod: () => 2 },
  { key: 'quick-ball', name: 'Rapide Ball', unlock: 35, desc: '×5 si c\'est le premier lancer.', mod: (c) => (c.turn === 0 ? 5 : 1) },
  { key: 'dusk-ball', name: 'Sombre Ball', unlock: 40, desc: '×3 la nuit (19h–6h) ou sur Spectre et Ténèbres.', mod: (c) => (c.hour >= 19 || c.hour < 6 || hasType(c, 'ghost', 'dark') ? 3 : 1) },
  { key: 'timer-ball', name: 'Chrono Ball', unlock: 45, desc: 'Plus efficace à chaque lancer (jusqu\'à ×4).', mod: (c) => Math.min(4, 1 + c.turn * 0.3) },
  { key: 'repeat-ball', name: 'Bis Ball', unlock: 50, desc: '×3,5 sur un Pokémon déjà capturé.', mod: (c) => (c.caughtBefore ? 3.5 : 1) },
  { key: 'luxury-ball', name: 'Luxe Ball', unlock: 60, desc: 'Une Ball de grand luxe. ×1', mod: () => 1 },
  { key: 'level-ball', name: 'Niveau Ball', unlock: 70, desc: 'Plus tu as de captures, plus elle est forte (jusqu\'à ×4).', mod: (c) => Math.min(4, 1 + c.total / 150) },
  { key: 'lure-ball', name: 'Appât Ball', unlock: 80, desc: '×4 sur le type Eau.', mod: (c) => (hasType(c, 'water') ? 4 : 1) },
  { key: 'moon-ball', name: 'Lune Ball', unlock: 90, desc: '×4 sur les types Fée et Psy.', mod: (c) => (hasType(c, 'fairy', 'psychic') ? 4 : 1) },
  { key: 'friend-ball', name: 'Copain Ball', unlock: 100, desc: 'Le Pokémon capturé t\'adore tout de suite. ×1', mod: () => 1 },
  { key: 'master-ball', name: 'Master Ball', unlock: 100, limited: true, desc: 'Capture à coup sûr. Tu en gagnes une toutes les 100 captures.', mod: () => Infinity },
  { key: 'love-ball', name: 'Love Ball', unlock: 110, desc: '×8 sur une espèce présente dans ton équipe.', mod: (c) => (c.teamIds.includes(c.id) ? 8 : 1) },
  { key: 'heavy-ball', name: 'Masse Ball', unlock: 120, desc: 'Plus le Pokémon est lourd, mieux c\'est (jusqu\'à ×4).', mod: (c) => (c.p.weight >= 3000 ? 4 : c.p.weight >= 2000 ? 3 : c.p.weight >= 1000 ? 2 : 1) },
  { key: 'fast-ball', name: 'Speed Ball', unlock: 130, desc: '×4 sur les Pokémon rapides (Vitesse ≥ 100).', mod: (c) => (c.p.speed >= 100 ? 4 : 1) },
  { key: 'sport-ball', name: 'Compét\'Ball', unlock: 140, desc: '×1,5, et ×3 sur le type Insecte.', mod: (c) => (hasType(c, 'bug') ? 3 : 1.5) },
  { key: 'safari-ball', name: 'Safari Ball', unlock: 150, desc: '×1,5, et ×2,5 sur Plante et Sol.', mod: (c) => (hasType(c, 'grass', 'ground') ? 2.5 : 1.5) },
  { key: 'dream-ball', name: 'Rêve Ball', unlock: 175, desc: '×4 sur un Pokémon endormi.', mod: (c) => (c.asleep ? 4 : 1) },
  { key: 'beast-ball', name: 'Ultra Ball', unlock: 200, desc: '×5 sur les Ultra-Chimères, ×0,1 sur les autres.', mod: (c) => (c.p.ub ? 5 : 0.1) },
  { key: 'park-ball', name: 'Parc Ball', unlock: 225, desc: '×2,5 sur les Pokémon de Kanto.', mod: (c) => (c.id <= 151 ? 2.5 : 1) },
  { key: 'cherish-ball', name: 'Mémoire Ball', unlock: 250, desc: 'Réservée aux grands dresseurs. ×2', mod: () => 2 },
];

// La Master Ball est disponible dès qu'on en possède une (même gagnée par une quête)
function availableBalls(state) {
  return BALLS.filter((b) => (b.limited ? masterStock(state) > 0 : state.total >= b.unlock));
}
function masterStock(state) {
  return Math.max(0, Math.floor((state.total || 0) / 100) + (state.masterBonus || 0) - (state.masterUsed || 0));
}
// Le site (ou un de ses sous-domaines) est-il dans la liste des sites masqués ?
function isSiteBlocked(blocked, hostname) {
  return (blocked || []).some((h) => hostname === h || hostname.endsWith('.' + h));
}
function regionOf(id) {
  return REGIONS.find((r) => id >= r.start && id <= r.end);
}
function staticSprite(id, shiny) {
  return `${SPRITES_BASE}pokemon/${shiny ? 'shiny/' : ''}${id}.png`;
}
function animSprite(id, shiny) {
  return `${SPRITES_BASE}pokemon/other/showdown/${shiny ? 'shiny/' : ''}${id}.gif`;
}
function ballSprite(key) {
  return `${SPRITES_BASE}items/${key}.png`;
}
