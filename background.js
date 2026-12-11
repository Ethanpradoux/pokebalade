importScripts('data.js', 'game.js');

const CACHE_NAME = 'pokebalade-v2';
const PMD_BASE = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/';
const CRIES_BASE = 'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/';

const DEFAULT_STATS = {
  encounters: 0,   // Pokémon sauvages rencontrés
  shinySeen: 0,
  thrown: 0,       // Balls lancées
  balls: {},       // ball -> nombre de lancers
  fled: 0,
  shinyCaught: 0,
  legendCaught: 0,
  evolutions: 0,
  minutes: 0,      // minutes passées avec l'équipe à l'écran
  battles: 0,
  ko: 0,           // Pokémon sauvages mis K.O.
  berriesFound: 0,
  questsDone: 0,
  focusDone: 0,
  daily: {},       // 'AAAA-MM-JJ' -> captures
  since: null,
};

const DEFAULT_STATE = {
  region: null,
  caught: {},   // id -> { n: nombre, s: nombre de shiny, t: date 1re capture, b: ball de la 1re capture }
  seen: {},     // id -> true
  total: 0,
  masterUsed: 0,
  masterBonus: 0,   // Master Balls gagnées par les quêtes et les séries
  bag: { razz: 5, oran: 3, pecha: 3 },
  friend: {},       // "id|shiny" -> amitié (0 à FRIEND_MAX)
  lastPet: {},      // "id|shiny" -> date de la dernière caresse comptée
  lastBerry: 0,
  quests: null,
  streak: { count: 0, best: 0, last: '' },
  achievements: {}, // id -> date d'obtention
  focus: null,      // { until, minutes }
  notice: null,     // { id, items } : messages à afficher sur la page
  team: [],     // Pokémon à l'écran : [{ id, shiny, xp, ready }], 6 au maximum
  lastTick: 0,
  lastEvolution: null,
  stats: DEFAULT_STATS,
  settings: { enabled: true, freq: 'normal', companion: true, shinyRate: 150, sound: true, cries: true, volume: 50, blocked: [], biomes: false, dayNight: false, seasons: false },
};

function normalize(s) {
  s = s || {};
  const d = structuredClone(DEFAULT_STATE);
  const out = {
    ...d,
    ...s,
    settings: { ...d.settings, ...(s.settings || {}) },
    stats: { ...d.stats, ...(s.stats || {}) },
    bag: { ...d.bag, ...(s.bag || {}) },
  };
  // Nouvelles quêtes chaque jour
  if (!out.quests || out.quests.day !== dayKey()) out.quests = dailyQuests(dayKey());
  // Ancienne version : un seul compagnon
  if (!Array.isArray(s.team)) out.team = s.companion ? [s.companion] : [];
  delete out.companion;
  if (!out.stats.since) out.stats.since = Date.now();
  return out;
}

async function getState() {
  const { state } = await chrome.storage.local.get('state');
  return normalize(state);
}

// Messages à afficher après la modification en cours
let pending = [];
const notify = (text) => pending.push(text);

function checkAchievements(s) {
  const won = ACHIEVEMENTS.filter((a) => !s.achievements[a.id] && a.value(s) >= a.goal);
  for (const a of won) s.achievements[a.id] = Date.now();
  if (won.length > 3) notify(`🏆 ${won.length} succès débloqués ! Va voir l'onglet Succès.`);
  else for (const a of won) notify(`🏆 Succès débloqué : ${a.name} !`);
}

function addBerry(s, key, n = 1) {
  s.bag[key] = (s.bag[key] || 0) + n;
}
const berryName = (key) => (BERRIES.find((b) => b.key === key) || BERRIES[0]).name;

function questEvent(s, kind, types) {
  for (const q of s.quests.list) {
    if (q.kind !== kind || q.n >= q.goal) continue;
    if (kind === 'type' && !(types || []).includes(q.arg)) continue;
    q.n++;
    if (q.n >= q.goal) {
      s.stats.questsDone++;
      addBerry(s, q.reward, 2);
      notify(`📜 Quête terminée : ${questLabel(q)} ! +2 ${berryName(q.reward)}`);
    }
  }
  if (!s.quests.bonus && s.quests.list.every((q) => q.n >= q.goal)) {
    s.quests.bonus = true;
    s.masterBonus++;
    notify('🎁 Toutes les quêtes du jour sont terminées : tu gagnes une Master Ball !');
  }
}

