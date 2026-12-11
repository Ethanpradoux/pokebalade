const app = document.getElementById('app');
let state = null;
let dex = {};
let tab = 'dex';
let filter = 'all';
let detail = null; // { id, shiny }
let note = '';
let currentHost = null; // site de l'onglet actif
const evoNames = {}; // id -> [{ id, name }]
const muteBtn = document.getElementById('mute');

const send = (msg) => chrome.runtime.sendMessage(msg);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(4, '0');

function range(r) {
  const out = [];
  for (let i = r.start; i <= r.end; i++) out.push(i);
  return out;
}
function caughtIn(r) {
  return range(r).filter((i) => state.caught[i]).length;
}
function currentRegion() {
  return REGIONS.find((r) => r.key === state.region) || REGIONS[0];
}

async function findHost() {
  try {
    const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
    const res = await chrome.tabs.sendMessage(t.id, { type: 'whereAmI' });
    currentHost = res && res.host ? res.host.replace(/^www\./, '') : null;
  } catch (e) {
    currentHost = null;
  }
  render();
}

async function load() {
  state = await send({ type: 'getState' });
  dex = (await chrome.storage.local.get('dex')).dex || {};
  render();
}

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local') return;
  if (changes.dex) dex = changes.dex.newValue || {};
  if (changes.state) state = await send({ type: 'getState' });
  render();
});

// ---------- Rendu ----------
function render() {
  if (!state) return;
  const body = app.querySelector('.body');
  const scroll = body ? body.scrollTop : 0;
  app.innerHTML = state.region ? mainView() : helloView();
  muteBtn.textContent = state.settings.sound ? '🔊' : '🔇';
  muteBtn.title = state.settings.sound ? 'Couper le son' : 'Activer le son';
  const nb = app.querySelector('.body');
  if (nb) nb.scrollTop = scroll;
}

function helloView() {
  return `<section class="screen">
    <div class="hello">
      <h2>Bienvenue, Dresseur !</h2>
      <p>Choisis la région où commence ton aventure. Seuls les Pokémon de cette région apparaîtront en naviguant. Tu pourras en changer à tout moment.</p>
    </div>
    <div class="regions-pick">
      ${REGIONS.map((r) => `
        <button class="region-card" data-region="${r.key}">
          <div class="starters">${r.starters.map((id) => `<img class="px" src="${staticSprite(id)}" alt="">`).join('')}</div>
          <b>${esc(r.name)}</b>
          <small>Gén. ${r.gen} · ${r.end - r.start + 1} Pokémon</small>
        </button>`).join('')}
    </div>
  </section>`;
}

function mainView() {
  const r = currentRegion();
  const size = r.end - r.start + 1;
  const n = caughtIn(r);
  const national = Object.keys(state.caught).length;
  const next = BALLS.find((b) => b.unlock > state.total && !b.limited);
  return `<section class="screen">
    <div class="head">
      <div><small>Pokédex de</small><h2>${esc(r.name)}</h2></div>
      <div class="count">${n}<span>/${size}</span></div>
    </div>
    <div class="bar ${n === size ? 'done' : ''}"><span style="width:${(n / size) * 100}%"></span></div>
    <nav class="tabs">
      ${[['dex', 'Pokédex'], ['quests', 'Quêtes'], ['success', 'Succès'], ['bag', 'Sac'], ['balls', 'Balls'], ['regions', 'Régions'], ['stats', 'Stats'], ['opts', 'Options']]
        .map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}
    </nav>
    <div class="body">${({ dex: () => dexTab(r), quests: questsTab, success: successTab, bag: bagTab, balls: ballsTab, regions: regionsTab, stats: statsTab, opts: optsTab })[tab]()}</div>
    <div class="foot">
      <span>National <b>${national}/${TOTAL_POKEMON}</b> · <b>${state.total}</b> captures</span>
      ${next ? `<span class="next">Prochaine : <img class="px" src="${ballSprite(next.key)}" alt=""> dans <b>${next.unlock - state.total}</b></span>` : '<span>Toutes les Balls ✦</span>'}
    </div>
    ${detail ? detailView() : ''}
  </section>`;
}

