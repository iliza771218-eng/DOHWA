const CACHE = 'dohwa-v2';
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/index.html', '/manifest.json'])));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
  // 기존 그림판 스크립트를 아래로 교체
  (() => {
    const padBtn = document.getElementById('padBtn');
    const closePad = document.getElementById('closePad');
    const clearPad = document.getElementById('clearPad');
    const undoPad = document.getElementById('undoPad');
    const savePad = document.getElementById('savePad');
    const dlPad = document.getElementById('dlPad');
    const colorInput = document.getElementById('penColor');
    const sizeInput = document.getElementById('penSize');

    let tool = 'pen';
    let bgColor = '#ffffff';
    let drawing = false;
    let lastPt = null;
    let history = [];

    const setupCanvas = () => {
      const rect = drawPad.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(300, Math.round(rect.width || 350));
      const h = Math.max(200, Math.round(rect.height || 240));
      drawPad.width = w * dpr;
      drawPad.height = h * dpr;
      pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fillBg(bgColor);
      history = [drawPad.toDataURL('image/png')];
    };

    const fillBg = (col) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      pctx.save();
      pctx.setTransform(1, 0, 0, 1, 0, 0);
      pctx.globalCompositeOperation = 'source-over';
      pctx.fillStyle = col;
      pctx.fillRect(0, 0, drawPad.width, drawPad.height);
      pctx.restore();
      pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const pushHistory = () => {
      history.push(drawPad.toDataURL('image/png'));
      if (history.length > 20) history.shift();
    };

    const restoreSnapshot = (dataUrl) => {
      const img = new Image();
      img.onload = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        pctx.save();
        pctx.setTransform(1, 0, 0, 1, 0, 0);
        pctx.clearRect(0, 0, drawPad.width, drawPad.height);
        pctx.drawImage(img, 0, 0, drawPad.width, drawPad.height);
        pctx.restore();
        pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      img.src = dataUrl;
    };

    const getPt = (e) => {
      const r = drawPad.getBoundingClientRect();
      const pt = e.touches && e.touches[0] ? e.touches[0] : e;
      return { x: pt.clientX - r.left, y: pt.clientY - r.top };
    };

    const applyStrokeStyle = () => {
      pctx.lineCap = 'round';
      pctx.lineJoin = 'round';
      const sz = Number(sizeInput.value || 5);
      if (tool === 'eraser') {
        pctx.globalCompositeOperation = 'source-over';
        pctx.globalAlpha = 1;
        pctx.strokeStyle = bgColor;
        pctx.lineWidth = sz * 2.2;
      } else if (tool === 'marker') {
        pctx.globalCompositeOperation = 'source-over';
        pctx.globalAlpha = 0.35;
        pctx.strokeStyle = colorInput.value;
        pctx.lineWidth = sz * 2.4;
      } else {
        pctx.globalCompositeOperation = 'source-over';
        pctx.globalAlpha = 1;
        pctx.strokeStyle = colorInput.value;
        pctx.lineWidth = sz;
      }
    };

    const onDown = (e) => {
      e.preventDefault();
      drawing = true;
      lastPt = getPt(e);
      applyStrokeStyle();
      pctx.beginPath();
      pctx.moveTo(lastPt.x, lastPt.y);
      pctx.lineTo(lastPt.x + 0.01, lastPt.y + 0.01);
      pctx.stroke();
    };

    const onMove = (e) => {
      if (!drawing || !lastPt) return;
      e.preventDefault();
      const cur = getPt(e);
      const midX = (lastPt.x + cur.x) / 2;
      const midY = (lastPt.y + cur.y) / 2;
      applyStrokeStyle();
      pctx.beginPath();
      pctx.moveTo(lastPt.x, lastPt.y);
      pctx.quadraticCurveTo(lastPt.x, lastPt.y, midX, midY);
      pctx.stroke();
      lastPt = cur;
    };

    const onUp = () => {
      if (!drawing) return;
      drawing = false;
      lastPt = null;
      pctx.globalAlpha = 1;
      pushHistory();
    };

    ['pointerdown', 'touchstart'].forEach((ev) => drawPad.addEventListener(ev, onDown, { passive: false }));
    ['pointermove', 'touchmove'].forEach((ev) => drawPad.addEventListener(ev, onMove, { passive: false }));
    window.addEventListener('pointerup', onUp);
    window.addEventListener('touchend', onUp);

    padBtn.onclick = () => {
      padModal.classList.add('open');
      requestAnimationFrame(setupCanvas);
    };
    closePad.onclick = () => padModal.classList.remove('open');

    document.getElementById('toolPen').onclick = () => { tool = 'pen'; };
    document.getElementById('toolMarker').onclick = () => { tool = 'marker'; };
    document.getElementById('toolEraser').onclick = () => { tool = 'eraser'; };

    document.querySelectorAll('[data-col]').forEach((b) => {
      b.onclick = () => { colorInput.value = b.dataset.col; tool = 'pen'; };
    });
    document.querySelectorAll('[data-bg]').forEach((b) => {
      b.onclick = () => { bgColor = b.dataset.bg; fillBg(bgColor); pushHistory(); };
    });

    undoPad.onclick = () => {
      if (history.length <= 1) return;
      history.pop();
      restoreSnapshot(history[history.length - 1]);
    };
    clearPad.onclick = () => {
      fillBg(bgColor);
      pushHistory();
    };
    dlPad.onclick = () => {
      const a = document.createElement('a');
      a.download = `dohwa-${Date.now()}.png`;
      a.href = drawPad.toDataURL('image/png');
      a.click();
    };
    savePad.onclick = () => {
      const list = load();
      list.push({ text: '정교하게 그려본 그림이야!', who: 'bot', img: drawPad.toDataURL('image/png') });
      save(list);
      render();
      padModal.classList.remove('open');
    };
  })();const CHAT_KEYS = ['dohwa_chat_v8', 'dohwa_chat_v7', 'dohwa_chat_v6', 'dohwa_chat_v4', 'dohwa_chat_v3'];
const KEY = CHAT_KEYS[0];

function loadMergedChat() {
  const current = JSON.parse(localStorage.getItem(KEY) || '[]');
  if (current.length) return current;
  for (const k of CHAT_KEYS.slice(1)) {
    const old = JSON.parse(localStorage.getItem(k) || '[]');
    if (old.length) {
      localStorage.setItem(KEY, JSON.stringify(old));
      return old;
    }
  }
  return [];
}