function updateStreak(s) {
  const day = dayKey();
  if (s.streak.last === day) return;
  const count = s.streak.last === yesterdayKey() ? s.streak.count + 1 : 1;
  s.streak = { count, best: Math.max(s.streak.best, count), last: day };
  const n = Math.min(5, count);
  const key = BERRIES[count % BERRIES.length].key;
  addBerry(s, key, n);
  notify(`🔥 Série de ${count} jour${count > 1 ? 's' : ''} ! +${n} ${berryName(key)}`);
  if (count % 7 === 0) {
    s.masterBonus++;
    notify('🎁 Une semaine de plus sans t\'arrêter : tu gagnes une Master Ball !');
  }
}

function addFriend(s, id, shiny, n) {
  const k = friendKey(id, shiny);
  const before = s.friend[k] || 0;
  s.friend[k] = Math.min(FRIEND_MAX, before + n);
  return { before: heartsOf(before), after: heartsOf(s.friend[k]) };
}

// File d'attente : toutes les écritures de l'état passent ici, une à la fois.
let queue = Promise.resolve();
function withState(fn) {
  const p = queue.then(async () => {
    const s = await getState();
    pending = [];
    const result = await fn(s);
    checkAchievements(s);
    if (pending.length) s.notice = { id: Date.now() + Math.random(), at: Date.now(), items: pending };
    await chrome.storage.local.set({ state: s });
    return result;
  });
  queue = p.catch(() => {});
  return p;
}

// ---------- Téléchargements mis en cache ----------
async function cachedFetch(url) {
  const cache = await caches.open(CACHE_NAME);
  let res = await cache.match(url);
  if (res) return res;
  try {
    res = await fetch(url);
  } catch (e) {
    return null;
  }
  if (!res.ok) return null;
  await cache.put(url, res.clone());
  return res;
}

function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

async function fetchDataUrl(urls) {
  for (const url of urls) {
    const res = await cachedFetch(url);
    if (!res) continue;
    const buf = await res.arrayBuffer();
    if (!buf.byteLength) continue;
    const type = url.endsWith('.gif') ? 'image/gif' : url.endsWith('.ogg') ? 'audio/ogg' : 'image/png';
    return `data:${type};base64,${toBase64(buf)}`;
  }
  return null;
}

async function fetchJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} -> ${r.status}`);
  return r.json();
}

// ---------- Infos Pokémon (PokéAPI) ----------
const infoMem = new Map();
let dexQueue = Promise.resolve();

async function getInfo(id) {
  if (infoMem.has(id)) return infoMem.get(id);
  const { dex = {} } = await chrome.storage.local.get('dex');
  if (dex[id] && dex[id].chain) {
    infoMem.set(id, dex[id]);
    return dex[id];
  }
  const [sp, pk] = await Promise.all([
    fetchJson(`https://pokeapi.co/api/v2/pokemon-species/${id}`),
    fetchJson(`https://pokeapi.co/api/v2/pokemon/${id}`),
  ]);
  const lang = (arr, key) =>
    (arr.find((x) => x.language.name === 'fr') || arr.find((x) => x.language.name === 'en') || {})[key] || '';
  const speed = (pk.stats.find((s) => s.stat.name === 'speed') || {}).base_stat || 0;
  const info = {
    id,
    name: lang(sp.names, 'name') || pk.name,
    genus: lang(sp.genera, 'genus'),
    cr: sp.capture_rate,
    types: pk.types.map((t) => t.type.name),
    weight: pk.weight,
    speed,
    evolvesFrom: !!sp.evolves_from_species,
    baby: sp.is_baby,
    legendary: sp.is_legendary,
    mythical: sp.is_mythical,
    ub: ULTRA_BEASTS.includes(id),
    slug: sp.name,
    chain: sp.evolution_chain ? sp.evolution_chain.url : '',
  };
  infoMem.set(id, info);
  dexQueue = dexQueue.then(async () => {
    const { dex = {} } = await chrome.storage.local.get('dex');
    dex[id] = info;
    await chrome.storage.local.set({ dex });
  }).catch(() => {});
  return info;
}

