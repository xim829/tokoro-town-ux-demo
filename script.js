// ===== Camera poses (focal point in world coords + scale + bg color) =====
// Each pose's progress is where it sits along the scroll (0-1).
// Between consecutive poses, we interpolate with easing → produces zoom/pan/diagonal motion.

const POSES = [
  { p: 0.00, cx: 2000, cy: 1500, scale: 0.35, bg: '#f6e3d3' }, // wide overview
  { p: 0.12, cx: 1800, cy: 900,  scale: 0.75, bg: '#e8b89a' }, // pan up-left, zoom in to mountains
  { p: 0.27, cx: 850,  cy: 1300, scale: 1.05, bg: '#a8c08a' }, // diagonal down-left to river bridge
  { p: 0.42, cx: 2400, cy: 1450, scale: 0.85, bg: '#8fb88a' }, // sweep right to festival entrance
  { p: 0.58, cx: 2050, cy: 1750, scale: 1.7,  bg: '#3a4a4e' }, // zoom IN deeply (depth) to dancers
  { p: 0.74, cx: 1500, cy: 2400, scale: 0.7,  bg: '#5a6068' }, // pull back diagonally to town
  { p: 0.88, cx: 2700, cy: 2380, scale: 0.95, bg: '#c9b896' }, // pan right across town
  { p: 1.00, cx: 2000, cy: 1500, scale: 0.4,  bg: '#f6e3d3' }, // zoom way out → overview again
];

// ===== Helpers =====
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function lerp(a, b, t) { return a + (b - a) * t; }
function lerpColor(c1, c2, t) {
  const h2r = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
  const [r1,g1,b1] = h2r(c1), [r2,g2,b2] = h2r(c2);
  return `rgb(${Math.round(lerp(r1,r2,t))},${Math.round(lerp(g1,g2,t))},${Math.round(lerp(b1,b2,t))})`;
}

function getCamera(progress) {
  // find segment
  let i = 0;
  for (; i < POSES.length - 1; i++) {
    if (progress <= POSES[i + 1].p) break;
  }
  const a = POSES[i], b = POSES[Math.min(i + 1, POSES.length - 1)];
  const segLen = b.p - a.p || 1;
  const localT = (progress - a.p) / segLen;
  const t = easeInOutCubic(Math.max(0, Math.min(1, localT)));
  return {
    cx: lerp(a.cx, b.cx, t),
    cy: lerp(a.cy, b.cy, t),
    scale: lerp(a.scale, b.scale, t),
    bg: lerpColor(a.bg, b.bg, t),
  };
}

// ===== DOM =====
const world = document.querySelector('.world');
const viewport = document.querySelector('.viewport');
const progressFill = document.querySelector('.progress-fill');
const overlays = document.querySelectorAll('.overlay');
const scrollArrow = document.querySelector('.scroll-arrow');

