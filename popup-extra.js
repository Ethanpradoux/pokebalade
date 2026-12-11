// Onglets Quêtes, Succès et Sac (utilise les variables globales de popup.js).

function focusBlock() {
  if (state.focus) {
    const min = Math.max(0, Math.ceil((state.focus.until - Date.now()) / 60000));
    return `<div class="panel focus on"><div><b>🧘 Concentration en cours</b>
      <small>${min ? `Encore ${min} min. Aucun Pokémon ne viendra te déranger.` : 'Terminé ! Va sur une page web chercher ta récompense.'}</small></div>
      ${min ? '<button class="btn" data-focus="stop">Arrêter</button>' : ''}</div>`;
  }
  return `<div class="panel focus"><div><b>🧘 Mode concentration</b>
    <small>25 min sans aucun Pokémon, puis une rencontre rare en récompense.</small></div>
    <button class="btn primary" data-focus="start">Démarrer</button></div>`;
}

function questsTab() {
  const streak = currentStreak(state);
  const doneToday = state.streak.last === dayKey();
  const quests = state.quests.list.map((q) => {
    const done = q.n >= q.goal;
    const berry = BERRIES.find((b) => b.key === q.reward);
    return `<div class="quest ${done ? 'done' : ''}">
      <div class="qtop"><b>${done ? '✅ ' : ''}${esc(questLabel(q))}</b><span>${Math.min(q.n, q.goal)}/${q.goal}</span></div>
      <div class="xpbar"><span style="width:${Math.min(100, (q.n / q.goal) * 100)}%"></span></div>
      <small>Récompense : 2 × <img class="px" src="${ballSprite(berry.item)}" alt=""> ${esc(berry.name)}</small>
    </div>`;
  }).join('');
  return `<div class="stack">
    <div class="panel streak"><span class="flame">${streak ? '🔥' : '🪵'}</span><div>
      <b>${streak ? `Série de ${streak} jour${streak > 1 ? 's' : ''}` : 'Pas de série en cours'}</b>
      <small>${doneToday ? 'C\'est validé pour aujourd\'hui. Reviens demain !' : 'Attrape un Pokémon aujourd\'hui pour la faire grandir.'}
      Record : ${state.streak.best}. Master Ball tous les 7 jours.</small></div></div>
    <h4>Quêtes du jour</h4>
    ${quests}
    <div class="bonus ${state.quests.bonus ? 'done' : ''}">🎁 ${state.quests.bonus ? 'Bonus obtenu : 1 Master Ball !' : 'Termine les 3 quêtes pour gagner une Master Ball.'}</div>
    ${focusBlock()}
  </div>`;
}

function successTab() {
  const badges = ACHIEVEMENTS.filter((a) => a.badge).map((a, i) => {
    const won = !!state.achievements[a.id];
    const n = Math.min(a.value(state), a.goal);
    return `<div class="gym ${won ? 'won' : ''}" title="${esc(a.desc)} (${n}/${a.goal})">
      <i style="--c:${BADGE_COLORS[i]}"></i><b>${esc(a.badge.name)}</b><small>${won ? 'Obtenu' : `${n}/${a.goal}`}</small></div>`;
  }).join('');
  const list = ACHIEVEMENTS.filter((a) => !a.badge);
  const wonCount = list.filter((a) => state.achievements[a.id]).length;
  const rows = list.map((a) => {
    const won = !!state.achievements[a.id];
    const n = Math.min(a.value(state), a.goal);
    return `<div class="ach ${won ? 'won' : ''}"><span class="ico">${a.icon}</span><div><b>${esc(a.name)}</b>
      <small>${esc(a.desc)}</small>
      ${won ? '' : `<div class="xpbar"><span style="width:${(n / a.goal) * 100}%"></span></div>`}</div>
      <em>${won ? '✓' : `${n}/${a.goal}`}</em></div>`;
  }).join('');
  return `<div class="stack">
    <h4>Badges de région</h4>
    <div class="gyms">${badges}</div>
    <h4>Succès <small>${wonCount}/${list.length}</small></h4>
    ${rows}
  </div>`;
}

function bagTab() {
  return `<div class="stack">
    ${BERRIES.map((b) => `<div class="ballrow"><img class="px" src="${ballSprite(b.item)}" alt="">
      <div><b>${esc(b.name)}</b><p>${esc(b.desc)}</p></div><span class="stock">×${state.bag[b.key] || 0}</span></div>`).join('')}
    <p class="muted">Les baies apparaissent de temps en temps en bas des pages : clique dessus pour les ramasser. Tu en gagnes aussi avec les quêtes, les séries et tes amis fidèles.</p>
    <p class="muted">Pour nourrir un de tes Pokémon, ouvre sa fiche dans le Pokédex. La Baie Framby se donne depuis le menu d'un Pokémon sauvage.</p>
  </div>`;
}

// Amitié et baies, dans la fiche d'un Pokémon
function friendBlock(id, shiny) {
  const f = state.friend[friendKey(id, shiny)] || 0;
  const h = heartsOf(f);
  const t = state.team.find((x) => x.id === id && !!x.shiny === shiny);
  const oran = state.bag.oran || 0;
  const pecha = state.bag.pecha || 0;
  return `<div class="friend">
    <div><small>Amitié</small> <span class="hearts" title="${f}/${FRIEND_MAX}">${'♥'.repeat(h)}<span>${'♥'.repeat(5 - h)}</span></span></div>
    <div class="feed">
      <button class="btn" data-berry="pecha" ${pecha && f < FRIEND_MAX ? '' : 'disabled'} title="Baie Pêcha : amitié"><img class="px" src="${ballSprite('pecha-berry')}" alt="">♥ ×${pecha}</button>
      ${t && !t.ready && !t.final ? `<button class="btn" data-berry="oran" ${oran ? '' : 'disabled'} title="Baie Oran : +${BERRY_XP} XP"><img class="px" src="${ballSprite('oran-berry')}" alt="">XP ×${oran}</button>` : ''}
    </div>
  </div>`;
}

function ambianceBlock() {
  const s = state.settings;
  const active = ambiances(s, currentHost);
  const row = (key, title, desc) => `<label class="opt"><div><b>${title}</b><small>${desc}</small></div>
    <input type="checkbox" class="switch" data-set="${key}" ${s[key] ? 'checked' : ''}></label>`;
  return `${row('biomes', 'Biomes', 'Le site visité change les Pokémon qui apparaissent')}
    ${row('dayNight', 'Jour et nuit', 'Spectres et Ténèbres sortent la nuit')}
    ${row('seasons', 'Saisons', 'Glace en hiver, Feu et Eau en été…')}
    ${active.length ? `<div class="now">En ce moment : ${active.map((a) => `<span title="${esc(a.types.map((t) => TYPES_FR[t]).join(', '))}">${a.icon} ${esc(a.name)} (${esc(a.types.map((t) => TYPES_FR[t]).join(', '))})</span>`).join('')}</div>` : ''}`;
}