// ---------- Données de combat : statistiques réelles et 4 attaques ----------
// Attaques écartées : elles sacrifient le lanceur ou ne marchent que sous condition
const SKIPPED_MOVES = ['self-destruct', 'explosion', 'misty-explosion', 'final-gambit', 'last-resort', 'dream-eater',
  'snore', 'synchronoise', 'future-sight', 'doom-desire', 'focus-punch', 'steel-beam', 'mind-blown', 'belch', 'burn-up', 'fake-out'];
const moveMem = new Map();

async function getMove(name) {
  if (moveMem.has(name)) return moveMem.get(name);
  const d = await fetchJson(`https://pokeapi.co/api/v2/move/${name}`);
  const fr = d.names.find((n) => n.language.name === 'fr');
  const move = {
    slug: name,
    name: fr ? fr.name : name,
    type: d.type.name,
    power: d.power,
    accuracy: d.accuracy,
    special: d.damage_class.name === 'special',
    minHits: (d.meta && d.meta.min_hits) || 1,
    maxHits: (d.meta && d.meta.max_hits) || 1,
  };
  moveMem.set(name, move);
  return move;
}

// Choisit 4 attaques offensives : les plus fortes de son type, puis d'autres types pour varier
function chooseMoves(moves, types, stats) {
  const score = (m) => m.power * ((m.minHits + m.maxHits) / 2) * ((m.accuracy || 100) / 100)
    * (types.includes(m.type) ? 1.5 : 1) * statOf(m.special ? stats.spa : stats.atk);
  const sorted = moves.filter((m) => m.power > 0).sort((a, b) => score(b) - score(a));
  const chosen = [];
  const add = (m) => { if (m && chosen.length < 4 && !chosen.includes(m)) chosen.push(m); };
  for (const t of types) add(sorted.find((m) => m.type === t));
  for (const m of sorted) if (!chosen.some((c) => c.type === m.type)) add(m);
  for (const m of sorted) add(m);
  return chosen;
}

const battleMem = new Map();
let battleQueue = Promise.resolve();
async function getBattle(id) {
  if (battleMem.has(id)) return battleMem.get(id);
  const { battle = {} } = await chrome.storage.local.get('battle');
  if (battle[id]) {
    battleMem.set(id, battle[id]);
    return battle[id];
  }
  const pk = await fetchJson(`https://pokeapi.co/api/v2/pokemon/${id}`);
  const base = (n) => (pk.stats.find((s) => s.stat.name === n) || {}).base_stat || 50;
  const stats = { hp: base('hp'), atk: base('attack'), def: base('defense'), spa: base('special-attack'), spd: base('special-defense') };
  const types = pk.types.map((t) => t.type.name);
  const learnedBy = (method) => pk.moves
    .filter((m) => m.version_group_details.some((v) => v.move_learn_method.name === method))
    .map((m) => m.move.name)
    .filter((n) => !SKIPPED_MOVES.includes(n));
  const load = async (names) => (await Promise.all(names.map((n) => getMove(n).catch(() => null)))).filter(Boolean);
  let moves = await load(learnedBy('level-up'));
  // Pas assez d'attaques apprises en montant de niveau : on complète avec les CT
  if (moves.filter((m) => m.power > 0).length < 4) moves = moves.concat(await load(learnedBy('machine').slice(0, 30)));
  const unique = [...new Map(moves.map((m) => [m.slug, m])).values()];
  const chosen = chooseMoves(unique, types, stats);
  const data = { id, types, stats, moves: chosen.length ? chosen : [STRUGGLE] };
  // Sans réseau, aucune attaque n'a pu être chargée : on ne garde pas ce résultat
  if (!moves.length) return data;
  battleMem.set(id, data);
  battleQueue = battleQueue.then(async () => {
    const { battle: all = {} } = await chrome.storage.local.get('battle');
    all[id] = data;
    await chrome.storage.local.set({ battle: all });
  }).catch(() => {});
  return data;
}

