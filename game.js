// Règles du jeu partagées : baies, amitié, quêtes, séries, succès, ambiances, combats.

const BERRIES = [
  { key: 'razz', item: 'razz-berry', name: 'Baie Framby', desc: 'Donnée à un Pokémon sauvage : capture ×1,5 et il ne s\'enfuit plus.' },
  { key: 'oran', item: 'oran-berry', name: 'Baie Oran', desc: 'Donne +10 XP à un Pokémon de ton équipe.' },
  { key: 'pecha', item: 'pecha-berry', name: 'Baie Pêcha', desc: 'Donne beaucoup d\'amitié à un de tes Pokémon.' },
];
const BERRY_XP = 10;
const BERRY_FRIEND = 25;

const FRIEND_MAX = 250;
const heartsOf = (f) => Math.min(5, Math.floor((f || 0) / 50));
const friendKey = (id, shiny) => `${id}|${shiny ? 1 : 0}`;

function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function yesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

// ---------- Quêtes quotidiennes ----------
const QUEST_TYPES = ['normal', 'water', 'grass', 'bug', 'flying', 'fire', 'poison', 'psychic'];

// Les 3 quêtes du jour sont tirées à partir de la date
function dailyQuests(day) {
  let h = 2166136261;
  for (const ch of day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const rnd = (n) => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return (h >>> 16) % n;
  };
  const others = [
    { kind: 'type', arg: QUEST_TYPES[rnd(QUEST_TYPES.length)], goal: 2 },
    { kind: 'pet', goal: 5 },
    { kind: 'berry', goal: 2 },
    { kind: 'battle', goal: 2 },
    { kind: 'throw', goal: 8 },
  ];
  const list = [{ kind: 'catch', goal: 3 + rnd(3) }];
  while (list.length < 3) list.push(others.splice(rnd(others.length), 1)[0]);
  const rewards = ['razz', 'oran', 'pecha'];
  return { day, bonus: false, list: list.map((q, i) => ({ ...q, n: 0, reward: rewards[i] })) };
}

function questLabel(q) {
  switch (q.kind) {
    case 'catch': return `Attrape ${q.goal} Pokémon`;
    case 'type': return `Attrape ${q.goal} Pokémon de type ${TYPES_FR[q.arg]}`;
    case 'pet': return `Caresse ton équipe ${q.goal} fois`;
    case 'berry': return `Donne ${q.goal} baies`;
    case 'battle': return `Combats ${q.goal} Pokémon sauvages`;
    case 'throw': return `Lance ${q.goal} Balls`;
    default: return '';
  }
}

// Série de jours consécutifs avec au moins une capture
function currentStreak(s) {
  const st = s.streak || {};
  return st.last === dayKey() || st.last === yesterdayKey() ? st.count : 0;
}

// ---------- Succès et badges ----------
const caughtCount = (s) => Object.keys(s.caught).length;
const bestFriend = (s) => Math.max(0, ...Object.values(s.friend || {}));

