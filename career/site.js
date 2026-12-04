/* 포트폴리오 화면 동작. 이 파일이 없어도 내용은 모두 보인다. */
(() => {
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('js');

  /* 알림 한 줄 */
  const toastEl = $('.toast') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'toast' }));
  toastEl.setAttribute('role', 'status');
  let toastTimer;
  const toast = (msg) => {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  };

  /* 밝은 화면 / 어두운 화면 */
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const setTheme = (dark) => {
    root.dataset.theme = dark ? 'dark' : 'light';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
    $$('[data-theme-toggle]').forEach((b) => b.setAttribute('aria-pressed', String(dark)));
  };
  const flipTheme = (ev) => {
    const next = !isDark();
    if (!document.startViewTransition || calm) { setTheme(next); return; }
    const r = ev && ev.currentTarget && ev.currentTarget.getBoundingClientRect ? ev.currentTarget.getBoundingClientRect() : null;
    root.style.setProperty('--tx', (r ? r.left + r.width / 2 : innerWidth / 2) + 'px');
    root.style.setProperty('--ty', (r ? r.top + r.height / 2 : 0) + 'px');
    root.classList.add('theme-vt');
    document.startViewTransition(() => setTheme(next)).finished.catch(() => {}).then(() => root.classList.remove('theme-vt'));
  };
  $$('[data-theme-toggle]').forEach((b) => {
    b.hidden = false;
    b.setAttribute('aria-pressed', String(isDark()));
    b.addEventListener('click', flipTheme);
  });

  /* 페이지 사이 전환이 중간에 끊겨도 오류로 남기지 않는다 */
  addEventListener('pagereveal', (ev) => { if (ev.viewTransition) ev.viewTransition.finished.catch(() => {}); });

  /* 화면에 들어오면 나타나기, 숫자 세기 */
  const countUp = (el) => {
    if (calm || el.dataset.done) return;
    el.dataset.done = '1';
    const spans = $$('.n', el);
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 1100);
      const eased = 1 - Math.pow(1 - k, 3);
      spans.forEach((s) => { s.textContent = Math.round(Number(s.dataset.n) * eased); });
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  $$('.stat .value, .pipe b').forEach((el) => {
    const text = el.textContent;
    el.setAttribute('aria-label', text);
    el.innerHTML = text.replace(/\d+/g, (n) => `<span class="n" data-n="${n}">${n}</span>`);
  });
  $$('.abilities, .stats, .docs, .pipe, .works').forEach((g) => [...g.children].forEach((c, i) => c.style.setProperty('--i', i % 4)));
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      $$('.value, b', en.target).forEach(countUp);
      io.unobserve(en.target);
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  /* 지금 보고 있는 곳 표시 */
  const spy = (links, cls) => {
    const map = new Map();
    links.forEach((a) => {
      const t = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      if (t) map.set(t, a);
    });
    if (!map.size || !('IntersectionObserver' in window)) return;
    const seen = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => (en.isIntersecting ? seen.add(en.target) : seen.delete(en.target)));
      const first = [...map.keys()].find((t) => seen.has(t));
      map.forEach((a, t) => {
        if (t === first) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        if (cls) t.classList.toggle(cls, t === first);
      });
    }, { rootMargin: '-35% 0px -55% 0px' });
    map.forEach((a, t) => io.observe(t));
  };
  spy($$('.top .links a[href^="#"]'));
  spy($$('.rail a'), 'on');
  $$('.top .links a:not([href^="#"])').forEach((a) => {
    if (a.pathname === location.pathname) a.setAttribute('aria-current', 'page');
  });

  /* 카드 위에서 마우스를 따라오는 빛 */
  if (matchMedia('(hover: hover)').matches) {
    document.addEventListener('pointermove', (ev) => {
      const card = ev.target.closest && ev.target.closest('.card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
      card.style.setProperty('--my', (ev.clientY - r.top) + 'px');
    }, { passive: true });
  }

  /* 주소 복사 */
  $$('[data-copy]').forEach((b) => {
    if (!navigator.clipboard) return;
    b.hidden = false;
    b.addEventListener('click', () => navigator.clipboard.writeText(b.dataset.copy).then(
      () => toast('주소를 복사했습니다'), () => toast('복사하지 못했습니다. 주소를 직접 선택해 주세요')));
  });

  /* 빠른 이동 창 (Ctrl 또는 ⌘ + K) */
  const opener = $('[data-palette-open]');
  if (opener && 'showModal' in document.createElement('dialog')) {
    const items = [];
    $$('main section[id]').forEach((s) => { const h = $('h2', s); if (h) items.push({ t: h.textContent, k: '섹션', go: '#' + s.id }); });
    $$('.rail a').forEach((a) => items.push({ t: '이야기 ' + a.textContent, k: '장면', go: a.getAttribute('href') }));
    $$('.docs a, .work a.go').forEach((a) => items.push({ t: ($('.t', a) || a).textContent.trim(), k: '문서', go: a.getAttribute('href') }));
    items.push({ t: '밝은 화면 / 어두운 화면 바꾸기', k: '동작', run: () => flipTheme() });
    const mail = $('[data-copy]');
    if (mail && navigator.clipboard) items.push({ t: '이메일 주소 복사', k: '동작', run: () => mail.click() });

    const dlg = document.createElement('dialog');
    dlg.className = 'pal';
    dlg.setAttribute('aria-label', '빠른 이동');
    dlg.innerHTML = '<input type="text" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" aria-label="이동할 곳 찾기" placeholder="이동할 곳을 입력하세요" autocomplete="off" spellcheck="false">' +
      '<ul id="pal-list" role="listbox" aria-label="이동할 곳"></ul><footer><span>↑↓ 고르기</span><span>Enter 이동</span><span>Esc 닫기</span></footer>';
    document.body.appendChild(dlg);
    const input = $('input', dlg), list = $('ul', dlg);
    let shown = [], sel = 0;
    const paint = () => {
      const q = input.value.trim().toLowerCase();
      shown = items.filter((it) => !q || it.t.toLowerCase().includes(q) || it.k.includes(q));
      sel = Math.min(sel, Math.max(0, shown.length - 1));
      list.innerHTML = shown.length ? '' : '<li class="empty" role="presentation">맞는 곳이 없습니다</li>';
      shown.forEach((it, i) => {
        const li = document.createElement('li');
        li.id = 'pal-' + i;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', String(i === sel));
        li.append(Object.assign(document.createElement('span'), { textContent: it.t }), Object.assign(document.createElement('small'), { textContent: it.k }));
        li.addEventListener('click', () => pick(i));
        li.addEventListener('pointermove', () => { if (sel !== i) { sel = i; mark(); } });
        list.appendChild(li);
      });
      input.setAttribute('aria-activedescendant', shown.length ? 'pal-' + sel : '');
    };
    const mark = () => {
      [...list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === sel)));
      input.setAttribute('aria-activedescendant', 'pal-' + sel);
      const cur = list.children[sel];
      if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
    };
    const pick = (i) => {
      const it = shown[i];
      if (!it) return;
      dlg.close();
      if (it.run) it.run(); else location.href = it.go;
    };
    const open = () => { if (dlg.open) return; input.value = ''; sel = 0; paint(); dlg.showModal(); input.focus(); };
    input.addEventListener('input', () => { sel = 0; paint(); });
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (shown.length) { sel = (sel + (ev.key === 'ArrowDown' ? 1 : shown.length - 1)) % shown.length; mark(); }
      } else if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); pick(sel); }
    });
    dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); });
    opener.hidden = false;
    opener.addEventListener('click', open);
    document.addEventListener('keydown', (ev) => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); dlg.open ? dlg.close() : open(); }
    });
  }
})();