// Évolutions possibles (espèces suivantes dans la chaîne)
const evoMem = new Map();
async function getEvolutions(id) {
  if (evoMem.has(id)) return evoMem.get(id);
  const info = await getInfo(id);
  if (!info.chain) return [];
  const chain = await fetchJson(info.chain);
  const idOf = (url) => Number(url.split('/').filter(Boolean).pop());
  let next = [];
  const walk = (node) => {
    if (node.species.name === info.slug) {
      next = node.evolves_to.map((n) => idOf(n.species.url)).filter((i) => i <= TOTAL_POKEMON);
      return true;
    }
    return node.evolves_to.some(walk);
  };
  walk(chain.chain);
  evoMem.set(id, next);
  return next;
}

// ---------- Sprites animés (Pokémon Mystery Dungeon) ----------
const PMD_ANIMS = ['Walk', 'Idle', 'Sleep', 'Hop'];

async function getPmd(id, shiny) {
  const dir = `${PMD_BASE}${String(id).padStart(4, '0')}/${shiny ? '0000/0001/' : ''}`;
  const res = await cachedFetch(dir + 'AnimData.xml');
  if (!res) return null;
  const xml = await res.text();
  const tag = (b, t) => {
    const m = b.match(new RegExp(`<${t}>([^<]*)</${t}>`));
    return m ? m[1].trim() : '';
  };
  const parsed = {};
  for (const b of xml.split('<Anim>').slice(1)) {
    parsed[tag(b, 'Name')] = {
      copy: tag(b, 'CopyOf'),
      fw: Number(tag(b, 'FrameWidth')),
      fh: Number(tag(b, 'FrameHeight')),
      durations: [...b.matchAll(/<Duration>(\d+)<\/Duration>/g)].map((m) => Number(m[1])),
    };
  }
  const anims = {};
  await Promise.all(PMD_ANIMS.map(async (name) => {
    let src = name;
    let a = parsed[name];
    for (let i = 0; a && a.copy && i < 5; i++) { src = a.copy; a = parsed[src]; }
    if (!a || !a.fw || !a.fh || !a.durations.length) return;
    const sheet = await fetchDataUrl([`${dir}${src}-Anim.png`]);
    if (sheet) anims[name.toLowerCase()] = { sheet, fw: a.fw, fh: a.fh, durations: a.durations };
  }));
  return anims.walk ? anims : null;
}

async function monPayload(id, shiny) {
  const [info, pmd] = await Promise.all([getInfo(id), getPmd(id, shiny).catch(() => null)]);
  let sprite = null;
  if (!pmd) sprite = await fetchDataUrl([animSprite(id, shiny), staticSprite(id, shiny), staticSprite(id, false)]);
  if (!pmd && !sprite) return null;
  return { id, shiny: !!shiny, info, pmd, sprite };
}

async function ballSprites(keys) {
  const out = {};
  await Promise.all(keys.map(async (k) => {
    out[k] = await fetchDataUrl([ballSprite(k), ballSprite('poke-ball')]);
  }));
  return out;
}

async function getCry(id) {
  for (const url of [`${CRIES_BASE}latest/${id}.ogg`, `${CRIES_BASE}legacy/${id}.ogg`]) {
    const res = await cachedFetch(url);
    if (res) return toBase64(await res.arrayBuffer());
  }
  return null;
}

// ---------- Apparitions ----------
// Liste des Pokémon d'un type (PokéAPI), pour les biomes, le jour/nuit et les saisons
const typeMem = new Map();
async function idsOfType(type) {
  if (typeMem.has(type)) return typeMem.get(type);
  const res = await cachedFetch(`https://pokeapi.co/api/v2/type/${type}`);
  if (!res) return new Set();
  const data = await res.json();
  const set = new Set(data.pokemon.map((p) => Number(p.pokemon.url.split('/').filter(Boolean).pop())));
  typeMem.set(type, set);
  return set;
}

