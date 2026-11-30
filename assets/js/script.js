(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('js');

  /* ---------- Header: scroll state, mobile menu, services sub-menu ---------- */
  var header = d.getElementById('header'), menuBtn = d.getElementById('menuBtn'), nav = d.getElementById('nav');
  nav.querySelectorAll(':scope > ul > li').forEach(function (li, i) { li.style.setProperty('--i', i); });
  function closeMenu() {
    nav.classList.remove('open'); header.classList.remove('menu-open');
    menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.setAttribute('aria-label', 'Open menu');
    d.body.style.overflow = '';
  }
  menuBtn.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    header.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open); menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    d.body.style.overflow = open ? 'hidden' : '';
  });
  d.querySelectorAll('.sub-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      var open = b.parentElement.classList.toggle('open'); b.setAttribute('aria-expanded', open);
    });
  });
  d.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    closeMenu(); d.querySelectorAll('.has-sub.open').forEach(function (li) { li.classList.remove('open'); });
  });
  d.addEventListener('click', function (e) {
    if (!e.target.closest('.has-sub')) d.querySelectorAll('.has-sub.open').forEach(function (li) { li.classList.remove('open'); });
  });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(); });
  window.addEventListener('resize', function () { if (window.innerWidth > 1100) closeMenu(); });

  var syms = d.querySelectorAll('.sym-bg'), ticking = false;
  function onScroll() {
    var y = window.scrollY;
    header.classList.toggle('scrolled', y > 24);
    if (!reduce && y < 2400) syms.forEach(function (s) { s.style.setProperty('--rot', (y * 0.03) + 'deg'); });
    ticking = false;
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---------- Word-by-word mask reveal: split headings into masked words ---------- */
  function splitNode(node, counter) {
    Array.prototype.slice.call(node.childNodes).forEach(function (ch) {
      if (ch.nodeType === 3) {
        var frag = d.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach(function (tok) {
          if (!tok) return;
          if (/^\s+$/.test(tok)) { frag.appendChild(d.createTextNode(' ')); return; }
          var w = d.createElement('span'), inner = d.createElement('span');
          w.className = 'w'; inner.textContent = tok; inner.style.setProperty('--w', counter.n++);
          w.appendChild(inner); frag.appendChild(w);
        });
        node.replaceChild(frag, ch);
      } else if (ch.nodeType === 1 && ch.tagName !== 'BR') { splitNode(ch, counter); }
    });
  }
  d.querySelectorAll('[data-split]').forEach(function (el) {
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    splitNode(el, { n: 0 });
    el.querySelectorAll('.w').forEach(function (w) { w.setAttribute('aria-hidden', 'true'); });
    if (el.dataset.delay) el.style.setProperty('--d', el.dataset.delay + 'ms');
    el.classList.add('sp');
  });
  d.querySelectorAll('[data-stagger]').forEach(function (el) {
    Array.prototype.forEach.call(el.children, function (c, i) { c.style.setProperty('--i', i); });
  });

  /* ---------- Scroll-triggered reveals + counters ---------- */
  function count(el) {
    var end = +el.dataset.count, suf = el.dataset.suffix || '', t0 = null, dur = 1600;
    if (reduce) { el.textContent = end + suf; return; }
    function step(t) {
      if (!t0) t0 = t;
      var p = Math.min((t - t0) / dur, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4))) + suf;
      if (p < 1) requestAnimationFrame(step);
    }
    el.textContent = '0' + suf; requestAnimationFrame(step);
  }
  var targets = d.querySelectorAll('[data-reveal],[data-stagger],[data-split],[data-mask],[data-line],.eyebrow,.steps');
  function reveal(el) {
    el.classList.add('in');
    el.querySelectorAll('[data-count]').forEach(count);
  }
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { reveal(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    targets.forEach(function (el) { io.observe(el); });
  } else {
    targets.forEach(reveal);
  }

  /* ---------- Contact form: validation + Google Sheet (Google Apps Script) ---------- */
  d.querySelectorAll('#contactForm').forEach(function (f) {
    var msg = f.querySelector('.form-msg'), btn = f.querySelector('.submit');
    var hideTimer;
    function show(text, ok) {
      clearTimeout(hideTimer);
      msg.textContent = text; msg.hidden = false; msg.style.color = ok ? '' : '#d33';
      if (ok) hideTimer = setTimeout(function () { msg.hidden = true; msg.textContent = ''; }, 20000);   // success message disappears after 20 seconds
    }

    var rules = {
      name: function (v) {
        if (!v) return 'Please enter your name.';
        if (v.length < 2) return 'Name must be at least 2 characters.';
        if (!/^[\p{L}][\p{L} .'\-]*$/u.test(v)) return 'Name can contain only letters, spaces, . \' and -';
        return '';
      },
      email: function (v) {
        if (!v) return 'Please enter your email address.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Please enter a valid email, e.g. name@example.com';
        return '';
      },
      mobile: function (v) {
        if (!v) return 'Please enter your mobile number.';
        var n = v.replace(/[\s\-()]/g, '');
        if (!/^(\+91|91|0)?[6-9]\d{9}$/.test(n)) return 'Enter a valid 10-digit Indian mobile number (starting with 6-9).';
        return '';
      },
      comment: function (v) { return v.length > 500 ? 'Comment can be at most 500 characters.' : ''; }
    };
    function field(name) { return f.elements[name]; }
    function check(name) {
      var el = field(name), err = el.parentElement.querySelector('.err'), m = rules[name](el.value.trim());
      err.textContent = m;
      el.classList.toggle('invalid', !!m);
      el.classList.toggle('valid', !m && el.value.trim() !== '');
      el.setAttribute('aria-invalid', m ? 'true' : 'false');
      return !m;
    }
    Object.keys(rules).forEach(function (n) {
      var el = field(n);
      el.addEventListener('blur', function () { check(n); });
      el.addEventListener('input', function () { if (el.classList.contains('invalid')) check(n); });
    });

    f.addEventListener('submit', function (e) {
      e.preventDefault();
      clearTimeout(hideTimer); msg.hidden = true;
      var firstBad = null;
      Object.keys(rules).forEach(function (n) { if (!check(n) && !firstBad) firstBad = field(n); });
      if (firstBad) { firstBad.focus(); return; }

      var url = (f.dataset.sheetUrl || '').trim();
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[^\/]+\/exec/.test(url)) {
        show('Form is not connected yet. Add the Google Apps Script Web app URL (ending with /exec) in contact-us.html.', false); return;
      }
      var mob = field('mobile').value.replace(/[\s\-()]/g, '').replace(/^(\+91|91|0)/, '');
      var body = new URLSearchParams();
      body.append('name', field('name').value.trim());
      body.append('email', field('email').value.trim());
      body.append('mobile', '+91 ' + mob.slice(0, 5) + ' ' + mob.slice(5));
      body.append('comment', field('comment').value.trim());
      body.append('bot_trap', field('bot_trap').value);

      btn.disabled = true; var label = btn.textContent; btn.textContent = 'Sending...';
      fetch(url, { method: 'POST', body: body, redirect: 'follow' })
        .then(function (r) { return r.text(); })
        .then(function (txt) {
          var res; try { res = JSON.parse(txt); } catch (x) { res = null; }
          if (res && res.ok && res.saved) {
            console.log('Saved in Google Sheet:', res.saved || res);
            show(f.dataset.msg || 'Thank you! We will get back to you soon.', true);
            f.reset();
            f.querySelectorAll('.valid,.invalid').forEach(function (el) { el.classList.remove('valid', 'invalid'); });
          } else {
            console.error('Sheet response:', txt.slice(0, 400));
            show(res && res.ok ? 'Old Apps Script version is still deployed. Paste the latest code and deploy a New version.' : (res && res.error ? 'Could not save: ' + res.error : 'Could not save your message. The Apps Script is not deployed correctly (see browser console).'), false);
          }
        })
        .catch(function (err) {
          console.error('Sheet request failed:', err);
          show('Could not reach the sheet. Check the Web app URL and that access is set to "Anyone".', false);
        })
        .then(function () { btn.disabled = false; btn.textContent = label; });
    });
  });

  /* ---------- Footer year ---------- */
  var y = d.getElementById('year'); if (y) y.textContent = new Date().getFullYear();
})();