function dexTab(r) {
  let ids = range(r);
  if (filter === 'caught') ids = ids.filter((i) => state.caught[i]);
  if (filter === 'missing') ids = ids.filter((i) => !state.caught[i]);
  const teamIds = state.team.map((t) => t.id);
  const slots = Array.from({ length: TEAM_MAX }, (_, i) => {
    const t = state.team[i];
    return t
      ? `<button class="slot ${t.ready ? 'ready' : ''}" data-id="${t.id}" data-shiny="${t.shiny ? 1 : 0}" title="${esc(dex[t.id] ? dex[t.id].name : '')}${t.ready ? ' — prêt à évoluer !' : ''}">
          <img class="px" src="${staticSprite(t.id, t.shiny)}" alt="">
          ${t.ready ? '<span class="up">↑</span>' : ''}
          <span class="xp"><i style="width:${t.final ? 100 : Math.min(100, ((t.xp || 0) / EVOLVE_XP) * 100)}%"></i></span>
        </button>`
      : '<div class="slot vacant"></div>';
  }).join('');
  const teamBar = `<div class="team"><div class="team-head"><b>Équipe à l'écran</b><small>${state.team.length}/${TEAM_MAX}${state.settings.companion ? '' : ' · masquée'}</small></div>
    <div class="slots">${slots}</div>
    ${state.team.length ? '' : '<small class="team-tip">Ouvre la fiche d\'un Pokémon capturé pour l\'ajouter.</small>'}</div>`;
  const chips = [['all', 'Tous'], ['caught', 'Capturés'], ['missing', 'Manquants']]
    .map(([k, l]) => `<button data-filter="${k}" class="${filter === k ? 'on' : ''}">${l}</button>`).join('');
  const cells = ids.map((id) => {
    const c = state.caught[id];
    const legend = LEGENDARY.includes(id) || MYTHICAL.includes(id) || ULTRA_BEASTS.includes(id);
    if (c) {
      const name = dex[id] ? dex[id].name : '';
      return `<button class="cell caught ${teamIds.includes(id) ? 'buddy' : ''}" data-id="${id}" title="${esc(name)}">
        <span class="num">${id}</span>
        <img class="px" loading="lazy" src="${staticSprite(id, c.s > 0)}" alt="">
        ${c.s > 0 ? '<span class="shiny">✦</span>' : ''}${legend ? '<span class="leg">♛</span>' : ''}
      </button>`;
    }
    if (state.seen[id]) {
      return `<div class="cell" title="Vu"><span class="num">${id}</span><img class="px sil" loading="lazy" src="${staticSprite(id)}" alt=""></div>`;
    }
    return `<div class="cell"><span class="num">${id}</span><span class="q">?</span></div>`;
  }).join('');
  return `${teamBar}<div class="filters">${chips}</div>
    ${ids.length ? `<div class="grid">${cells}</div>` : `<div class="empty">${filter === 'caught' ? 'Aucun Pokémon capturé ici pour l\'instant. Va te balader sur le web !' : 'Tout est capturé. Bravo, Maître Pokémon !'}</div>`}`;
}