// 70 % du temps, une des ambiances actives choisit quels types apparaissent
async function applyAmbiance(pool, settings, host) {
  const active = ambiances(settings, host);
  if (!active.length || Math.random() > 0.7) return pool;
  const a = active[Math.floor(Math.random() * active.length)];
  const sets = await Promise.all(a.types.map((t) => idsOfType(t).catch(() => new Set())));
  const filtered = pool.filter((i) => sets.some((set) => set.has(i)));
  return filtered.length ? filtered : pool;
}

async function pickId(state, host, rare) {
  const reg = REGIONS.find((r) => r.key === state.region) || REGIONS[0];
  const ids = [];
  for (let i = reg.start; i <= reg.end; i++) ids.push(i);
  const myth = ids.filter((i) => MYTHICAL.includes(i));
  const leg = ids.filter((i) => LEGENDARY.includes(i) || ULTRA_BEASTS.includes(i));
  const normal = ids.filter((i) => !MYTHICAL.includes(i) && !LEGENDARY.includes(i) && !ULTRA_BEASTS.includes(i));

  const r = Math.random();
  let pool = normal;
  if (rare && (leg.length || myth.length)) pool = [...leg, ...myth];
  else {
    if (r < SPAWN_RATES.mythical && myth.length) pool = myth;
    else if (r < SPAWN_RATES.mythical + SPAWN_RATES.legendary && leg.length) pool = leg;
    pool = await applyAmbiance(pool, state.settings, host);
  }

  // Petit coup de pouce : 60 % de chances de tomber sur un Pokémon pas encore capturé
  const missing = pool.filter((i) => !state.caught[i]);
  if (missing.length && Math.random() < 0.6) pool = missing;
  return pool[Math.floor(Math.random() * pool.length)];
}

// rare = récompense du mode concentration : légendaire ou fabuleux, 5× plus de chances d'être chromatique
async function spawn(host, rare) {
  const state = await getState();
  if (!state.region) return null;
  if (!rare && state.focus) return null;
  const id = await pickId(state, host, rare);
  const shiny = Math.random() < (rare ? 5 : 1) / (state.settings.shinyRate || 150);
  const payload = await monPayload(id, shiny);
  if (!payload) return null;
  withState((s) => {
    s.seen[id] = true;
    s.stats.encounters++;
    if (shiny) s.stats.shinySeen++;
  });
  return { ...payload, asleep: !rare && Math.random() < 0.15 };
}

// ---------- Équipe : expérience et évolutions ----------
async function refreshReady(s) {
  for (const t of s.team) {
    t.xp = t.xp || 0;
    if (t.xp >= EVOLVE_XP && !t.ready && !t.final) {
      const evos = await getEvolutions(t.id).catch(() => null);
      if (evos === null) continue; // pas de réseau : on réessaiera
      if (evos.length) t.ready = true;
      else t.final = true;
    }
  }
  updateBadge(s);
}

function updateBadge(s) {
  if (!s.region) {
    chrome.action.setBadgeBackgroundColor({ color: '#e3350d' });
    chrome.action.setBadgeText({ text: '!' });
  } else if (s.team.some((t) => t.ready)) {
    chrome.action.setBadgeBackgroundColor({ color: '#3b82f6' });
    chrome.action.setBadgeText({ text: '↑' });
  } else {
    chrome.action.setBadgeText({ text: '' });
  }
}

function giveXp(s, n) {
  for (const t of s.team) t.xp = (t.xp || 0) + n;
}

function addCaught(s, id, shiny, ball) {
  const isNew = !s.caught[id];
  const c = s.caught[id] || { n: 0, s: 0, t: Date.now(), b: ball };
  c.n++;
  if (shiny) c.s++;
  s.caught[id] = c;
  s.seen[id] = true;
  return isNew;
}