const ACHIEVEMENTS = [
  { id: 'first', icon: '🎯', name: 'Premier pas', desc: 'Attrape ton premier Pokémon', value: (s) => s.total, goal: 1 },
  { id: 'c10', icon: '🥉', name: 'Dresseur', desc: '10 captures', value: (s) => s.total, goal: 10 },
  { id: 'c50', icon: '🥈', name: 'Dresseur confirmé', desc: '50 captures', value: (s) => s.total, goal: 50 },
  { id: 'c100', icon: '🥇', name: 'Champion', desc: '100 captures', value: (s) => s.total, goal: 100 },
  { id: 'c500', icon: '👑', name: 'Maître Pokémon', desc: '500 captures', value: (s) => s.total, goal: 500 },
  { id: 'dex100', icon: '📖', name: 'Chercheur', desc: '100 espèces différentes', value: caughtCount, goal: 100 },
  { id: 'shiny', icon: '✨', name: 'Ça brille !', desc: 'Attrape un chromatique', value: (s) => s.stats.shinyCaught, goal: 1 },
  { id: 'shiny10', icon: '🌟', name: 'Chasseur de shiny', desc: '10 chromatiques', value: (s) => s.stats.shinyCaught, goal: 10 },
  { id: 'legend', icon: '🐉', name: 'Légende vivante', desc: 'Attrape un légendaire', value: (s) => s.stats.legendCaught, goal: 1 },
  { id: 'team', icon: '🤝', name: 'Au complet', desc: '6 Pokémon dans ton équipe', value: (s) => s.team.length, goal: TEAM_MAX },
  { id: 'evo', icon: '🧬', name: 'Métamorphose', desc: 'Fais évoluer un Pokémon', value: (s) => s.stats.evolutions, goal: 1 },
  { id: 'evo10', icon: '🔬', name: 'Éleveur', desc: '10 évolutions', value: (s) => s.stats.evolutions, goal: 10 },
  { id: 'friend', icon: '💖', name: 'Meilleurs amis', desc: 'Atteins 5 cœurs avec un Pokémon', value: bestFriend, goal: FRIEND_MAX },
  { id: 'battle', icon: '⚔️', name: 'Combattant', desc: 'Combats 25 Pokémon sauvages', value: (s) => s.stats.battles, goal: 25 },
  { id: 'berry', icon: '🍓', name: 'Jardinier', desc: 'Ramasse 30 baies', value: (s) => s.stats.berriesFound, goal: 30 },
  { id: 'quests', icon: '📜', name: 'Aventurier', desc: 'Termine 20 quêtes', value: (s) => s.stats.questsDone, goal: 20 },
  { id: 'streak7', icon: '🔥', name: 'Une semaine de feu', desc: 'Série de 7 jours', value: (s) => (s.streak ? s.streak.best : 0), goal: 7 },
  { id: 'streak30', icon: '☄️', name: 'Inarrêtable', desc: 'Série de 30 jours', value: (s) => (s.streak ? s.streak.best : 0), goal: 30 },
  { id: 'focus', icon: '🧘', name: 'Concentré', desc: 'Termine 5 sessions de concentration', value: (s) => s.stats.focusDone, goal: 5 },
  // Un badge par région complétée
  ...REGIONS.map((r) => ({
    id: 'badge-' + r.key,
    badge: r,
    name: `Badge ${r.name}`,
    desc: `Complète le Pokédex de ${r.name}`,
    value: (s) => {
      let n = 0;
      for (let i = r.start; i <= r.end; i++) if (s.caught[i]) n++;
      return n;
    },
    goal: r.end - r.start + 1,
  })),
];

const BADGE_COLORS = ['#9aa3ad', '#d4a72c', '#2f9e6e', '#4c7bd9', '#4a4e57', '#d6528b', '#f08c2e', '#8a4fd1', '#d9402f'];

// ---------- Ambiances : biomes, jour/nuit, saisons ----------
const BIOMES = [
  { name: 'Centrale (code)', sites: ['github.com', 'gitlab.com', 'stackoverflow.com', 'developer.mozilla.org', 'intra.epitech.eu'], types: ['electric', 'steel'] },
  { name: 'Scène (vidéo et musique)', sites: ['youtube.com', 'twitch.tv', 'netflix.com', 'spotify.com', 'deezer.com'], types: ['normal', 'fairy', 'fighting'] },
  { name: 'Bibliothèque (savoir)', sites: ['wikipedia.org', 'wiktionary.org', 'scholar.google.com', 'claude.ai'], types: ['psychic', 'ghost'] },
  { name: 'Prairie (réseaux sociaux)', sites: ['reddit.com', 'x.com', 'twitter.com', 'instagram.com', 'tiktok.com', 'discord.com', 'facebook.com'], types: ['grass', 'bug', 'flying'] },
  { name: 'Mine (boutiques)', sites: ['amazon.fr', 'amazon.com', 'ebay.fr', 'leboncoin.fr', 'vinted.fr', 'aliexpress.com'], types: ['rock', 'ground', 'steel'] },
  { name: 'Océan (voyages)', sites: ['booking.com', 'airbnb.fr', 'sncf-connect.com', 'blablacar.fr', 'tripadvisor.fr'], types: ['water', 'flying'] },
  { name: 'Antre (jeux vidéo)', sites: ['steampowered.com', 'steamcommunity.com', 'epicgames.com', 'jeuxvideo.com', 'itch.io'], types: ['dragon', 'dark', 'fire'] },
];
const biomeFor = (host) => BIOMES.find((b) => isSiteBlocked(b.sites, host || '')) || null;

function timeOfDay(d = new Date()) {
  const h = d.getHours();
  return h >= 20 || h < 6
    ? { name: 'Nuit', icon: '🌙', types: ['ghost', 'dark', 'psychic'] }
    : { name: 'Jour', icon: '☀️', types: ['grass', 'normal', 'bug', 'flying'] };
}
function seasonOf(d = new Date()) {
  const m = d.getMonth(); // 0 = janvier
  if (m === 11 || m < 2) return { name: 'Hiver', icon: '❄️', types: ['ice', 'steel'] };
  if (m < 5) return { name: 'Printemps', icon: '🌸', types: ['grass', 'fairy', 'bug'] };
  if (m < 8) return { name: 'Été', icon: '🏖️', types: ['fire', 'water', 'ground'] };
  return { name: 'Automne', icon: '🍂', types: ['ghost', 'poison', 'dark'] };
}
// Ambiances actives selon les réglages et le site visité
function ambiances(settings, host) {
  const out = [];
  if (settings.biomes) {
    const b = biomeFor(host);
    if (b) out.push({ ...b, icon: '🗺️' });
  }
  if (settings.dayNight) out.push(timeOfDay());
  if (settings.seasons) out.push(seasonOf());
  return out;
}