function detailView() {
  const { id } = detail;
  const c = state.caught[id];
  if (!c) return '';
  const info = dex[id];
  if (!info) {
    send({ type: 'info', id }).then((i) => { if (i) { dex[id] = i; render(); } });
  }
  const shiny = detail.shiny && c.s > 0;
  const inTeam = state.team.some((t) => t.id === id && !!t.shiny === shiny);
  const full = state.team.length >= TEAM_MAX;
  const ball = BALLS.find((b) => b.key === c.b) || BALLS[0];
  const date = new Date(c.t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const types = info ? info.types.map((t) => `<span class="type" style="background:${TYPE_COLORS[t] || '#888'}">${esc(TYPES_FR[t] || t)}</span>`).join('') : '';
  return `<div class="overlay" data-close="1">
    <div class="card">
      <button class="close" data-close="1">×</button>
      <div class="stage"><img class="px" src="${animSprite(id, shiny)}" data-fallback="${staticSprite(id, shiny)}" alt=""></div>
      <div class="no">N° ${pad(id)} ${shiny ? '· ✦ chromatique' : ''}</div>
      <h3>${esc(info ? info.name : '…')}</h3>
      <div class="genus">${esc(info ? info.genus : '')}</div>
      <div class="types">${types}</div>
      <div class="stats">
        <div><span>Capturés :</span> <b>${c.n}</b></div>
        <div><span>Chromatiques :</span> <b>${c.s}</b></div>
        <div><span>1re capture :</span> <b>${esc(date)}</b></div>
        <div><span>Avec :</span> <img class="px" src="${ballSprite(ball.key)}" alt=""> <b>${esc(ball.name)}</b></div>
      </div>
      ${teamBlock(id, shiny)}
      ${friendBlock(id, shiny)}
      <div class="row">
        ${c.s > 0 ? `<button class="btn gold" data-toggle-shiny="1">${shiny ? 'Version normale' : '✦ Version chromatique'}</button>` : ''}
        ${inTeam
          ? '<button class="btn" data-buddy="off">Retirer de l\'équipe</button>'
          : full
            ? `<button class="btn" disabled>Équipe complète (${TEAM_MAX}/${TEAM_MAX})</button>`
            : `<button class="btn primary" data-buddy="on">Mettre à l'écran (${state.team.length}/${TEAM_MAX})</button>`}
      </div>
    </div>
  </div>`;
}

function teamBlock(id, shiny) {
  const t = state.team.find((x) => x.id === id && !!x.shiny === shiny);
  if (!t) return '';
  if (t.final) return '<div class="evo"><small>Stade final : ce Pokémon n\'évolue pas.</small></div>';
  const xp = Math.min(t.xp || 0, EVOLVE_XP);
  if (!t.ready) {
    return `<div class="evo"><div class="evo-head"><small>Évolution</small><small>${xp}/${EVOLVE_XP} XP</small></div>
      <div class="xpbar"><span style="width:${(xp / EVOLVE_XP) * 100}%"></span></div>
      <small class="muted">+1 XP par minute à l'écran, +${XP_PER_CATCH} XP à chaque capture, +1 XP par attaque.</small></div>`;
  }
  if (!evoNames[id]) {
    send({ type: 'evolutions', id }).then((list) => { evoNames[id] = list || []; render(); });
    return '<div class="evo ready"><small>✦ Prêt à évoluer… chargement</small></div>';
  }
  return `<div class="evo ready"><small>✦ ${esc(dex[id] ? dex[id].name : '')} est prêt à évoluer !</small>
    <div class="evo-opts">${evoNames[id].map((e) => `<button class="btn primary evo-btn" data-evolve="${e.id}">
      <img class="px" src="${staticSprite(e.id, shiny)}" alt="">Évoluer en ${esc(e.name)}</button>`).join('')}</div></div>`;
}

function ballsTab() {
  const stock = masterStock(state);
  return `<div class="balls">${BALLS.map((b) => {
    const open = state.total >= b.unlock || (b.limited && stock > 0);
    return `<div class="ballrow ${open ? '' : 'locked'}">
      <img class="px" src="${ballSprite(b.key)}" alt="">
      <div><b>${open ? esc(b.name) : '???'}</b>
      <p>${open ? esc(b.desc) : `Se débloque à ${b.unlock} captures (encore ${b.unlock - state.total}).`}</p></div>
      ${b.limited && open ? `<span class="stock">×${stock}</span>` : ''}
    </div>`;
  }).join('')}</div>`;
}