async function registerCatch(s, { id, shiny, ball }) {
  const prev = s.total;
  const isNew = addCaught(s, id, shiny, ball);
  s.total++;
  const day = dayKey();
  s.stats.daily[day] = (s.stats.daily[day] || 0) + 1;
  if (shiny) s.stats.shinyCaught++;
  if (LEGENDARY.includes(id) || MYTHICAL.includes(id) || ULTRA_BEASTS.includes(id)) s.stats.legendCaught++;
  if (!s.team.length) s.team.push({ id, shiny: !!shiny, xp: 0 });
  giveXp(s, XP_PER_CATCH);
  if (ball === 'friend-ball') addFriend(s, id, shiny, 150);
  updateStreak(s);
  const info = await getInfo(id).catch(() => null);
  questEvent(s, 'catch');
  if (info) questEvent(s, 'type', info.types);
  await refreshReady(s);

  const unlocked = BALLS.filter((b) => b.unlock > prev && b.unlock <= s.total && !b.limited).map((b) => b.name);
  const masterGained = Math.floor(s.total / 100) > Math.floor(prev / 100);
  let regionDone = null;
  const reg = regionOf(id);
  if (isNew && reg) {
    let all = true;
    for (let i = reg.start; i <= reg.end && all; i++) if (!s.caught[i]) all = false;
    if (all) regionDone = reg.name;
  }
  return { isNew, total: s.total, unlocked, masterGained, regionDone };
}

async function evolve(s, { id, shiny, to }) {
  const t = s.team.find((x) => x.id === id && !!x.shiny === !!shiny);
  if (!t || !t.ready) return { ok: false };
  const evos = await getEvolutions(id);
  if (!evos.includes(to)) return { ok: false };
  const from = s.caught[id];
  addCaught(s, to, shiny, from ? from.b : 'poke-ball');
  t.id = to;
  t.xp = 0;
  t.ready = false;
  t.final = false;
  // L'amitié suit le Pokémon quand il évolue
  addFriend(s, to, shiny, s.friend[friendKey(id, shiny)] || 0);
  s.stats.evolutions++;
  s.lastEvolution = { from: id, to, shiny: !!shiny, at: Date.now() };
  await refreshReady(s);
  return { ok: true };
}

