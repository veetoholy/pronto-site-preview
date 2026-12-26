(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Keep Tab inside an open dialog, so keyboard users don't land on the page behind it
  const trapTab = (box, isOpen) => document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !isOpen()) return;
    const stops = [...box.querySelectorAll('a[href], button, input, summary')].filter((el) => el.offsetParent && getComputedStyle(el).visibility !== 'hidden');
    if (!stops.length) return;
    const first = stops[0], last = stops[stops.length - 1], at = document.activeElement;
    if (e.shiftKey && (at === first || at === box || !box.contains(at))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (at === last || !box.contains(at))) { e.preventDefault(); first.focus(); }
  });

  // "Plan a Trip": contact options panel
  const cta = document.querySelector('[data-contact]');
  const pop = document.getElementById('contact-panel');
  if (cta && pop) {
    const cScrim = document.createElement('div');
    cScrim.className = 'contact-scrim'; cScrim.setAttribute('aria-hidden', 'true');
    document.body.append(cScrim);
    pop.hidden = false; pop.tabIndex = -1; pop.setAttribute('aria-hidden', 'true'); pop.inert = true;
    const place = () => {
      if (window.innerWidth <= 640) { pop.style.top = ''; pop.style.right = ''; return; }
      const r = cta.getBoundingClientRect();
      pop.style.top = Math.round(r.bottom + 10) + 'px';
      pop.style.right = Math.max(16, Math.round(window.innerWidth - r.right)) + 'px';
    };
    const setC = (open) => {
      if (open) { if (window.__closeMenu) window.__closeMenu(); place(); }
      cta.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('contact-open', open);
      pop.classList.toggle('open', open);
      pop.setAttribute('aria-hidden', String(!open)); pop.inert = !open;
      if (open) setTimeout(() => pop.focus({ preventScroll: true }), 60);
      else cta.focus({ preventScroll: true });
    };
    trapTab(pop, () => pop.classList.contains('open'));
    cta.addEventListener('click', (e) => { e.preventDefault(); setC(!pop.classList.contains('open')); });
    cScrim.addEventListener('click', () => setC(false));
    pop.querySelector('.cp-close').addEventListener('click', () => setC(false));
    pop.addEventListener('click', (e) => { if (e.target.closest('.cp-item')) setTimeout(() => setC(false), 150); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pop.classList.contains('open')) setC(false); });
    window.addEventListener('resize', () => { if (pop.classList.contains('open')) place(); });
    // swipe down to close the bottom sheet on phones
    let y0 = null;
    pop.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
    pop.addEventListener('touchend', (e) => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 60) setC(false); y0 = null; }, { passive: true });
  }

  // Full-screen menu
  const menuBtn = document.querySelector('.menu-btn');
  const menu = document.getElementById('site-menu');
  if (menuBtn && menu) {
    const closeBtn = menu.querySelector('.menu-close');
    const scrim = document.createElement('div');
    scrim.className = 'menu-scrim'; scrim.setAttribute('aria-hidden', 'true');
    document.body.append(scrim);
    menu.hidden = false; menu.setAttribute('aria-hidden', 'true'); menu.inert = true;
    const setOpen = (open) => {
      menuBtn.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('menu-open', open);
      menu.classList.toggle('open', open);
      menu.setAttribute('aria-hidden', String(!open)); menu.inert = !open;
      if (open) { menu.scrollTop = 0; setTimeout(() => closeBtn.focus({ preventScroll: true }), 60); } else menuBtn.focus({ preventScroll: true });
    };
    trapTab(menu, () => menu.classList.contains('open'));
    window.__closeMenu = () => { if (menu.classList.contains('open')) setOpen(false); };
    scrim.addEventListener('click', () => setOpen(false));
    menuBtn.addEventListener('click', () => setOpen(true));
    closeBtn.addEventListener('click', () => setOpen(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('open')) setOpen(false); });
    menu.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && a.getAttribute('href').includes('#') && !a.hasAttribute('data-logo')) setOpen(false); });
    const acc = menu.querySelector('.menu-acc');
    const sub = document.getElementById('menu-dests');
    acc.addEventListener('click', () => { const o = acc.getAttribute('aria-expanded') !== 'true'; acc.setAttribute('aria-expanded', String(o)); sub.classList.toggle('open', o); });
    // live search over tour names and regions
    const q = menu.querySelector('#menu-q');
    const results = menu.querySelector('.menu-results');
    const empty = menu.querySelector('.menu-empty');
    const nav = menu.querySelector('.menu-nav');
    const items = [...results.querySelectorAll('li')];
    q.addEventListener('input', () => {
      const v = q.value.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      if (!v.length) { results.hidden = true; empty.hidden = true; nav.hidden = false; return; }
      let n = 0;
      items.forEach((li) => { const words = li.firstElementChild.dataset.q.split(' '); const m = v.every((x) => words.some((w) => w.startsWith(x))); li.hidden = !m; if (m) n++; });
      results.hidden = n === 0; empty.hidden = n !== 0; nav.hidden = true;
    });
  }

  // Footer: sections open on desktop, accordions on phones
  const accs = [...document.querySelectorAll('.foot-acc details')];
  const mq = window.matchMedia('(min-width: 901px)');
  const syncAcc = () => accs.forEach((d) => { d.open = mq.matches; });
  syncAcc(); mq.addEventListener('change', syncAcc);

  // Hero videos: muted background loop.
  // Phones get a lighter 360p file, loading starts as soon as the page is parsed (not after every image),
  // the video never takes touches (the page always scrolls), and it pauses while off screen.
  const videos = [...document.querySelectorAll('[data-hero-video]')];
  if (videos.length) {
    const wide = () => window.matchMedia('(min-width: 901px)').matches;
    const conn = navigator.connection || {};
    const lite = conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
    const active = () => videos.filter((v) => v.src);
    const kick = (v) => {
      if (reduce.matches || v._off || document.visibilityState !== 'visible') return;
      v.muted = true; const pr = v.play(); if (pr) pr.catch(() => {});
    };
    const start = () => {
      if (reduce.matches || lite) return;   // poster only on Data Saver / 2G / reduced motion
      videos.forEach((v) => {
        const src = (!wide() && v.dataset.srcMobile) || v.dataset.src;
        if (!src || v.src || (v.hasAttribute('data-bg') && !wide())) return;
        v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
        v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
        v.disablePictureInPicture = true; v.disableRemotePlayback = true;
        v.preload = 'auto';
        v.src = src;
        const fig = v.closest('figure') || v.parentElement;
        if (fig && v.poster) fig.style.setProperty('--poster', `url("${v.poster}")`);
        v.addEventListener('playing', () => fig && fig.classList.remove('video-blocked'));
        v.addEventListener('pause', () => setTimeout(() => { if (v.paused) kick(v); }, 600));
        v.addEventListener('canplay', () => kick(v), { once: true });
        // If the phone refuses to play (Low Power Mode, in-app browsers), show the poster with a slow drift
        setTimeout(() => { if (v.paused && fig) fig.classList.add('video-blocked'); }, 4000);
        kick(v);
      });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
    document.addEventListener('visibilitychange', () => active().forEach(kick));
    window.addEventListener('pageshow', () => active().forEach(kick));
    // Low Power Mode blocks autoplay until the first tap
    ['touchend', 'pointerup'].forEach((ev) => window.addEventListener(ev, () => active().forEach((v) => v.paused && kick(v)), { passive: true, once: true }));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => es.forEach((en) => {
        const v = en.target; v._off = !en.isIntersecting;
        if (!v.src) return;
        if (v._off) v.pause(); else kick(v);
      }));
      videos.forEach((v) => io.observe(v));
    }
    reduce.addEventListener('change', () => videos.forEach((v) => (reduce.matches ? v.pause() : kick(v))));
    const bg = videos.find((v) => v.hasAttribute('data-bg'));
    const fg = videos.find((v) => !v.hasAttribute('data-bg'));
    if (bg && fg) fg.addEventListener('timeupdate', () => {
      if (bg.src && bg.readyState > 1 && Math.abs(bg.currentTime - fg.currentTime) > 0.25) bg.currentTime = fg.currentTime;
    });
  }

  // Section entrances: heading, text, then pictures
  const targets = document.querySelectorAll('.section-head > *, .dest-tile, .tour-card, .services li, .stats > div, .licence, .contact-card, .guests figure, .intro-grid > *, .program li, .guest-grid figure');
  if ('IntersectionObserver' in window && !reduce.matches) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    const below = [...targets].filter((el) => el.getBoundingClientRect().top > innerHeight * .92); // what is already on screen shows at once
    below.forEach((el) => {
      const i = [...el.parentElement.children].indexOf(el);
      el.style.setProperty('--d', `${Math.min(i, 5) * 80}ms`);
      el.classList.add('reveal');
      io.observe(el);
    });
  }

  // Programme: open or close every day at once
  document.querySelectorAll('.days-all').forEach((b) => {
    const days = [...b.parentElement.querySelectorAll('details.day')];
    if (days.length < 2) return;
    b.hidden = false;
    const sync = () => { const all = days.every((d) => d.open); b.textContent = all ? 'Close all days' : 'Open all days'; b.setAttribute('aria-expanded', String(all)); };
    b.addEventListener('click', () => { const open = !days.every((d) => d.open); days.forEach((d) => { d.open = open; }); sync(); });
    days.forEach((d) => d.addEventListener('toggle', sync));
    sync();
  });
  // Printed programmes show every day
  window.addEventListener('beforeprint', () => document.querySelectorAll('details.day').forEach((d) => { d.open = true; }));

  // Later slides of a gallery load once the gallery is on screen, so phones don't download every photo up front
  const wake = (g) => g.querySelectorAll('img[data-src]').forEach((img) => {
    if (img.dataset.srcset) img.srcset = img.dataset.srcset;
    img.src = img.dataset.src; img.removeAttribute('data-src'); img.removeAttribute('data-srcset');
  });
  const galleries = document.querySelectorAll('.gallery');
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { wake(en.target); seen.unobserve(en.target); } }), { threshold: .25 });
    galleries.forEach((g) => { seen.observe(g); g.addEventListener('focusin', () => wake(g), { once: true }); });
  } else galleries.forEach(wake);

  // Tour card galleries
  document.querySelectorAll('.gallery').forEach((g) => {
    const track = g.querySelector('.gallery-track');
    const count = g.querySelector('.gallery-count');
    const nav = g.querySelector('.gallery-nav');
    // Counted from the width: a pair of vertical photos is one slide on computers and two on phones
    let total = 1;
    const measure = () => { total = Math.max(1, Math.round(track.scrollWidth / track.clientWidth)); if (nav) nav.hidden = total < 2; };
    measure(); window.addEventListener('resize', measure);
    const index = () => Math.round(track.scrollLeft / track.clientWidth);
    const update = () => { if (count) count.textContent = `${index() + 1} / ${total}`; };
    g.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => {
      const next = (index() + Number(b.dataset.dir) + total) % total;
      track.scrollTo({ left: next * track.clientWidth, behavior: reduce.matches ? 'auto' : 'smooth' });
    }));
    let t; track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(update, 60); }, { passive: true });
  });

  // Filters on the All tours page, state kept in ?region=
  const chips = [...document.querySelectorAll('.chip[data-filter]')];
  if (chips.length) {
    const cards = [...document.querySelectorAll('.tour-card[data-dest]')];
    const status = document.getElementById('filter-status');
    const apply = (value, push) => {
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.filter === value)));
      let shown = 0;
      cards.forEach((card) => {
        const match = value === 'all' || card.dataset.dest.split(' ').includes(value);
        card.hidden = !match; if (match) shown++;
      });
      if (status) status.textContent = `${shown} ${shown === 1 ? 'tour' : 'tours'} shown`;
      if (push) {
        const url = new URL(location.href);
        if (value === 'all') url.searchParams.delete('region'); else url.searchParams.set('region', value);
        history.replaceState(null, '', url);
      }
    };
    chips.forEach((c) => c.addEventListener('click', () => apply(c.dataset.filter, true)));
    const initial = new URLSearchParams(location.search).get('region');
    apply(chips.some((c) => c.dataset.filter === initial) ? initial : 'all', false);
  }
  // Pictures fade in once loaded
  document.querySelectorAll('main img, .ridge img').forEach((img) => {
    img.classList.add('fade');
    const done = () => img.classList.add('loaded');
    if (img.complete && img.naturalWidth) done(); else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); }
  });

  // Logo: always glide to the very top of the page; from other pages go home
  document.querySelectorAll('[data-logo]').forEach((logo) => logo.addEventListener('click', (e) => {
    const target = new URL(logo.href, location.href);
    const here = target.pathname.replace(/index\.html$/, '') === location.pathname.replace(/index\.html$/, '');
    logo.classList.remove('pop'); void logo.offsetWidth; logo.classList.add('pop');
    if (!here) return;
    e.preventDefault();
    if (window.__closeMenu) window.__closeMenu();
    history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
  }));

  // Smooth open and close for <details>: programme days, footer sections, phone list
  document.querySelectorAll('details.day, .foot-acc details, details.menu-phone').forEach((d) => {
    const summary = d.querySelector('summary');
    let anim = null;
    summary.addEventListener('click', (e) => {
      if (reduce.matches || getComputedStyle(summary).pointerEvents === 'none') return;
      e.preventDefault();
      if (anim) anim.cancel();
      const start = d.offsetHeight;
      const opening = !d.open;
      if (opening) d.open = true;
      const end = opening ? d.offsetHeight : summary.offsetHeight + (d.offsetHeight - d.clientHeight);
      anim = d.animate({ height: [`${start}px`, `${end}px`] }, { duration: opening ? 420 : 320, easing: 'cubic-bezier(.22, 1, .36, 1)' });
      anim.onfinish = () => { anim = null; if (!opening) d.open = false; };
      anim.oncancel = () => { anim = null; };
    });
  });

  // Page change: soft fade-out where the browser has no cross-page transitions
  if (document.documentElement.classList.contains('no-vt') && !reduce.matches) {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.hash) || /^(mailto|tel):/.test(a.href)) return;
      e.preventDefault();
      document.body.classList.add('leaving');
      setTimeout(() => { location.href = url.href; }, 200);
    });
    window.addEventListener('pageshow', (e) => { if (e.persisted) document.body.classList.remove('leaving'); });
  }
})();

// Book this tour: hide the phone bar while the booking block is on screen
(() => {
  const bar = document.querySelector('[data-mobile-book]');
  const book = document.getElementById('book');
  if (!bar || !book || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([en]) => bar.classList.toggle('is-hidden', en.isIntersecting), { rootMargin: '0px 0px -10% 0px' }).observe(book);
})();
// If the booking block is already on screen (sticky on desktop), highlight it instead of jumping
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('a[href="#book"]');
  const book = document.getElementById('book');
  if (!a || !book) return;
  const r = book.getBoundingClientRect();
  if (r.top >= 0 && r.bottom <= window.innerHeight) {
    ev.preventDefault();
    book.classList.remove('is-flash'); void book.offsetWidth; book.classList.add('is-flash');
    book.querySelector('a.btn')?.focus({ preventScroll: true });
  }
});
