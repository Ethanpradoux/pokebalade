(() => {
  if (window.top !== window || window.__pokebalade) return;
  window.__pokebalade = true;

  // Chance d'apparition au chargement, puis toutes les "every" secondes sur la page visible
  const FREQ = {
    rare:   { first: 0.15, every: 180, chance: 0.35 },
    normal: { first: 0.4,  every: 90,  chance: 0.45 },
    often:  { first: 0.75, every: 40,  chance: 0.6 },
  };

  const CSS = `
  :host { all: initial; }
  .layer { position: fixed; left: 0; bottom: 0; width: 100vw; height: 0; pointer-events: none;
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif; }
  .mon { position: absolute; left: 0; bottom: 0; pointer-events: auto; cursor: pointer; user-select: none; will-change: transform; }
  .mon .shadow { position: absolute; left: 50%; width: 70%; height: 10px; transform: translateX(-50%);
    background: radial-gradient(ellipse at center, rgba(0,0,0,.32), rgba(0,0,0,0) 70%); pointer-events: none; }
  .mon .body { position: relative; transform-origin: 50% 100%; }
  .mon img.skin { display: block; image-rendering: pixelated; -webkit-user-drag: none; }
  .mon .frame { position: absolute; image-rendering: pixelated; background-repeat: no-repeat; pointer-events: none; }

  /* Sprites fixes (sans animation de marche) : petit sautillement */
  .mon.walking .body { animation: hop .44s steps(2, jump-none) infinite; }
  .mon.walking.running .body { animation-duration: .2s; }
  .mon.fly .body { animation: float 2.4s ease-in-out infinite; }
  .mon.asleep .body { animation: breathe 2.6s ease-in-out infinite; }
  /* Sprites animés (marche, sommeil...) : l'animation vient du sprite lui-même */
  .mon.anim .body, .mon.anim.walking .body, .mon.anim.asleep .body { animation: none; }

  .mon.legend .skin { filter: drop-shadow(0 0 3px rgba(255,214,64,.95)) drop-shadow(0 0 10px rgba(255,170,0,.55)); animation: aura 2s ease-in-out infinite; }
  .mon.ready .skin { animation: ready 1.4s ease-in-out infinite; }
  .mon.wild:hover .skin { filter: drop-shadow(0 0 2px #fff) drop-shadow(0 0 6px rgba(80,160,255,.9)); }
  .mon.buddy { cursor: grab; }
  .mon.dragging { cursor: grabbing; }
  .mon.dragging .body { transform: translateY(-16px) rotate(-7deg); transition: transform .12s; }
  .mon.dragging .tag { opacity: 0 !important; }
  @keyframes hop { 0% { transform: translateY(0) } 100% { transform: translateY(-3px) } }
  @keyframes float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }
  @keyframes breathe { 0%,100% { transform: scale(1,1) } 50% { transform: scale(1.03,.97) } }
  @keyframes aura { 0%,100% { filter: drop-shadow(0 0 3px rgba(255,214,64,.8)) drop-shadow(0 0 8px rgba(255,170,0,.4)) }
    50% { filter: drop-shadow(0 0 6px rgba(255,230,120,1)) drop-shadow(0 0 16px rgba(255,170,0,.75)) } }
  @keyframes ready { 0%,100% { filter: drop-shadow(0 0 2px rgba(120,210,255,.7)) }
    50% { filter: drop-shadow(0 0 5px rgba(160,230,255,1)) drop-shadow(0 0 12px rgba(80,170,255,.8)) } }

  .tag { position: absolute; bottom: calc(100% + 6px); left: 50%; transform: translateX(-50%) translateY(4px);
    white-space: nowrap; background: rgba(24,26,40,.88); color: #fff; font-size: 12px; font-weight: 700;
    padding: 4px 9px; border-radius: 999px; opacity: 0; transition: opacity .15s, transform .15s; pointer-events: none;
    box-shadow: 0 2px 8px rgba(0,0,0,.25); }
  .tag .sh { color: #ffd84a; margin-left: 4px; }
  .tag .lg { color: #ffb02e; margin-left: 4px; }
  .tag small { font-weight: 500; opacity: .7; margin-left: 4px; }
  .mon:hover .tag { opacity: 1; transform: translateX(-50%) translateY(0); }

  .spark { position: absolute; width: 10px; height: 10px; pointer-events: none; background: #fff6b0;
    clip-path: polygon(50% 0, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0 50%, 40% 40%);
    animation: twinkle 1.6s ease-in-out infinite; }
  @keyframes twinkle { 0%,100% { transform: scale(0) rotate(0); opacity: 0 } 50% { transform: scale(1) rotate(90deg); opacity: 1 } }

  .zzz { position: absolute; right: -4px; top: -6px; font: 800 14px/1 system-ui; color: #5a7bd8; pointer-events: none;
    text-shadow: 0 0 3px #fff, 0 0 3px #fff; animation: zzz 2.2s ease-in-out infinite; }
  @keyframes zzz { 0% { transform: translate(0,6px) scale(.7); opacity: 0 } 40% { opacity: 1 } 100% { transform: translate(10px,-14px) scale(1.15); opacity: 0 } }

  .emote { position: absolute; bottom: calc(100% + 4px); left: 50%; transform: translateX(-50%);
    font: 900 22px/1 system-ui; color: #e3350d; text-shadow: 0 0 3px #fff, 0 0 3px #fff, 0 2px 0 #fff;
    animation: pop .9s ease-out forwards; pointer-events: none; }
  @keyframes pop { 0% { transform: translate(-50%, 8px) scale(.3); opacity: 0 } 25% { transform: translate(-50%, 0) scale(1.2); opacity: 1 }
    80% { opacity: 1 } 100% { transform: translate(-50%, -14px) scale(1); opacity: 0 } }

  .puff { position: absolute; width: 18px; height: 18px; border-radius: 50%; background: rgba(255,255,255,.95);
    box-shadow: 0 0 6px rgba(255,255,255,.9); pointer-events: none; }

  .menu { position: absolute; pointer-events: auto; width: 300px; box-sizing: border-box;
    background: linear-gradient(#fffdf6, #fff6df); border: 3px solid #39405a; border-radius: 14px;
    box-shadow: 0 0 0 3px #fff inset, 0 10px 30px rgba(0,0,0,.35); padding: 12px 12px 10px; color: #2d3142;
    animation: menuIn .18s ease-out; }
  @keyframes menuIn { from { transform: translateY(8px) scale(.96); opacity: 0 } }
  .menu .title { font-size: 14px; font-weight: 800; margin: 0 0 2px; display: flex; align-items: center; gap: 6px; }
  .menu .title .sh { color: #e0a800; }
  .menu .hint { font-size: 11.5px; color: #5b6178; min-height: 30px; margin: 2px 0 8px; line-height: 1.3; }
  .menu .grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; max-height: 176px; overflow-y: auto; padding: 0 3px 4px 0; }
  .ballbtn { position: relative; aspect-ratio: 1; border: 2px solid transparent; background: rgba(57,64,90,.06);
    border-radius: 10px; cursor: pointer; padding: 0; display: grid; place-items: center; transition: transform .1s, background .1s; }
  .ballbtn:hover { background: #ffe6a0; border-color: #f0b400; transform: translateY(-2px); }
  .ballbtn img { width: 30px; height: 30px; image-rendering: pixelated; }
  .ballbtn .badge { position: absolute; right: -3px; bottom: -3px; font: 800 9.5px/1 system-ui; padding: 2px 4px;
    border-radius: 6px; color: #fff; background: #2f9e44; box-shadow: 0 1px 2px rgba(0,0,0,.25); }
  .ballbtn .badge.bad { background: #c92a2a; }
  .ballbtn .badge.cnt { background: #7048e8; }
  .menu .run { margin-top: 9px; width: 100%; border: 0; border-radius: 9px; padding: 7px; cursor: pointer;
    font: 700 12px system-ui; color: #39405a; background: rgba(57,64,90,.09); }
  .menu .run:hover { background: rgba(57,64,90,.16); }

  .ball { position: absolute; left: 0; bottom: 0; width: 30px; height: 30px; pointer-events: none; will-change: transform; }
  .ball img { width: 30px; height: 30px; image-rendering: pixelated; transform-origin: 50% 90%; display: block; }
  .star { position: absolute; left: 0; bottom: 0; width: 12px; height: 12px; background: #ffd43b; pointer-events: none;
    clip-path: polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%); }

  .msg { position: absolute; right: 18px; bottom: 200px; max-width: 360px; pointer-events: auto; cursor: pointer;
    background: #fff; color: #2d3142; border: 3px solid #39405a; border-radius: 12px; padding: 11px 30px 11px 15px;
    font: 700 14.5px/1.35 system-ui, sans-serif; box-shadow: 0 0 0 3px #fff, 0 0 0 5px #6b7fd7, 0 10px 26px rgba(0,0,0,.3);
    animation: msgIn .2s ease-out; }
  .msg::after { content: "▼"; position: absolute; right: 11px; bottom: 7px; font-size: 10px; color: #e3350d; animation: blink .8s steps(2) infinite; }
  .msg[hidden] { display: none; }
  @keyframes msgIn { from { transform: translateY(10px); opacity: 0 } }
  @keyframes blink { 50% { opacity: 0 } }

  .hp { position: absolute; bottom: calc(100% + 30px); left: 50%; transform: translateX(-50%); width: 70px; height: 9px;
    background: #39405a; border: 2px solid #fff; border-radius: 6px; overflow: hidden; box-shadow: 0 2px 6px rgba(0,0,0,.3); pointer-events: none; }
  .hp i { display: block; height: 100%; background: #3fbf5d; transition: width .4s, background .4s; }
  .menu { max-height: calc(100vh - 40px); overflow-y: auto; }
  .menu .actions { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; align-items: center; }
  .menu .actions small { width: 100%; font-size: 11px; font-weight: 700; color: #5b6178; }
  .act { border: 2px solid #39405a; background: #fff; color: #2d3142; border-radius: 8px; padding: 4px 8px; cursor: pointer;
    font: 700 11.5px system-ui; display: flex; align-items: center; gap: 4px; }
  .act:hover { background: #ffe6a0; }
  .act:disabled { opacity: .5; cursor: default; background: #fff; }
  .act.on { background: #39405a; color: #fff; }
  .moves { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-top: 6px; font: 600 11px system-ui; color: #5b6178; }
  .move { position: relative; text-align: left; border: 2px solid var(--type); border-left-width: 8px; background: #fff; color: #2d3142;
    border-radius: 8px; padding: 4px 6px; cursor: pointer; font-family: system-ui; }
  .move:hover { background: #ffe6a0; transform: translateY(-1px); }
  .move b { display: block; font-size: 11.5px; padding-right: 22px; }
  .move span { font-size: 10px; color: #5b6178; }
  .move em { position: absolute; right: 3px; top: 3px; font: 800 9.5px/1 system-ui; padding: 2px 3px; border-radius: 5px; color: #fff; }
  .move em.good { background: #2f9e44; }
  .move em.bad { background: #c92a2a; }
  .act img { width: 20px; height: 20px; image-rendering: pixelated; }
  .berry { position: absolute; left: 0; bottom: 4px; width: 36px; height: 36px; pointer-events: auto; cursor: pointer;
    border: 0; background: none; padding: 0; animation: bob 1.2s ease-in-out infinite; }
  .berry img { width: 36px; height: 36px; image-rendering: pixelated; filter: drop-shadow(0 0 4px #fff) drop-shadow(0 0 8px #8ce99a); }
  @keyframes bob { 50% { translate: 0 -7px; } }
  `;

  let state = null;
  let wild = null;
  const team = new Map(); // "id|shiny" -> Mon (ou 'loading')
  let busy = false;
  let menu = null;
  let lastEvoSeen = 0;
  let lastNoticeSeen = 0;
  let berryEl = null;
  let focusWas = false;
  const ballImgs = {};

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const rand = (a, b) => a + Math.random() * (b - a);
  const fmt = (n) => String(Math.round(n * 10) / 10).replace('.', ',');

  function send(msg) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(msg, (r) => {
          if (chrome.runtime.lastError) resolve(null);
          else resolve(r);
        });
      } catch (e) {
        resolve(null); // extension rechargée : ce script n'est plus valide
      }
    });
  }

  // ---------- Sons (synthétisés façon 8-bit) + cris officiels ----------
  const Sound = {
    ctx: null,
    cries: {},
    on() { return !!(state && state.settings.sound); },
    vol() { return ((state && state.settings.volume != null) ? state.settings.volume : 50) / 100; },
    ac() {
      // Le navigateur interdit le son tant que l'utilisateur n'a pas cliqué sur la page
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
      if (!this.ctx) {
        try { this.ctx = new AudioContext(); } catch (e) { return null; }
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    },
    tone(c, freq, dur, { at = 0, type = 'square', vol = 0.12, to = null } = {}) {
      const t = c.currentTime + at;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(vol * this.vol(), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    },
    noise(c, dur, { at = 0, vol = 0.12, from = 2000, to = 400 } = {}) {
      const t = c.currentTime + at;
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = buf;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(from, t);
      f.frequency.exponentialRampToValueAtTime(to, t + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(vol * this.vol(), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(c.destination);
      src.start(t);
    },
    sfx(name) {
      if (!this.on()) return;
      const c = this.ac();
      if (!c) return;
      const notes = (list, step, opts) => list.forEach((f, i) => this.tone(c, f, step * 1.6, { ...opts, at: i * step }));
      switch (name) {
        case 'appear': this.tone(c, 988, 0.07); this.tone(c, 1319, 0.1, { at: 0.08 }); break;
        case 'throw': this.noise(c, 0.35, { from: 800, to: 3000, vol: 0.18 }); this.tone(c, 500, 0.3, { to: 1400, type: 'triangle', vol: 0.06 }); break;
        case 'absorb': notes([660, 880, 1175, 1568], 0.05, { vol: 0.08 }); break;
        case 'wobble': this.tone(c, 190, 0.06, { vol: 0.14 }); this.tone(c, 140, 0.08, { at: 0.08, vol: 0.12 }); break;
        case 'catch':
          this.tone(c, 1500, 0.04, { vol: 0.12 });
          notes([523, 659, 784, 1047], 0.1, { at: 0.15, vol: 0.09 });
          this.tone(c, 1047, 0.45, { at: 0.55, vol: 0.08 });
          break;
        case 'break': this.noise(c, 0.25, { from: 3000, to: 300, vol: 0.2 }); this.tone(c, 500, 0.25, { to: 120, vol: 0.08 }); break;
        case 'flee': [0, 0.1, 0.2].forEach((at) => this.tone(c, 900, 0.09, { at, to: 300, vol: 0.08 })); break;
        case 'heart': this.tone(c, 880, 0.07, { type: 'triangle', vol: 0.12 }); this.tone(c, 1320, 0.1, { at: 0.07, type: 'triangle', vol: 0.12 }); break;
        case 'unlock': notes([784, 988, 1175, 1568], 0.09, { vol: 0.08 }); break;
        case 'evolve': for (let i = 0; i < 12; i++) this.tone(c, 440 * Math.pow(2, i / 6), 0.12, { at: i * 0.22, type: 'triangle', vol: 0.09 }); break;
        case 'fanfare': notes([523, 523, 523, 659, 784, 659, 784, 1047], 0.13, { vol: 0.09 }); break;
        default: break;
      }
    },
    async cry(id) {
      if (!this.on() || !state.settings.cries) return;
      const c = this.ac();
      if (!c) return;
      try {
        let buf = this.cries[id];
        if (!buf) {
          const b64 = await send({ type: 'cry', id });
          if (!b64) return;
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          buf = this.cries[id] = await c.decodeAudioData(bytes.buffer);
        }
        const src = c.createBufferSource();
        src.buffer = buf;
        const g = c.createGain();
        g.gain.value = 0.35 * this.vol();
        src.connect(g).connect(c.destination);
        src.start();
      } catch (e) { /* son indisponible */ }
    },
  };

  // ---------- Calque dans un Shadow DOM (le CSS du site ne nous touche pas) ----------
  const host = document.createElement('pokebalade-layer');
  host.style.cssText = 'all:initial;position:fixed;left:0;bottom:0;width:0;height:0;z-index:2147483646;pointer-events:none;';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>${CSS}</style><div class="layer"><div class="msg" hidden></div></div>`;
  const layer = root.querySelector('.layer');
  const msgBox = root.querySelector('.msg');

  function el(tag, cls, parent) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }

  // ---------- Boîte de dialogue façon jeu ----------
  let msgQueue = Promise.resolve();
  let msgSkip = null;
  msgBox.addEventListener('click', () => msgSkip && msgSkip());
  function say(text, ms = 2600) {
    msgQueue = msgQueue.then(async () => {
      msgBox.textContent = text;
      msgBox.hidden = false;
      msgBox.style.animation = 'none';
      void msgBox.offsetWidth;
      msgBox.style.animation = '';
      await new Promise((r) => { msgSkip = r; setTimeout(r, ms); });
      msgSkip = null;
      msgBox.hidden = true;
    });
    return msgQueue;
  }

  // Mesure la zone visible (non transparente) d'une case de la planche
  function measureFrame(img, fw, fh) {
    try {
      const cv = document.createElement('canvas');
      cv.width = fw;
      cv.height = fh;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, fw, fh, 0, 0, fw, fh);
      const d = g.getImageData(0, 0, fw, fh).data;
      let top = fh, bottom = -1, left = fw, right = -1;
      for (let y = 0; y < fh; y++) {
        for (let x = 0; x < fw; x++) {
          if (d[(y * fw + x) * 4 + 3] > 20) {
            if (y < top) top = y;
            if (y > bottom) bottom = y;
            if (x < left) left = x;
            if (x > right) right = x;
          }
        }
      }
      if (bottom < 0) throw new Error('vide');
      return { top, bottom, left, right };
    } catch (e) {
      return { top: fh * 0.25, bottom: fh * 0.8, left: fw * 0.25, right: fw * 0.75 };
    }
  }

  // ---------- Un Pokémon qui se balade ----------
  // Sprites animés de Pokémon Mystery Dungeon (marche, repos, sommeil, saut) ;
  // à défaut, sprite animé classique.
  class Mon {
    constructor(data, isWild) {
      this.data = data;
      this.info = data.info;
      this.isWild = isWild;
      this.anim = !!data.pmd;
      this.x = 0;
      this.dir = Math.random() < 0.5 ? -1 : 1;
      this.mode = 'idle';
      this.timer = rand(0.5, 2);
      this.speed = isWild ? rand(40, 65) : rand(30, 48);
      this.frozen = false;
      this.asleep = !!data.asleep;
      this.sleeping = false;
      this.hopping = false;
      this.turns = 0;
      this.hp = 1;
      this.life = rand(80, 150);
      this.fly = !this.anim && (this.info.types.includes('flying') || this.info.types.includes('ghost'));
      this.y = this.fly ? 26 : 0;
      this.w = 60;
      this.h = 60;
      this.animT = 0;
      const legend = this.info.legendary || this.info.mythical || this.info.ub;

      const e = this.el = document.createElement('div');
      e.className = 'mon ' + (isWild ? 'wild' : 'buddy') + (this.anim ? ' anim' : '')
        + (data.shiny ? ' shiny' : '') + (legend ? ' legend' : '') + (this.fly ? ' fly' : '');
      this.shadow = el('div', 'shadow', e);
      this.body = el('div', 'body', e);
      if (this.anim) {
        this.skin = el('div', 'skin frame', this.body);
      } else {
        this.skin = this.img = el('img', 'skin', this.body);
        this.img.alt = '';
        this.img.draggable = false;
      }

      const tag = el('div', 'tag', e);
      tag.append(this.info.name);
      if (data.shiny) el('span', 'sh', tag).textContent = '✦';
      if (legend) el('span', 'lg', tag).textContent = '♛';
      el('small', '', tag).textContent = isWild ? (this.asleep ? 'endormi' : 'sauvage') : 'ton équipe';

      if (this.asleep) this.setSleep(true);
      if (data.shiny) {
        for (let i = 0; i < 4; i++) {
          const s = el('div', 'spark', this.body);
          s.style.left = rand(0, 90) + '%';
          s.style.top = rand(0, 80) + '%';
          s.style.animationDelay = (i * 0.4) + 's';
        }
      }

      this.ready = this.anim ? this.loadAnim() : this.loadImg();
      this.tick = this.tick.bind(this);
    }

    loadImg() {
      return new Promise((resolve) => {
        this.img.onload = () => {
          const gif = this.data.sprite.startsWith('data:image/gif');
          const k = gif ? 1.6 : 1.1;
          let w = this.img.naturalWidth * k;
          let h = this.img.naturalHeight * k;
          if (h > 180) { w *= 180 / h; h = 180; }
          this.img.style.width = w + 'px';
          this.img.style.height = h + 'px';
          this.w = w;
          this.h = h;
          this.shadow.style.bottom = (-this.y - 4) + 'px';
          resolve();
        };
        this.img.onerror = () => resolve();
        this.img.src = this.data.sprite;
      });
    }

    async loadAnim() {
      const anims = {};
      await Promise.all(Object.entries(this.data.pmd).map(([name, a]) => new Promise((res) => {
        const im = new Image();
        im.onload = () => {
          anims[name] = {
            ...a,
            img: im,
            cols: Math.max(1, Math.round(im.naturalWidth / a.fw)),
            rows: Math.max(1, Math.round(im.naturalHeight / a.fh)),
            total: a.durations.reduce((x, y) => x + y, 0) || 1,
          };
          res();
        };
        im.onerror = res;
        im.src = a.sheet;
      })));
      this.anims = anims;
      const walk = anims.walk || Object.values(anims)[0];
      if (!walk) return;
      this.S = Math.max(1, Math.min(3, Math.floor(200 / walk.fh)));
      const S = this.S;
      const box = measureFrame(walk.img, walk.fw, walk.fh);
      // Centre des cases (toutes les animations sont centrées sur le même point)
      this.centerY = (walk.fh / 2 - (walk.fh - 1 - box.bottom)) * S;
      this.w = Math.max(30, (box.right - box.left + 1) * S);
      this.h = Math.max(24, (box.bottom - box.top + 1) * S);
      this.body.style.width = this.w + 'px';
      this.body.style.height = this.h + 'px';
      this.shadow.style.bottom = '-5px';
      this.renderFrame(0);
    }

    animName() {
      const a = this.anims;
      if (this.sleeping || this.asleep) return a.sleep ? 'sleep' : (a.idle ? 'idle' : 'walk');
      if (this.charging) return 'walk';
      if (this.hopping && a.hop) return 'hop';
      const moving = (this.mode === 'walk' || this.mode === 'run') && !this.frozen && !this.dragging;
      if (moving) return 'walk';
      return a.idle ? 'idle' : 'walk';
    }

    renderFrame(dt) {
      if (!this.anims) return;
      let name = this.animName();
      const a = this.anims[name] || this.anims.walk;
      if (!a) return;
      if (name !== this.animCur) { this.animCur = name; this.animT = 0; }
      const still = name === 'walk' && !this.anims.idle && this.mode !== 'walk' && this.mode !== 'run';
      if (!still) this.animT += dt * 60 * (this.mode === 'run' && name === 'walk' ? 1.8 : 1);
      if (name === 'hop' && this.animT >= a.total * 2) this.hopping = false;
      let t = this.animT % a.total;
      let col = 0;
      for (; col < a.durations.length - 1; col++) {
        t -= a.durations[col];
        if (t < 0) break;
      }
      col = Math.min(col, a.cols - 1);

      let row = 0;
      if (a.rows >= 8) {
        if (name === 'walk' || name === 'hop') row = this.dir > 0 ? 2 : 6;
        else if (this.frozen || this.dragging) row = 0;
        else row = this.dir > 0 ? 1 : 7;
      }
      row = Math.min(row, a.rows - 1);

      const S = this.S;
      const st = this.skin.style;
      if (this.curSheet !== a) {
        this.curSheet = a;
        st.backgroundImage = `url("${a.sheet}")`;
        st.backgroundSize = `${a.img.naturalWidth * S}px ${a.img.naturalHeight * S}px`;
        st.width = a.fw * S + 'px';
        st.height = a.fh * S + 'px';
        st.left = (this.w / 2 - (a.fw * S) / 2) + 'px';
        st.bottom = (this.centerY - (a.fh * S) / 2) + 'px';
      }
      st.backgroundPosition = `${-col * a.fw * S}px ${-row * a.fh * S}px`;
    }

    mount(x) {
      this.x = Math.max(0, Math.min(x, window.innerWidth - this.w));
      layer.appendChild(this.el);
      this.render(0);
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }

    tick(t) {
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      if (!this.frozen && !this.dragging && !this.charging) {
        if (this.isWild) {
          this.life -= dt;
          if (this.life <= 0 && this === wild && !busy) {
            wild = null;
            say(`${this.info.name} sauvage est parti…`);
            this.leave();
            return;
          }
        }
        if (!(this.isWild && this.asleep)) {
          this.timer -= dt;
          if (this.timer <= 0) {
            if (this.isWild) this.nextWild();
            else this.nextBuddy();
          }
          if (this.mode === 'look') {
            this.lookT -= dt;
            if (this.lookT <= 0) { this.dir *= -1; this.lookT = rand(0.5, 1.1); }
          }
          if (this.mode === 'walk' || this.mode === 'run') {
            this.x += this.dir * this.speed * (this.mode === 'run' ? 2.6 : 1) * dt;
            const max = window.innerWidth - this.w;
            if (this.x < 0) { this.x = 0; this.dir = 1; }
            if (this.x > max) { this.x = Math.max(0, max); this.dir = -1; }
          }
        }
      }
      this.render(dt);
      this.raf = requestAnimationFrame(this.tick);
    }

    nextWild() {
      if (this.mode === 'walk') {
        this.mode = 'idle';
        this.timer = rand(1, 3.5);
      } else {
        this.mode = 'walk';
        this.timer = rand(2, 6);
        if (Math.random() < 0.45) this.dir *= -1;
      }
    }

    // Ce que fait un Pokémon de l'équipe ensuite
    nextBuddy() {
      if (this.sleeping) {
        this.setSleep(false);
        this.emote(Math.random() < 0.5 ? '!' : '♪');
        this.mode = 'idle';
        this.timer = rand(1, 2);
        return;
      }
      const h = new Date().getHours();
      const night = h >= 22 || h < 7;
      const choices = [['walk', 38], ['idle', 20], ['sleep', night ? 40 : 7], ['run', 8], ['hop', 8], ['look', 9]];
      let r = Math.random() * choices.reduce((a, c) => a + c[1], 0);
      let mode = 'idle';
      for (const [m, w] of choices) { if ((r -= w) < 0) { mode = m; break; } }
      this.mode = mode;
      switch (mode) {
        case 'walk': this.timer = rand(2, 6); if (Math.random() < 0.45) this.dir *= -1; break;
        case 'run': this.timer = rand(1, 2.5); if (Math.random() < 0.5) this.dir *= -1; break;
        case 'sleep': this.timer = rand(12, 30); this.setSleep(true); break;
        case 'hop': this.timer = 1.4; this.hop(); break;
        case 'look': this.timer = rand(2, 3.5); this.lookT = rand(0.5, 1); if (Math.random() < 0.4) this.emote('?'); break;
        default: this.timer = rand(1.5, 4);
      }
    }

    setSleep(on) {
      this.sleeping = on;
      this.el.classList.toggle('asleep', on);
      if (on && !this.zzz) {
        this.zzz = el('div', 'zzz', this.body);
        this.zzz.textContent = 'z';
      } else if (!on && this.zzz) {
        this.zzz.remove();
        this.zzz = null;
      }
    }

    hop() {
      if (this.anims && this.anims.hop) {
        this.hopping = true;
        this.animCur = null;
      } else {
        this.body.animate([
          { transform: 'translateY(0)' }, { transform: 'translateY(-20px)', offset: 0.25 },
          { transform: 'translateY(0)', offset: 0.5 }, { transform: 'translateY(-12px)', offset: 0.75 },
          { transform: 'translateY(0)' },
        ], { duration: 900, easing: 'ease-in-out' });
      }
      this.emote('♪');
    }

    // Clic sur un Pokémon de l'équipe
    poke() {
      if (this.sleeping) {
        this.setSleep(false);
        this.emote('!');
        this.mode = 'idle';
        this.timer = rand(1.5, 3);
      } else {
        this.emote('♥');
        Sound.sfx('heart');
        send({ type: 'pet', id: this.data.id, shiny: this.data.shiny }).then((r) => {
          if (r && r.levelUp) say(`💖 ${this.info.name} t'aime de plus en plus ! (${r.hearts}/5 cœurs)`);
        });
        if (Math.random() < 0.3) Sound.cry(this.data.id);
        this.hop();
        this.mode = 'idle';
        this.timer = 1.4;
      }
    }

    render(dt) {
      this.el.style.transform = `translate3d(${this.x}px, ${-this.y}px, 0)`;
      if (this.anim) {
        this.renderFrame(dt);
      } else {
        const moving = (this.mode === 'walk' || this.mode === 'run') && !this.frozen && !this.asleep && !this.sleeping && !this.dragging;
        this.el.classList.toggle('walking', moving && !this.fly);
        this.el.classList.toggle('running', this.mode === 'run');
        this.img.style.transform = this.dir > 0 ? 'scaleX(-1)' : 'none';
      }
    }

    center() {
      return { x: this.x + this.w / 2, y: this.y + this.h * 0.45 };
    }

    emote(text) {
      const e = el('div', 'emote', this.el);
      e.textContent = text;
      setTimeout(() => e.remove(), 950);
    }

    remove() {
      cancelAnimationFrame(this.raf);
      this.el.remove();
    }

    async leave() {
      this.frozen = true;
      await this.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' }).finished.catch(() => {});
      this.remove();
    }
  }

  // ---------- Effets ----------
  function puffAt(x, y, n = 7) {
    for (let i = 0; i < n; i++) {
      const p = el('div', 'puff', layer);
      const a = (i / n) * Math.PI * 2;
      const d = rand(22, 40);
      p.animate([
        { transform: `translate(${x - 9}px, ${-(y - 9)}px) scale(.4)`, opacity: 1 },
        { transform: `translate(${x - 9 + Math.cos(a) * d}px, ${-(y - 9 + Math.sin(a) * d)}px) scale(1.1)`, opacity: 0 },
      ], { duration: 550, easing: 'ease-out' }).finished.then(() => p.remove(), () => p.remove());
    }
  }

  function starsAt(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      const s = el('div', 'star', layer);
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.35;
      const d = rand(45, 75);
      s.animate([
        { transform: `translate(${x - 6}px, ${-(y - 6)}px) scale(.5) rotate(0)`, opacity: 1 },
        { transform: `translate(${x - 6 + Math.cos(a) * d}px, ${-(y - 6 - Math.sin(a) * d)}px) scale(1.2) rotate(180deg)`, opacity: 0 },
      ], { duration: 900, easing: 'cubic-bezier(.2,.8,.3,1)' }).finished.then(() => s.remove(), () => s.remove());
    }
  }

  // ---------- Balls ----------
  async function loadBalls(keys) {
    const missing = keys.filter((k) => !ballImgs[k]);
    if (missing.length) Object.assign(ballImgs, (await send({ type: 'balls', keys: missing })) || {});
  }

  function makeBall(key) {
    const b = el('div', 'ball', layer);
    const img = el('img', '', b);
    img.src = ballImgs[key] || '';
    return {
      el: b,
      img,
      x: 0,
      y: 0,
      set(x, y, rot = 0) {
        this.x = x;
        this.y = y;
        b.style.transform = `translate3d(${x - 15}px, ${-(y - 15)}px, 0)`;
        img.style.transform = `rotate(${rot}deg)`;
      },
    };
  }

  function animate(dur, step) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const f = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        step(k);
        if (k < 1) requestAnimationFrame(f);
        else resolve();
      };
      requestAnimationFrame(f);
    });
  }

  function arc(ball, from, to, dur) {
    const apex = Math.max(from.y, to.y) + 170;
    const cy = 2 * apex - (from.y + to.y) / 2;
    return animate(dur, (k) => {
      const x = from.x + (to.x - from.x) * k;
      const y = (1 - k) * (1 - k) * from.y + 2 * (1 - k) * k * cy + k * k * to.y;
      ball.set(x, y, k * 900 * Math.sign(to.x - from.x || 1));
    });
  }

  function bounceOut(k) {
    const n = 7.5625, d = 2.75;
    if (k < 1 / d) return n * k * k;
    if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
    if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
    return n * (k -= 2.625 / d) * k + 0.984375;
  }

  function fall(ball, fromY, toY, dur) {
    const x = ball.x;
    return animate(dur, (k) => ball.set(x, fromY + (toY - fromY) * bounceOut(k)));
  }

  function wobble(ball) {
    Sound.sfx('wobble');
    return ball.img.animate([
      { transform: 'rotate(0)' }, { transform: 'rotate(-28deg)' }, { transform: 'rotate(0)' },
      { transform: 'rotate(22deg)' }, { transform: 'rotate(0)' },
    ], { duration: 620, easing: 'ease-in-out' }).finished;
  }

  function ctxFor(mon) {
    return {
      p: mon.info,
      id: mon.data.id,
      turn: mon.turns,
      caughtBefore: !!state.caught[mon.data.id],
      hour: new Date().getHours(),
      total: state.total,
      asleep: mon.asleep,
      teamIds: (state.team || []).map((t) => t.id),
    };
  }

  // ---------- Menu des Balls ----------
  function closeMenu() {
    if (!menu) return;
    menu.el.remove();
    if (!busy && menu.mon === wild) menu.mon.frozen = false;
    menu = null;
  }

  async function openMenu(mon) {
    closeMenu();
    mon.frozen = true;
    const balls = availableBalls(state);
    await loadBalls([...balls.map((b) => b.key), 'razz-berry']);
    if (wild !== mon || busy) return;
    const ctx = ctxFor(mon);

    const m = el('div', 'menu');
    const title = el('div', 'title', m);
    title.append(`${mon.info.name} ${mon.asleep ? 'endormi' : 'sauvage'}`);
    if (mon.data.shiny) el('span', 'sh', title).textContent = '✦ chromatique';
    const hint = el('div', 'hint', m);
    const defaultHint = 'Choisis une Ball à lancer. Les pastilles indiquent les bonus contre ce Pokémon.';
    hint.textContent = defaultHint;
    const grid = el('div', 'grid', m);

    for (const b of balls) {
      const btn = el('button', 'ballbtn', grid);
      const img = el('img', '', btn);
      img.src = ballImgs[b.key] || '';
      const mod = b.mod(ctx);
      if (b.limited) {
        el('span', 'badge cnt', btn).textContent = '×' + masterStock(state);
      } else if (mod > 1) {
        el('span', 'badge', btn).textContent = '×' + fmt(mod);
      } else if (mod < 1) {
        el('span', 'badge bad', btn).textContent = '×' + fmt(mod);
      }
      btn.addEventListener('mouseenter', () => { hint.textContent = `${b.name} — ${b.desc}`; });
      btn.addEventListener('mouseleave', () => { hint.textContent = defaultHint; });
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        throwBall(mon, b);
      });
    }

    // Combat : choisir un Pokémon de l'équipe puis une de ses 4 attaques
    const fight = el('div', 'actions', m);
    el('small', '', fight).textContent = `⚔️ Combattre (PV ${hpText(mon)} · capture ×${fmt(hpBonus(mon))}). S'il tombe K.O., il est perdu !`;
    const mates = teamMons();
    const moveGrid = el('div', 'moves', null);
    let picked = mates.find((x) => x.data.id === lastFighter) || mates[0];
    const mateBtns = new Map();
    const showMoves = async (mate) => {
      picked = mate;
      lastFighter = mate.data.id;
      for (const [x, btn] of mateBtns) btn.classList.toggle('on', x === mate);
      moveGrid.textContent = 'Chargement des attaques…';
      const [mine, theirs] = await Promise.all([battleData(mate.data.id), battleData(mon.data.id)]);
      if (picked !== mate || !moveGrid.isConnected) return;
      if (!mine || !theirs) {
        moveGrid.textContent = 'Attaques indisponibles (vérifie ta connexion).';
        return;
      }
      moveGrid.textContent = '';
      for (const move of mine.moves) {
        const eff = move.typeless ? 1 : effectiveness(move.type, theirs.types);
        const btn = el('button', 'move', moveGrid);
        btn.style.setProperty('--type', TYPE_COLORS[move.type]);
        el('b', '', btn).textContent = move.name;
        el('span', '', btn).textContent = `${TYPES_FR[move.type]} · ${move.power}`;
        if (eff !== 1) el('em', eff > 1 ? 'good' : 'bad', btn).textContent = '×' + fmtEff(eff);
        const detail = `${move.special ? 'Spéciale' : 'Physique'} · Puissance ${move.power} · Précision ${move.accuracy || '—'}`
          + ` · ${effLabel(eff)}`;
        btn.addEventListener('mouseenter', () => { hint.textContent = `${move.name} — ${detail}`; });
        btn.addEventListener('mouseleave', () => { hint.textContent = defaultHint; });
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          attack(mon, mate, move, mine, theirs);
        });
      }
    };
    for (const mate of mates) {
      const btn = el('button', 'act', fight);
      btn.textContent = mate.info.name;
      mateBtns.set(mate, btn);
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        showMoves(mate);
      });
    }
    if (picked) {
      m.appendChild(moveGrid);
    } else {
      el('small', '', fight).textContent = 'Mets un Pokémon à l\'écran pour pouvoir combattre.';
    }

    // Baie Framby
    const bagRow = el('div', 'actions', m);
    const berryBtn = el('button', 'act', bagRow);
    el('img', '', berryBtn).src = ballImgs['razz-berry'] || '';
    const have = (state.bag && state.bag.razz) || 0;
    berryBtn.append(mon.berried ? 'Baie Framby donnée ✓' : `Donner une Baie Framby (×${have})`);
    berryBtn.disabled = mon.berried || !have;
    berryBtn.addEventListener('click', async (ev) => {
      ev.stopPropagation();
      berryBtn.disabled = true;
      const r = await send({ type: 'useBerry', key: 'razz' });
      if (!r || !r.ok || wild !== mon) return;
      mon.berried = true;
      mon.emote('♥');
      Sound.sfx('heart');
      closeMenu();
      say(`${mon.info.name} croque la baie. Il a l'air plus facile à attraper !`);
    });

    const run = el('button', 'run', m);
    run.textContent = 'Laisser tranquille';
    run.addEventListener('click', (ev) => {
      ev.stopPropagation();
      closeMenu();
    });

    const left = Math.max(8, Math.min(mon.x + mon.w / 2 - 150, window.innerWidth - 308));
    m.style.left = left + 'px';
    m.style.bottom = (mon.y + mon.h + 14) + 'px';
    layer.appendChild(m);
    menu = { el: m, mon };
    if (picked) showMoves(picked);
  }

  document.addEventListener('mousedown', (e) => {
    if (menu && !e.composedPath().includes(host)) closeMenu();
  }, true);

  // ---------- Capture ----------
  async function throwBall(mon, ball) {
    if (busy || wild !== mon) return;
    busy = true;
    closeMenu();
    mon.frozen = true;
    // Le stock est vérifié par le service d'arrière-plan (évite d'utiliser
    // deux fois la même Master Ball depuis deux onglets)
    const okThrow = await send({ type: 'throw', ball: ball.key });
    if (!okThrow || !okThrow.ok) {
      say(ball.limited ? 'Tu n\'as plus de Master Ball !' : 'Impossible de lancer cette Ball.');
      mon.frozen = false;
      busy = false;
      return;
    }

    const ctx = ctxFor(mon);
    mon.turns++;
    const mod = ball.mod(ctx);
    let p = 1;
    if (mod !== Infinity) {
      const bonus = (mon.asleep ? 2 : 1) * hpBonus(mon) * (mon.berried ? 1.5 : 1);
      const a = Math.min(1, (mon.info.cr * mod * bonus) / 255);
      p = Math.sqrt(a);
    }
    // 4 tests comme dans les jeux : 3 secousses puis le "clic"
    const q = Math.pow(p, 0.25);
    let s = 0;
    while (s < 4 && Math.random() < q) s++;
    const success = s === 4;
    const shakes = Math.min(3, s);

    const c = mon.center();
    const fromX = c.x < window.innerWidth / 2 ? window.innerWidth - 30 : 30;
    const b = makeBall(ball.key);
    b.set(fromX, -30);
    Sound.sfx('throw');
    await arc(b, { x: fromX, y: -30 }, { x: c.x, y: c.y + 10 }, 700);

    // Le Pokémon est aspiré dans la Ball
    puffAt(c.x, c.y + 10, 8);
    Sound.sfx('absorb');
    const absorb = mon.body.animate([
      { transform: 'scale(1)', filter: 'brightness(1)', opacity: 1 },
      { transform: 'scale(1.05)', filter: 'brightness(3.5)', opacity: 1, offset: 0.3 },
      { transform: 'scale(0)', filter: 'brightness(4)', opacity: 0 },
    ], { duration: 450, fill: 'forwards', easing: 'ease-in' });
    await absorb.finished;
    mon.shadow.style.opacity = '0';

    await fall(b, c.y + 10, 15, 650);
    for (let i = 0; i < shakes; i++) {
      await wait(320);
      await wobble(b);
    }
    await wait(380);

    if (success) {
      starsAt(b.x, b.y);
      Sound.sfx('catch');
      b.img.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(.55)' }], { duration: 300, fill: 'forwards' });
      wild = null;
      mon.remove();
      const res = await send({ type: 'caught', id: mon.data.id, shiny: mon.data.shiny, ball: ball.key });
      const name = mon.info.name;
      say(`Gotcha ! ${name} est attrapé !`, 2400);
      setTimeout(() => {
        b.el.animate([{ opacity: 1 }, { opacity: 0, transform: b.el.style.transform + ' translateY(-10px)' }], { duration: 500, fill: 'forwards' })
          .finished.then(() => b.el.remove());
      }, 1300);
      if (res) {
        if (res.isNew) say(`Les données de ${name} ont été ajoutées au Pokédex !`);
        for (const n of res.unlocked) say(`Nouvelle Ball débloquée : ${n} !`).then(() => {});
        if (res.unlocked.length) setTimeout(() => Sound.sfx('unlock'), 2600);
        if (res.masterGained) say('Incroyable ! Tu as reçu une Master Ball !');
        if (res.regionDone) {
          setTimeout(() => Sound.sfx('fanfare'), 1800);
          say(`✦ Bravo ! Tu as complété le Pokédex de ${res.regionDone} !`, 4000);
        }
      }
    } else {
      puffAt(b.x, b.y, 8);
      Sound.sfx('break');
      b.el.remove();
      mon.shadow.style.opacity = '';
      absorb.cancel();
      await mon.body.animate([
        { transform: 'scale(0)', filter: 'brightness(4)', opacity: 0 },
        { transform: 'scale(1)', filter: 'brightness(1)', opacity: 1 },
      ], { duration: 380, easing: 'ease-out' }).finished;
      const lines = ['Oh non ! Le Pokémon s\'est libéré !', 'Raah ! Ça y était presque !', 'Mince ! Presque !', 'Argh ! Si proche !'];
      say(lines[shakes]);
      const fleeChance = mon.asleep || mon.berried ? 0 : (mon.info.legendary || mon.info.mythical ? 0.2 : 0.1);
      if (Math.random() < fleeChance) {
        await wait(700);
        say(`${mon.info.name} s'est enfui !`);
        Sound.sfx('flee');
        send({ type: 'fled' });
        wild = null;
        mon.leave();
      } else {
        mon.frozen = false;
        mon.emote('!');
      }
    }
    busy = false;
  }

  // ---------- Apparition ----------
  async function spawn(forced, reward) {
    if (wild || busy || !state || !state.region || blockedHere() || document.fullscreenElement) return false;
    if (!reward && (focusActive() || (!forced && !state.settings.enabled))) return false;
    const data = reward || await send({ type: 'spawn', host: location.hostname });
    if (!data || wild) return false;
    const mon = new Mon(data, true);
    await mon.ready;
    if (wild) return false;
    wild = mon;
    mon.mount(rand(20, Math.max(21, window.innerWidth - mon.w - 20)));
    const c = mon.center();
    puffAt(c.x, mon.y + 10, 9);
    mon.body.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)' }],
      { duration: 420, easing: 'ease-out' });
    mon.emote('!');
    Sound.sfx('appear');
    setTimeout(() => Sound.cry(data.id), 250);
    // L'équipe réagit à l'arrivée du Pokémon sauvage
    for (const m of teamMons()) {
      if (m.sleeping || m.dragging) continue;
      m.dir = mon.x > m.x ? 1 : -1;
      m.mode = 'idle';
      m.timer = rand(2, 4);
      setTimeout(() => m.emote('!'), rand(100, 500));
    }
    mon.el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (busy) return;
      if (menu && menu.mon === mon) closeMenu();
      else openMenu(mon);
    });

    const name = data.info.name;
    const shinyTxt = data.shiny ? ' chromatique' : '';
    if (data.info.mythical) say(`✦ Le Pokémon fabuleux ${name}${shinyTxt} apparaît !`, 3500);
    else if (data.info.legendary) say(`✦ Le Pokémon légendaire ${name}${shinyTxt} apparaît !`, 3500);
    else if (data.info.ub) say(`Une Ultra-Chimère apparaît : ${name}${shinyTxt} !`, 3500);
    else if (data.shiny) say(`✦ Un ${name} chromatique sauvage apparaît !`, 3500);
    else if (data.asleep) say(`Un ${name} sauvage fait la sieste…`);
    else say(`Un ${name} sauvage apparaît !`);
    return true;
  }

  // ---------- Équipe à l'écran ----------
  const teamKey = (t) => `${t.id}|${t.shiny ? 1 : 0}`;
  const teamMons = () => [...team.values()].filter((m) => m instanceof Mon);

  // Clic = caresse (ou réveil) ; glisser = déplacer le Pokémon
  function makeDraggable(m) {
    m.el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const x0 = m.x;
      let lastX = e.clientX;
      let moved = false;
      try { m.el.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
      const move = (ev) => {
        const dx = ev.clientX - startX;
        if (!moved && Math.abs(dx) > 5) {
          moved = true;
          m.dragging = true;
          m.el.classList.add('dragging');
          if (m.sleeping) m.setSleep(false);
        }
        if (moved) {
          m.x = Math.max(0, Math.min(x0 + dx, window.innerWidth - m.w));
          if (ev.clientX !== lastX) m.dir = ev.clientX > lastX ? 1 : -1;
          lastX = ev.clientX;
        }
      };
      const up = () => {
        m.el.removeEventListener('pointermove', move);
        m.el.removeEventListener('pointerup', up);
        m.el.removeEventListener('pointercancel', up);
        if (moved) {
          m.dragging = false;
          m.el.classList.remove('dragging');
          m.mode = 'idle';
          m.timer = rand(1, 2.5);
          m.emote('!');
        } else {
          m.poke();
        }
      };
      m.el.addEventListener('pointermove', move);
      m.el.addEventListener('pointerup', up);
      m.el.addEventListener('pointercancel', up);
    });
    m.el.addEventListener('click', (e) => e.stopPropagation());
  }

  function syncTeam() {
    const want = state && state.settings.companion && !blockedHere() && !focusActive() ? (state.team || []) : [];
    const keys = want.map(teamKey);
    for (const [key, m] of team) {
      if (!keys.includes(key) && m !== 'evolving') {
        if (m instanceof Mon) m.leave();
        team.delete(key);
      }
    }
    want.forEach(async (t, i) => {
      const key = teamKey(t);
      const cur = team.get(key);
      if (cur instanceof Mon) cur.el.classList.toggle('ready', !!t.ready);
      if (cur) return;
      team.set(key, 'loading');
      const data = await send({ type: 'mon', id: t.id, shiny: t.shiny });
      if (!data || team.get(key) !== 'loading') { if (team.get(key) === 'loading') team.delete(key); return; }
      const m = new Mon(data, false);
      await m.ready;
      if (team.get(key) !== 'loading') return;
      const slot = window.innerWidth / Math.max(1, want.length);
      m.mount(slot * i + rand(0, Math.max(0, slot - m.w)));
      m.el.classList.toggle('ready', !!t.ready);
      makeDraggable(m);
      team.set(key, m);
      puffAt(m.center().x, m.y + 10, 6);
    });
  }

  // ---------- Évolution ----------
  async function playEvolution(ev) {
    const oldKey = teamKey({ id: ev.from, shiny: ev.shiny });
    const newKey = teamKey({ id: ev.to, shiny: ev.shiny });
    const old = team.get(oldKey);
    if (!(old instanceof Mon)) return;
    team.delete(oldKey);
    team.set(newKey, 'evolving');
    const dataP = send({ type: 'mon', id: ev.to, shiny: ev.shiny });

    old.frozen = true;
    old.mode = 'idle';
    if (old.sleeping) old.setSleep(false);
    old.el.classList.remove('ready');
    say(`Quoi ? ${old.info.name} évolue !`, 3000);
    Sound.cry(ev.from);
    setTimeout(() => Sound.sfx('evolve'), 600);
    await wait(600);
    for (let i = 0; i < 7; i++) {
      await old.body.animate([
        { filter: 'brightness(1)', transform: 'scale(1)' },
        { filter: 'brightness(0) invert(1)', transform: `scale(${1 + i * 0.04})` },
        { filter: 'brightness(1)', transform: 'scale(1)' },
      ], { duration: 520 - i * 45 }).finished;
    }
    const data = await dataP;
    const c = old.center();
    old.remove();
    if (!data || team.get(newKey) !== 'evolving') {
      team.delete(newKey);
      syncTeam();
      return;
    }
    const m = new Mon(data, false);
    await m.ready;
    m.mount(c.x - m.w / 2);
    m.body.animate([
      { filter: 'brightness(0) invert(1)', transform: 'scale(.5)' },
      { filter: 'brightness(0) invert(1)', transform: 'scale(1.1)', offset: 0.5 },
      { filter: 'brightness(1)', transform: 'scale(1)' },
    ], { duration: 900, easing: 'ease-out' });
    puffAt(c.x, c.y, 10);
    starsAt(c.x, c.y + 20, 10);
    makeDraggable(m);
    team.set(newKey, m);
    Sound.sfx('fanfare');
    setTimeout(() => Sound.cry(ev.to), 1100);
    say(`Félicitations ! Ton ${old.info.name} a évolué en ${data.info.name} !`, 4000);
    m.emote('♪');
    syncTeam();
  }

  // Quand deux Pokémon de l'équipe se croisent, ils se font un câlin
  setInterval(() => {
    const mons = teamMons().filter((m) => !m.sleeping && !m.dragging && !m.frozen);
    const now = Date.now();
    for (let i = 0; i < mons.length; i++) {
      for (let j = i + 1; j < mons.length; j++) {
        const a = mons[i], b = mons[j];
        if (Math.abs(a.center().x - b.center().x) > 70) continue;
        if (now - (a.lastLove || 0) < 20000 || now - (b.lastLove || 0) < 20000 || Math.random() > 0.4) continue;
        a.lastLove = b.lastLove = now;
        a.dir = b.x > a.x ? 1 : -1;
        b.dir = -a.dir;
        for (const m of [a, b]) { m.mode = 'idle'; m.timer = rand(2, 3); m.emote('♥'); }
      }
    }
  }, 2000);

  // ---------- Combats ----------
  // Moins il a de PV, plus la capture est facile (jusqu'à ×3, comme dans les jeux)
  const hpBonus = (mon) => 1 + (1 - mon.hp) * 2;
  const hpText = (mon) => `${Math.max(1, Math.round(mon.hp * 100))} %`;
  const fmtEff = (e) => String(e).replace('.', ',');
  const effLabel = (e) => (e === 0 ? 'Aucun effet' : e > 1 ? 'Super efficace' : e < 1 ? 'Pas très efficace' : 'Efficacité normale');
  const battleCache = {};
  let lastFighter = null;

  async function battleData(id) {
    if (!battleCache[id]) {
      const d = await send({ type: 'battleData', id });
      if (d) battleCache[id] = d;
    }
    return battleCache[id];
  }

  function showHp(mon) {
    if (!mon.hpBar) {
      mon.hpBar = el('div', 'hp', mon.el);
      el('i', '', mon.hpBar);
    }
    const bar = mon.hpBar.firstChild;
    bar.style.width = mon.hp * 100 + '%';
    bar.style.background = mon.hp > 0.5 ? '#3fbf5d' : mon.hp > 0.2 ? '#fab005' : '#e03131';
  }

  async function attack(mon, mate, move, mine, theirs) {
    if (busy || wild !== mon || !mate.el.isConnected) return;
    busy = true;
    closeMenu();
    mon.frozen = true;
    mate.setSleep(false);
    mate.frozen = true;
    mate.charging = true;
    mate.mode = 'run';

    // Le Pokémon court jusqu'à son adversaire
    const fromLeft = mate.x < mon.x;
    const from = mate.x;
    const to = Math.max(0, Math.min(fromLeft ? mon.x - mate.w + 6 : mon.x + mon.w - 6, window.innerWidth - mate.w));
    mate.dir = to >= from ? 1 : -1;
    await animate(500, (k) => { mate.x = from + (to - from) * k; });
    mate.dir = fromLeft ? 1 : -1;
    mon.dir = -mate.dir;

    say(`${mate.info.name} utilise ${move.name} !`, 1500);
    Sound.cry(mate.data.id);
    await mate.body.animate([
      { transform: 'translateX(0)' }, { transform: `translateX(${mate.dir * 28}px)` }, { transform: 'translateX(0)' },
    ], { duration: 350, easing: 'ease-in' }).finished;

    const hearts = heartsOf(state.friend && state.friend[friendKey(mate.data.id, mate.data.shiny)]);
    const res = computeDamage(mine, theirs, move, hearts);
    const maxHp = maxHpOf(theirs.stats);
    const lost = Math.min(mon.hp, res.damage / maxHp);
    mon.hp = Math.max(0, mon.hp - res.damage / maxHp);
    if (mon.hp < 0.001) mon.hp = 0;
    if (mon.asleep) {
      mon.asleep = false;
      mon.setSleep(false);
    }

    if (res.miss) {
      Sound.sfx('flee');
      mon.emote('?');
      say(`${mate.info.name} rate son attaque !`, 1600);
    } else if (res.eff === 0) {
      say(`Ça n'affecte pas ${mon.info.name}…`, 1800);
    } else {
      Sound.sfx('break');
      const c = mon.center();
      puffAt(c.x, c.y, res.crit ? 12 : 6);
      if (res.crit) starsAt(c.x, c.y + 20, 6);
      showHp(mon);
      await mon.body.animate([
        { filter: 'brightness(1)', transform: 'translateX(0)' },
        { filter: 'brightness(3)', transform: `translateX(${mate.dir * 12}px)` },
        { filter: 'brightness(1)', transform: 'translateX(0)' },
        { filter: 'brightness(3)', transform: 'translateX(0)' },
        { filter: 'brightness(1)', transform: 'translateX(0)' },
      ], { duration: 500 }).finished;
      if (res.hits > 1) say(`Touché ${res.hits} fois !`, 1400);
      if (res.crit) say('Coup critique !', 1400);
      if (res.eff > 1) say('C\'est super efficace !', 1500);
      else if (res.eff < 1) say('Ce n\'est pas très efficace…', 1500);
      say(`${mon.info.name} perd ${Math.max(1, Math.round(lost * 100))} % de ses PV.`, 1600);
    }

    const ko = mon.hp === 0;
    send({ type: 'battle', first: !mon.fought, ko, id: mate.data.id, shiny: mate.data.shiny });
    mon.fought = true;
    mate.charging = false;
    mate.frozen = false;
    mate.mode = 'idle';
    mate.timer = rand(2, 3);

    if (ko) {
      // K.O. : le Pokémon sauvage disparaît, plus moyen de le capturer
      wild = null;
      Sound.cry(mon.data.id);
      say(`${mon.info.name} est K.O. ! Tu ne peux plus l'attraper.`, 3200);
      await mon.body.animate([
        { transform: 'translateY(0) scale(1)', opacity: 1 },
        { transform: 'translateY(30px) scale(1, .3)', opacity: 0 },
      ], { duration: 900, easing: 'ease-in', fill: 'forwards' }).finished;
      mon.remove();
      busy = false;
      return;
    }
    mon.life = Math.max(mon.life, 90);
    busy = false;
    if (wild === mon) openMenu(mon);
  }

  // ---------- Baies à ramasser ----------
  async function spawnBerry() {
    if (berryEl || !state.region) return;
    const berry = BERRIES[Math.floor(Math.random() * BERRIES.length)];
    await loadBalls([berry.item]);
    if (berryEl) return;
    const b = el('button', 'berry', layer);
    berryEl = b;
    b.title = `${berry.name} : clique pour la ramasser`;
    el('img', '', b).src = ballImgs[berry.item] || '';
    b.style.left = rand(20, Math.max(21, window.innerWidth - 60)) + 'px';
    const gone = () => {
      b.remove();
      if (berryEl === b) berryEl = null;
    };
    const timer = setTimeout(gone, 45000);
    b.addEventListener('click', async (e) => {
      e.stopPropagation();
      clearTimeout(timer);
      const r = await send({ type: 'pickBerry', key: berry.key });
      gone();
      if (r && r.ok) {
        Sound.sfx('heart');
        say(`Tu as ramassé une ${berry.name} ! (×${r.n})`, 2000);
      }
    });
  }

  // ---------- Mode concentration ----------
  const focusActive = () => !!(state && state.focus && state.focus.until > Date.now());

  async function checkFocus() {
    const active = focusActive();
    if (active !== focusWas) {
      focusWas = active;
      applyVisibility();
      syncTeam();
    }
    // Session terminée : la récompense arrive sur l'onglet visible
    if (!active && state.focus && !wild && !busy && !blockedHere() && !document.fullscreenElement
        && document.visibilityState === 'visible') {
      const data = await send({ type: 'claimFocus', host: location.hostname });
      if (data) spawn(true, data);
    }
  }

  // ---------- Messages venus du jeu (quêtes, succès...) ----------
  function showNotice() {
    const n = state.notice;
    if (!n || n.id === lastNoticeSeen) return;
    lastNoticeSeen = n.id;
    if (document.visibilityState !== 'visible' || blockedHere() || Date.now() - n.at > 15000) return;
    Sound.sfx('unlock');
    for (const text of n.items) say(text, 3200);
  }

  // ---------- Sites masqués et plein écran ----------
  const blockedHere = () => !!state && isSiteBlocked(state.settings.blocked, location.hostname);

  function applyVisibility() {
    host.style.display = blockedHere() || document.fullscreenElement ? 'none' : '';
    if (focusActive() && berryEl) {
      berryEl.remove();
      berryEl = null;
    }
    if ((blockedHere() || focusActive()) && wild && !busy) {
      closeMenu();
      wild.remove();
      wild = null;
    }
  }
  document.addEventListener('fullscreenchange', applyVisibility);

  // ---------- Démarrage ----------
  async function init() {
    state = await send({ type: 'getState' });
    if (!state) return;
    lastEvoSeen = state.lastEvolution ? state.lastEvolution.at : 0;
    lastNoticeSeen = state.notice ? state.notice.id : 0;
    focusWas = focusActive();
    document.documentElement.appendChild(host);
    applyVisibility();
    syncTeam();

    setTimeout(() => {
      const f = FREQ[state.settings.freq] || FREQ.normal;
      if (Math.random() < f.first) spawn();
    }, rand(3000, 9000));

    let elapsed = 0;
    let berryClock = 0;
    setInterval(() => {
      if (!host.isConnected) document.documentElement.appendChild(host);
      checkFocus();
      if (document.visibilityState !== 'visible' || !state.settings.enabled || blockedHere() || focusActive()) return;
      if (++berryClock >= 120) {
        berryClock = 0;
        if (Math.random() < 0.35) spawnBerry();
      }
      const f = FREQ[state.settings.freq] || FREQ.normal;
      elapsed++;
      if (elapsed >= f.every) {
        elapsed = 0;
        if (Math.random() < f.chance) spawn();
      }
    }, 1000);

    // Expérience de l'équipe : 1 point par minute passée ensemble
    setInterval(() => {
      if (document.visibilityState === 'visible' && !blockedHere() && !focusActive() && state.settings.companion && state.team.length) send({ type: 'teamTick' });
    }, 60000);
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.state) return;
    const v = changes.state.newValue;
    if (!v) return;
    state = v;
    const ev = state.lastEvolution;
    if (ev && ev.at > lastEvoSeen) {
      lastEvoSeen = ev.at;
      if (Date.now() - ev.at < 30000) playEvolution(ev);
    }
    focusWas = focusActive();
    applyVisibility();
    syncTeam();
    showNotice();
    if (!state.settings.enabled && wild && !busy) {
      closeMenu();
      wild.leave();
      wild = null;
    }
  });

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg && msg.type === 'whereAmI') {
      sendResponse({ host: location.hostname });
      return false;
    }
    if (msg && msg.type === 'forceSpawn') {
      if (blockedHere()) {
        sendResponse({ ok: false, reason: 'blocked' });
        return false;
      }
      if (focusActive()) {
        sendResponse({ ok: false, reason: 'focus' });
        return false;
      }
      if (wild) {
        sendResponse({ ok: false, reason: 'already' });
        return false;
      }
      spawn(true).then((ok) => sendResponse({ ok }));
      return true;
    }
    return false;
  });

  init();
})();