// ---------- Messages ----------
async function handle(msg) {
  switch (msg.type) {
    case 'getState': return getState();
    case 'spawn': return spawn(msg.host, false);
    case 'mon': return monPayload(msg.id, msg.shiny);
    case 'info': return getInfo(msg.id);
    case 'battleData': return getBattle(msg.id);
    case 'cry': return getCry(msg.id);
    case 'balls': return ballSprites(msg.keys || []);
    case 'caught': return withState((s) => registerCatch(s, msg));
    case 'throw':
      return withState((s) => {
        const ball = BALLS.find((b) => b.key === msg.ball);
        if (!ball || (!ball.limited && s.total < ball.unlock)) return { ok: false };
        if (ball.limited) {
          if (masterStock(s) <= 0) return { ok: false };
          s.masterUsed++;
        }
        s.stats.thrown++;
        s.stats.balls[msg.ball] = (s.stats.balls[msg.ball] || 0) + 1;
        questEvent(s, 'throw');
        return { ok: true };
      });
    case 'fled': return withState((s) => { s.stats.fled++; });
    case 'teamTick':
      return withState(async (s) => {
        const now = Date.now();
        if (now - (s.lastTick || 0) < 55000 || !s.team.length) return false;
        s.lastTick = now;
        s.stats.minutes++;
        giveXp(s, 1);
        // Toutes les 10 minutes ensemble, l'amitié grandit
        if (s.stats.minutes % 10 === 0) for (const t of s.team) addFriend(s, t.id, t.shiny, 3);
        // Un ami fidèle (3 cœurs ou plus) rapporte parfois une baie
        const friends = s.team.filter((t) => heartsOf(s.friend[friendKey(t.id, t.shiny)]) >= 3);
        if (friends.length && Math.random() < 0.04) {
          const f = friends[Math.floor(Math.random() * friends.length)];
          const berry = BERRIES[Math.floor(Math.random() * BERRIES.length)];
          addBerry(s, berry.key);
          const info = await getInfo(f.id).catch(() => null);
          notify(`🎁 ${info ? info.name : 'Ton ami'} t'a rapporté une ${berry.name} !`);
        }
        await refreshReady(s);
        return true;
      });
    case 'pet':
      return withState((s) => {
        if (!s.team.some((t) => t.id === msg.id && !!t.shiny === !!msg.shiny)) return null;
        const k = friendKey(msg.id, msg.shiny);
        const now = Date.now();
        // Une caresse compte toutes les 15 secondes par Pokémon
        if (now - (s.lastPet[k] || 0) < 15000) return null;
        s.lastPet[k] = now;
        const h = addFriend(s, msg.id, msg.shiny, 3);
        questEvent(s, 'pet');
        return { hearts: h.after, levelUp: h.after > h.before };
      });
    case 'useBerry':
      return withState(async (s) => {
        if (!(s.bag[msg.key] > 0)) return { ok: false };
        if (msg.key === 'oran') {
          const t = s.team.find((x) => x.id === msg.id && !!x.shiny === !!msg.shiny);
          if (!t || t.final || t.ready) return { ok: false };
          t.xp = (t.xp || 0) + BERRY_XP;
        } else if (msg.key === 'pecha') {
          if (!s.caught[msg.id] || (s.friend[friendKey(msg.id, msg.shiny)] || 0) >= FRIEND_MAX) return { ok: false };
          addFriend(s, msg.id, msg.shiny, BERRY_FRIEND);
        } else if (msg.key !== 'razz') {
          return { ok: false };
        }
        s.bag[msg.key]--;
        questEvent(s, 'berry');
        await refreshReady(s);
        return { ok: true };
      });
    case 'pickBerry':
      return withState((s) => {
        if (!BERRIES.some((b) => b.key === msg.key) || Date.now() - s.lastBerry < 20000) return { ok: false };
        s.lastBerry = Date.now();
        addBerry(s, msg.key);
        s.stats.berriesFound++;
        return { ok: true, n: s.bag[msg.key] };
      });
    case 'battle':
      return withState(async (s) => {
        if (msg.first) {
          s.stats.battles++;
          questEvent(s, 'battle');
        }
        if (msg.ko) s.stats.ko++;
        const t = s.team.find((x) => x.id === msg.id && !!x.shiny === !!msg.shiny);
        if (t) t.xp = (t.xp || 0) + 1;
        await refreshReady(s);
        return { ok: true };
      });
    case 'startFocus':
      return withState((s) => { s.focus = { until: Date.now() + 25 * 60000, minutes: 25 }; });
    case 'stopFocus':
      return withState((s) => { s.focus = null; });
    case 'claimFocus': {
      // Un seul onglet reçoit la récompense
      const won = await withState((s) => {
        if (!s.focus || Date.now() < s.focus.until) return false;
        s.focus = null;
        s.stats.focusDone++;
        notify('🧘 Concentration réussie ! Un Pokémon rare vient te féliciter.');
        return true;
      });
      return won ? spawn(msg.host, true) : null;
    }
    case 'export': return { app: 'pokebalade', version: 2, date: new Date().toISOString(), state: await getState() };
    case 'import': {
      const clean = sanitizeImport(msg.data);
      if (!clean) return { ok: false };
      await withState((s) => {
        for (const k of Object.keys(s)) delete s[k];
        Object.assign(s, clean);
        updateBadge(s);
      });
      return { ok: true, total: clean.total, species: Object.keys(clean.caught).length };
    }
    case 'evolutions': {
      const ids = await getEvolutions(msg.id);
      return Promise.all(ids.map(async (i) => ({ id: i, name: (await getInfo(i)).name })));
    }
    case 'evolve': return withState((s) => evolve(s, msg));
    case 'setRegion':
      await withState((s) => { s.region = msg.region; });
      chrome.action.setBadgeText({ text: '' });
      return true;
    case 'setSettings': return withState((s) => { Object.assign(s.settings, msg.settings); });
    case 'setTeam':
      return withState(async (s) => {
        // On garde l'expérience des Pokémon qui restent dans l'équipe
        s.team = (msg.team || []).slice(0, TEAM_MAX).map((t) => {
          const old = s.team.find((x) => x.id === t.id && !!x.shiny === !!t.shiny);
          return old || { id: t.id, shiny: !!t.shiny, xp: 0 };
        });
        await refreshReady(s);
      });
    case 'reset': {
      const fresh = normalize(null);
      await chrome.storage.local.set({ state: fresh });
      updateBadge(fresh);
      return true;
    }
    default: return null;
  }
}