// ===== Update loop =====
function update() {
  const scrolled = window.scrollY;
  const total = document.documentElement.scrollHeight - window.innerHeight;
  const progress = total > 0 ? scrolled / total : 0;

  // Camera transform: position focal point at viewport center
  const cam = getCamera(progress);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const tx = vw / 2 - cam.cx * cam.scale;
  const ty = vh / 2 - cam.cy * cam.scale;
  world.style.transform = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${cam.scale.toFixed(4)})`;

  // Background
  viewport.style.backgroundColor = cam.bg;

  // Progress bar
  progressFill.style.width = (progress * 100).toFixed(2) + '%';

  // Overlay visibility (with cross-fade based on data-from/data-to)
  overlays.forEach(ov => {
    const from = parseFloat(ov.dataset.from);
    const to = parseFloat(ov.dataset.to);
    const inside = progress >= from && progress <= to;
    // Smooth fade: ramp up at first 15% of range, ramp down at last 15%
    let opacity = 0;
    if (progress >= from && progress <= to) {
      const local = (progress - from) / (to - from);
      const fadeIn = Math.min(1, local / 0.15);
      const fadeOut = Math.min(1, (1 - local) / 0.15);
      opacity = Math.min(fadeIn, fadeOut);
    }
    ov.style.opacity = opacity.toFixed(3);
    ov.style.pointerEvents = opacity > 0.5 ? 'auto' : 'none';
  });

  // Scroll arrow visibility
  scrollArrow.style.opacity = progress > 0.92 ? '0' : '1';
  scrollArrow.style.pointerEvents = progress > 0.92 ? 'none' : 'auto';
}

// rAF throttle
let ticking = false;
window.addEventListener('scroll', () => {
  if (!ticking) {
    requestAnimationFrame(() => { update(); ticking = false; });
    ticking = true;
  }
}, { passive: true });

window.addEventListener('resize', update);

// Click scroll arrow → advance to next pose
scrollArrow.addEventListener('click', () => {
  const total = document.documentElement.scrollHeight - window.innerHeight;
  const progress = window.scrollY / total;
  // find next pose
  const next = POSES.find(p => p.p > progress + 0.01);
  if (next) {
    window.scrollTo({ top: next.p * total, behavior: 'smooth' });
  }
});

// Initial
update();

// ===== Side panels: menu + AI search =====
const backdrop = document.querySelector('.panel-backdrop');
const menuPanel = document.querySelector('[data-panel="menu"]');
const searchPanel = document.querySelector('[data-panel="search"]');
const menuBtn = document.querySelector('.menu-btn');
const avatarBtn = document.querySelector('.avatar-btn');

function openPanel(panel) {
  closeAllPanels();
  panel.classList.add('is-open');
  panel.setAttribute('aria-hidden', 'false');
  backdrop.classList.add('is-open');
}
function closeAllPanels() {
  [menuPanel, searchPanel].forEach(p => {
    p.classList.remove('is-open');
    p.setAttribute('aria-hidden', 'true');
  });
  backdrop.classList.remove('is-open');
}

menuBtn.addEventListener('click', () => openPanel(menuPanel));
avatarBtn.addEventListener('click', () => {
  openPanel(searchPanel);
  setTimeout(() => document.getElementById('searchInput').focus(), 350);
});
document.querySelectorAll('[data-close]').forEach(el => {
  el.addEventListener('click', closeAllPanels);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeAllPanels();
});

// Menu items: scroll to that progress
document.querySelectorAll('.menu-item').forEach(item => {
  item.addEventListener('click', () => {
    const targetProgress = parseFloat(item.dataset.progress);
    const total = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: targetProgress * total, behavior: 'smooth' });
    closeAllPanels();
  });
});

// Overlay button clicks (could open another panel or navigate)
document.querySelectorAll('.ov-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    const page = btn.dataset.page;
    // For demo: open AI search panel pre-filled with the topic
    const queryMap = {
      land: '土地と自然について',
      river: '川と橋について',
      festival: '祭りについて教えて',
      culture: '郷土芸能',
      life: '町の暮らし',
    };
    if (queryMap[page]) {
      openPanel(searchPanel);
      const input = document.getElementById('searchInput');
      input.value = queryMap[page];
      setTimeout(() => handleSearch(queryMap[page]), 250);
    }
  });
});

// ===== AI search logic =====
const SECTIONS = [
  { progress: 0.15, title: '山あいの町', tags: ['山','自然','土地','風景','空気','四季','はじまり'],
    snippet: '山に抱かれた静かな土地。澄んだ空気と稜線の風景が日常を支えています。' },
  { progress: 0.30, title: '川と橋', tags: ['川','橋','水','流れ','石橋','鉄橋','渡る'],
    snippet: '町を貫く一本の川と、両岸をつなぐ二つの橋。' },
  { progress: 0.45, title: '祭りの灯り', tags: ['祭り','お祭り','神輿','屋台','提灯','夏','夜','日程'],
    snippet: '提灯が連なる夜、神輿が町を巡ります。屋台の灯りと声で町が満ちる時間。' },
  { progress: 0.60, title: '舞と人', tags: ['舞','踊り','郷土芸能','伝統','扇','文化','歴史'],
    snippet: '代々伝えられてきた郷土の舞。扇の動きや足の運びに地域の記憶が宿ります。' },
  { progress: 0.78, title: '暮らしの風景', tags: ['暮らし','生活','家','田畑','人','商い','日常'],
    snippet: '家並み、田畑、行き交う人。日々の営みのなかにある町の物語。' },
];

const chatArea = document.getElementById('chatArea');
const searchForm = document.getElementById('searchForm');
const searchInput = document.getElementById('searchInput');

function appendUserMsg(text) {
  const div = document.createElement('div');
  div.className = 'chat-msg user';
  div.innerHTML = `
    <div class="chat-avatar">あ</div>
    <div class="chat-bubble"></div>`;
  div.querySelector('.chat-bubble').textContent = text;
  chatArea.appendChild(div);
  chatArea.scrollTop = chatArea.scrollHeight;
}

function appendThinking() {
  const div = document.createElement('div');
  div.className = 'chat-msg ai';
  div.dataset.thinking = '1';
  div.innerHTML = `
    <div class="chat-avatar">AI</div>
    <div class="chat-bubble">
      <span class="typing"><span></span><span></span><span></span></span>
    </div>`;
  chatArea.appendChild(div);
  chatArea.scrollTop = chatArea.scrollHeight;
  return div;
}

function appendAIMsg(text, matches) {
  const div = document.createElement('div');
  div.className = 'chat-msg ai';
  let suggestHtml = '';
  if (matches && matches.length) {
    suggestHtml = `<div class="ai-suggest">
      ${matches.map(m => `<button class="ai-link" data-progress="${m.progress}"><span>${m.title}</span></button>`).join('')}
    </div>`;
  }
  div.innerHTML = `
    <div class="chat-avatar">AI</div>
    <div class="chat-bubble">${text}${suggestHtml}</div>`;
  chatArea.appendChild(div);
  // wire up the new ai-link buttons
  div.querySelectorAll('.ai-link').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = parseFloat(btn.dataset.progress);
      const total = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo({ top: p * total, behavior: 'smooth' });
      closeAllPanels();
    });
  });
  chatArea.scrollTop = chatArea.scrollHeight;
}

function searchSections(query) {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  return SECTIONS
    .map(s => {
      const haystack = [s.title, s.snippet, ...s.tags].join(' ').toLowerCase();
      let score = 0;
      // direct title match
      if (s.title.toLowerCase().includes(q)) score += 5;
      // tag match
      s.tags.forEach(tag => {
        if (q.includes(tag.toLowerCase()) || tag.toLowerCase().includes(q)) score += 3;
      });
      // any keyword overlap (split query into chars/words and check)
      const words = q.split(/[\s、。,.]+/).filter(Boolean);
      words.forEach(w => {
        if (haystack.includes(w)) score += 1;
      });
      return { ...s, score };
    })
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}

function handleSearch(query) {
  if (!query) return;
  appendUserMsg(query);
  searchInput.value = '';
  const thinking = appendThinking();
  setTimeout(() => {
    thinking.remove();
    const matches = searchSections(query);
    let response;
    if (matches.length === 0) {
      response = `「${query}」にぴったり合う場所は見つかりませんでした。<br>左下の例から選ぶか、別の言葉で試してみてください。`;
      appendAIMsg(response, []);
    } else {
      const top = matches[0];
      response = `${top.snippet}<br><br>関連する場所はこちらです:`;
      appendAIMsg(response, matches);
    }
  }, 700 + Math.random() * 400);
}

searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  handleSearch(searchInput.value);
});

document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    const q = chip.dataset.q;
    searchInput.value = q;
    handleSearch(q);
  });
});