// ---------- Combats : table des types ----------
// attaque -> [super efficace contre, peu efficace contre, sans effet sur]
const TYPE_CHART = {
  normal: ['', 'rock steel', 'ghost'],
  fire: ['grass ice bug steel', 'fire water rock dragon', ''],
  water: ['fire ground rock', 'water grass dragon', ''],
  grass: ['water ground rock', 'fire grass poison flying bug dragon steel', ''],
  electric: ['water flying', 'electric grass dragon', 'ground'],
  ice: ['grass ground flying dragon', 'fire water ice steel', ''],
  fighting: ['normal ice rock dark steel', 'poison flying psychic bug fairy', 'ghost'],
  poison: ['grass fairy', 'poison ground rock ghost', 'steel'],
  ground: ['fire electric poison rock steel', 'grass bug', 'flying'],
  flying: ['grass fighting bug', 'electric rock steel', ''],
  psychic: ['fighting poison', 'psychic steel', 'dark'],
  bug: ['grass psychic dark', 'fire fighting poison flying ghost steel fairy', ''],
  rock: ['fire ice flying bug', 'fighting ground steel', ''],
  ghost: ['psychic ghost', 'dark', 'normal'],
  dragon: ['dragon', 'steel', 'fairy'],
  dark: ['psychic ghost', 'fighting dark fairy', ''],
  steel: ['ice rock fairy', 'fire water electric steel', ''],
  fairy: ['fighting dragon dark', 'fire poison steel', ''],
};
function effectiveness(attack, defenders) {
  const [strong, weak, none] = (TYPE_CHART[attack] || ['', '', '']).map((x) => x.split(' '));
  return defenders.reduce((m, d) => m * (none.includes(d) ? 0 : strong.includes(d) ? 2 : weak.includes(d) ? 0.5 : 1), 1);
}

// ---------- Combats : calcul des dégâts comme dans les jeux ----------
// Sans système de niveaux, tous les Pokémon combattent au niveau 50.
const BATTLE_LEVEL = 50;
const maxHpOf = (stats) => stats.hp + 75;
const statOf = (base) => base + 20;
// Attaque de secours pour les Pokémon qui n'ont aucune attaque offensive (Métamorph...)
const STRUGGLE = { name: 'Lutte', type: 'normal', power: 50, accuracy: null, special: false, minHits: 1, maxHits: 1, typeless: true };

// Les amis tapent plus souvent un coup critique : 1 chance sur 24, jusqu'à 1 sur 8 à 5 cœurs
const critChance = (hearts) => 1 / (24 - Math.min(5, hearts || 0) * 3.2);

// attacker et defender : { types, stats }. Renvoie les dégâts en points de vie.
function computeDamage(attacker, defender, move, hearts = 0, random = Math.random) {
  const eff = move.typeless ? 1 : effectiveness(move.type, defender.types);
  if (move.accuracy && random() * 100 >= move.accuracy) return { miss: true, damage: 0, eff, crit: false, hits: 0 };
  if (eff === 0) return { miss: false, damage: 0, eff, crit: false, hits: 0 };
  const atk = statOf(move.special ? attacker.stats.spa : attacker.stats.atk);
  const def = statOf(move.special ? defender.stats.spd : defender.stats.def);
  const stab = !move.typeless && attacker.types.includes(move.type) ? 1.5 : 1;
  const min = move.minHits || 1;
  const hits = min + Math.floor(random() * ((move.maxHits || min) - min + 1));
  let damage = 0;
  let crit = false;
  for (let i = 0; i < hits; i++) {
    const isCrit = random() < critChance(hearts);
    crit = crit || isCrit;
    const base = Math.floor(Math.floor(((2 * BATTLE_LEVEL) / 5 + 2) * move.power * atk / def) / 50) + 2;
    const roll = 0.85 + random() * 0.15;
    damage += Math.max(1, Math.floor(base * stab * eff * (isCrit ? 1.5 : 1) * roll));
  }
  return { miss: false, damage, eff, crit, hits };
}