function regionsTab() {
  return `<div class="reglist">${REGIONS.map((r) => {
    const size = r.end - r.start + 1;
    const n = caughtIn(r);
    const on = r.key === state.region;
    return `<button class="reg ${on ? 'on' : ''}" data-region="${r.key}">
      <div class="icons">${r.starters.map((id) => `<img class="px" src="${staticSprite(id)}" alt="">`).join('')}</div>
      <div><b>${esc(r.name)}</b>${on ? '<span class="here">◆ Région actuelle</span>' : ''}
        <div class="mini"><span style="width:${(n / size) * 100}%"></span></div></div>
      <div class="pct">${n}/${size}${n === size ? '<br>✦' : ''}</div>
    </button>`;
  }).join('')}</div>`;
}

function fmtTime(min) {
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}

function statsTab() {
  const st = state.stats;
  const national = Object.keys(state.caught).length;
  const rate = st.thrown ? Math.round((state.total / st.thrown) * 100) : 0;
  const tiles = [
    ['Rencontres', st.encounters],
    ['Captures', state.total],
    ['Réussite', st.thrown ? `${Math.min(100, rate)} %` : '—'],
    ['Balls lancées', st.thrown],
    ['Chromatiques', `${st.shinyCaught}<small> / ${st.shinySeen} vus</small>`],
    ['Légendaires', st.legendCaught],
    ['Fuites', st.fled],
    ['Évolutions', st.evolutions],
    ['Combats', st.battles],
    ['Mis K.O.', st.ko],
    ['Quêtes terminées', st.questsDone],
    ['Avec ton équipe', fmtTime(st.minutes)],
    ['Pokédex national', `${Math.round((national / TOTAL_POKEMON) * 1000) / 10} %`],
  ].map(([l, v]) => `<div class="tile"><span>${l}</span><b>${v}</b></div>`).join('');

  // Captures des 14 derniers jours
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.push({ d, n: st.daily[key] || 0 });
  }
  const max = Math.max(1, ...days.map((x) => x.n));
  const week = days.reduce((a, x, i) => a + (i >= 7 ? x.n : 0), 0);
  const bars = days.map((x, i) => {
    const label = x.d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
    const h = x.n ? Math.max(4, (x.n / max) * 100) : 0;
    return `<div class="col" title="${esc(label)} : ${x.n} capture${x.n > 1 ? 's' : ''}">
      ${i === 13 && x.n ? `<em>${x.n}</em>` : ''}<div class="b" style="height:${h}%"></div>
      <small>${i % 2 === 1 ? x.d.getDate() : ''}</small></div>`;
  }).join('');

  // Balls les plus utilisées
  const topBalls = Object.entries(st.balls).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const ballMax = topBalls.length ? topBalls[0][1] : 1;
  const ballRows = topBalls.map(([k, n]) => {
    const b = BALLS.find((x) => x.key === k);
    return `<div class="hrow" title="${esc(b ? b.name : k)} : ${n} lancer${n > 1 ? 's' : ''}">
      <img class="px" src="${ballSprite(k)}" alt=""><span class="lbl">${esc(b ? b.name : k)}</span>
      <div class="track"><div class="fill" style="width:${(n / ballMax) * 100}%"></div></div><b>${n}</b></div>`;
  }).join('');

  // Types des espèces capturées (type principal)
  const types = {};
  for (const id of Object.keys(state.caught)) {
    const inf = dex[id];
    if (inf && inf.types[0]) types[inf.types[0]] = (types[inf.types[0]] || 0) + 1;
  }
  const topTypes = Object.entries(types).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const typeMax = topTypes.length ? topTypes[0][1] : 1;
  const typeRows = topTypes.map(([t, n]) => `<div class="hrow" title="${esc(TYPES_FR[t] || t)} : ${n} espèce${n > 1 ? 's' : ''}">
      <span class="lbl">${esc(TYPES_FR[t] || t)}</span>
      <div class="track"><div class="fill" style="width:${(n / typeMax) * 100}%;background:${TYPE_COLORS[t] || '#888'}"></div></div><b>${n}</b></div>`).join('');

  const since = new Date(st.since || Date.now()).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  return `<div class="statsv">
    <div class="tiles">${tiles}</div>
    <h4>Captures par jour <small>14 derniers jours · ${week} cette semaine</small></h4>
    <div class="chart">${bars}</div>
    <h4>Balls les plus lancées</h4>
    ${ballRows || '<p class="muted">Lance ta première Ball !</p>'}
    <h4>Types capturés <small>type principal de chaque espèce</small></h4>
    ${typeRows || '<p class="muted">Aucun Pokémon capturé pour l\'instant.</p>'}
    <p class="muted center">Dresseur depuis le ${esc(since)}</p>
  </div>`;
}