// Un fichier importé peut avoir été modifié : on ne garde que des valeurs attendues
function sanitizeImport(data) {
  const raw = data && data.app === 'pokebalade' && data.state;
  if (!raw || typeof raw !== 'object' || !raw.caught) return null;
  const int = (v, max = 1e13) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
  const obj = (v) => (v && typeof v === 'object' ? v : {});
  const validId = (v) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= TOTAL_POKEMON;
  const ballKey = (k) => BALLS.some((b) => b.key === k);
  const dateStr = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
  const out = normalize(null);

  out.region = REGIONS.some((r) => r.key === raw.region) ? raw.region : null;
  for (const [id, c] of Object.entries(obj(raw.caught))) {
    if (validId(id) && c) out.caught[Number(id)] = { n: int(c.n) || 1, s: int(c.s), t: int(c.t), b: ballKey(c.b) ? c.b : 'poke-ball' };
  }
  for (const id of Object.keys(obj(raw.seen))) if (validId(id)) out.seen[Number(id)] = true;
  for (const k of ['total', 'masterUsed', 'masterBonus']) out[k] = int(raw[k]);
  out.team = (Array.isArray(raw.team) ? raw.team : [])
    .filter((t) => t && validId(t.id))
    .slice(0, TEAM_MAX)
    .map((t) => ({ id: Number(t.id), shiny: !!t.shiny, xp: int(t.xp, 1e6), ready: !!t.ready, final: !!t.final }));

  const st = obj(raw.stats);
  for (const k of Object.keys(DEFAULT_STATS)) if (k !== 'balls' && k !== 'daily') out.stats[k] = int(st[k]);
  out.stats.since = int(st.since) || Date.now();
  out.stats.balls = {};
  for (const [k, v] of Object.entries(obj(st.balls))) if (ballKey(k)) out.stats.balls[k] = int(v);
  out.stats.daily = {};
  for (const [k, v] of Object.entries(obj(st.daily))) if (dateStr(k)) out.stats.daily[k] = int(v);

  for (const b of BERRIES) if (raw.bag) out.bag[b.key] = int(raw.bag[b.key], 9999);
  for (const [k, v] of Object.entries(obj(raw.friend))) if (/^\d{1,4}\|[01]$/.test(k)) out.friend[k] = int(v, FRIEND_MAX);
  const sk = obj(raw.streak);
  out.streak = { count: int(sk.count, 1e5), best: int(sk.best, 1e5), last: dateStr(sk.last) };
  for (const a of ACHIEVEMENTS) if (obj(raw.achievements)[a.id]) out.achievements[a.id] = int(raw.achievements[a.id]);

  // Quêtes du jour : on reprend seulement l'avancement
  const q = obj(raw.quests);
  if (q.day === out.quests.day && Array.isArray(q.list)) {
    out.quests.list.forEach((x, i) => { x.n = int(q.list[i] && q.list[i].n, x.goal); });
    out.quests.bonus = !!q.bonus;
  }

  const set = obj(raw.settings);
  for (const [k, def] of Object.entries(DEFAULT_STATE.settings)) {
    if (typeof def === 'boolean' && typeof set[k] === 'boolean') out.settings[k] = set[k];
  }
  if (['rare', 'normal', 'often'].includes(set.freq)) out.settings.freq = set.freq;
  if ([4096, 512, 150, 50].includes(set.shinyRate)) out.settings.shinyRate = set.shinyRate;
  if (set.volume !== undefined) out.settings.volume = int(set.volume, 100);
  out.settings.blocked = (Array.isArray(set.blocked) ? set.blocked : [])
    .filter((h) => typeof h === 'string' && /^[a-z0-9.-]{1,200}$/i.test(h));
  return out;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  handle(msg).then(sendResponse, (e) => {
    console.warn('PokéBalade', e);
    sendResponse(null);
  });
  return true;
});

chrome.runtime.onInstalled.addListener(async () => {
  // Supprime les caches d'images des anciennes versions
  for (const key of await caches.keys()) {
    if (key !== CACHE_NAME) await caches.delete(key);
  }
  withState((st) => refreshReady(st));
});