function sitesBlock() {
  const blocked = state.settings.blocked || [];
  const here = currentHost
    ? (() => {
      const off = isSiteBlocked(blocked, currentHost);
      return `<div class="site-here"><code>${esc(currentHost)}</code>
        <button class="btn ${off ? 'primary' : ''}" data-site="${esc(currentHost)}" data-site-on="${off ? 1 : 0}">${off ? 'Réafficher ici' : 'Masquer sur ce site'}</button></div>`;
    })()
    : '<small>Ouvre un site web pour pouvoir le masquer.</small>';
  return `<div class="sites"><b>Sites masqués</b><small>Aucun Pokémon n'apparaît sur ces sites (banque, travail…)</small>
    ${here}
    ${blocked.length ? `<div class="chips">${blocked.map((h) => `<button class="chip" data-unblock="${esc(h)}" title="Réafficher sur ${esc(h)}">${esc(h)}<span>×</span></button>`).join('')}</div>` : ''}
  </div>`;
}

function optsTab() {
  const s = state.settings;
  return `<div class="opts">
    <label class="opt"><div><b>Pokémon sauvages</b><small>Faire apparaître des Pokémon en naviguant</small></div>
      <input type="checkbox" class="switch" data-set="enabled" ${s.enabled ? 'checked' : ''}></label>
    <label class="opt"><div><b>Fréquence</b><small>À quel point les hautes herbes sont denses</small></div>
      <select data-set="freq">
        <option value="rare" ${s.freq === 'rare' ? 'selected' : ''}>Rare</option>
        <option value="normal" ${s.freq === 'normal' ? 'selected' : ''}>Normale</option>
        <option value="often" ${s.freq === 'often' ? 'selected' : ''}>Fréquente</option>
      </select></label>
    <label class="opt"><div><b>Équipe à l'écran</b><small>Tes Pokémon se baladent, dorment et jouent sur les pages</small></div>
      <input type="checkbox" class="switch" data-set="companion" ${s.companion ? 'checked' : ''}></label>
    <label class="opt"><div><b>Chance de chromatique</b><small>Les jeux récents : 1 sur 4096</small></div>
      <select data-set="shinyRate">
        ${[[4096, '1/4096 (jeux)'], [512, '1/512'], [150, '1/150'], [50, '1/50']]
          .map(([v, l]) => `<option value="${v}" ${s.shinyRate === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select></label>
    <label class="opt"><div><b>Sons</b><small>Effets de capture, d'évolution…</small></div>
      <input type="checkbox" class="switch" data-set="sound" ${s.sound ? 'checked' : ''}></label>
    <label class="opt"><div><b>Cris des Pokémon</b><small>Les vrais cris quand ils apparaissent</small></div>
      <input type="checkbox" class="switch" data-set="cries" ${s.cries ? 'checked' : ''}></label>
    <label class="opt"><div><b>Volume</b><small>${s.volume} %</small></div>
      <input type="range" min="5" max="100" step="5" value="${s.volume}" data-set="volume"></label>
    ${ambianceBlock()}
    ${sitesBlock()}
    <button class="btn primary" data-spawn="1">Faire apparaître un Pokémon maintenant</button>
    <div class="note">${esc(note)}</div>
    <button class="btn" data-backup="1">💾 Exporter ou importer ma sauvegarde</button>
    <button class="danger" data-reset="1">Effacer ma sauvegarde</button>
  </div>`;
}

// ---------- Interactions ----------
app.addEventListener('click', async (e) => {
  const t = e.target.closest('button, .overlay');
  if (!t) return;
  const d = t.dataset;

  if (d.close && (e.target === t || t.classList.contains('close'))) { detail = null; render(); return; }
  if (d.region) {
    await send({ type: 'setRegion', region: d.region });
    tab = 'dex';
    return;
  }
  if (d.tab) { tab = d.tab; detail = null; note = ''; render(); app.querySelector('.body').scrollTop = 0; return; }
  if (d.filter) { filter = d.filter; render(); return; }
  if (d.id) {
    const shiny = d.shiny !== undefined ? d.shiny === '1' : state.caught[d.id].s > 0;
    detail = { id: Number(d.id), shiny };
    render();
    return;
  }
  if (d.evolve) {
    t.disabled = true;
    await send({ type: 'evolve', id: detail.id, shiny: detail.shiny && state.caught[detail.id].s > 0, to: Number(d.evolve) });
    detail = { id: Number(d.evolve), shiny: detail.shiny };
    note = '';
    render();
    return;
  }
  if (d.toggleShiny) { detail.shiny = !detail.shiny; render(); return; }
  if (d.buddy) {
    const c = state.caught[detail.id];
    const shiny = detail.shiny && c.s > 0;
    const others = state.team.filter((t) => !(t.id === detail.id && !!t.shiny === shiny));
    const team = d.buddy === 'on' ? [...others, { id: detail.id, shiny }] : others;
    await send({ type: 'setTeam', team });
    return;
  }
  if (d.site || d.unblock) {
    const host = d.site || d.unblock;
    let blocked = (state.settings.blocked || []).filter((h) => h !== host && !(d.siteOn === '1' && isSiteBlocked([h], host)));
    if (d.site && d.siteOn !== '1') blocked = [...blocked, host];
    await send({ type: 'setSettings', settings: { blocked } });
    return;
  }
  if (d.berry) {
    const c = state.caught[detail.id];
    await send({ type: 'useBerry', key: d.berry, id: detail.id, shiny: detail.shiny && c.s > 0 });
    return;
  }
  if (d.focus) {
    await send({ type: d.focus === 'start' ? 'startFocus' : 'stopFocus' });
    return;
  }
  if (d.backup) {
    chrome.tabs.create({ url: chrome.runtime.getURL('backup.html') });
    return;
  }
  if (d.spawn) {
    const [tabInfo] = await chrome.tabs.query({ active: true, currentWindow: true });
    try {
      const res = await chrome.tabs.sendMessage(tabInfo.id, { type: 'forceSpawn' });
      note = res && res.ok ? 'Un Pokémon sauvage est apparu sur la page !'
        : res && res.reason === 'already' ? 'Il y a déjà un Pokémon sauvage sur cette page.'
          : res && res.reason === 'focus' ? 'Mode concentration en cours.'
          : res && res.reason === 'blocked' ? 'Ce site est masqué (voir « Sites masqués »).'
            : 'Impossible pour l\'instant, réessaie.';
    } catch (err) {
      note = 'Ouvre un site web (ou recharge la page) puis réessaie.';
    }
    render();
    return;
  }
  if (d.reset) {
    if (confirm('Effacer toute ta progression ? Tes Pokémon seront relâchés.')) {
      detail = null;
      await send({ type: 'reset' });
    }
  }
});

app.addEventListener('change', (e) => {
  const key = e.target.dataset.set;
  if (!key) return;
  let v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (key === 'shinyRate' || key === 'volume') v = Number(v);
  send({ type: 'setSettings', settings: { [key]: v } });
});

// Sprite animé manquant : on retombe sur l'image fixe
app.addEventListener('error', (e) => {
  const img = e.target;
  if (img.tagName === 'IMG' && img.dataset.fallback && img.src !== img.dataset.fallback) {
    img.src = img.dataset.fallback;
    img.classList.add('static');
  }
}, true);

findHost();

// Met à jour le compte à rebours du mode concentration
setInterval(() => {
  if (state && state.focus && tab === 'quests' && !detail) render();
}, 15000);

muteBtn.addEventListener('click', () => {
  if (state) send({ type: 'setSettings', settings: { sound: !state.settings.sound } });
});

load();
