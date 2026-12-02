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

  /* ---------- Homepage slideshow ---------- */
  var photos = d.getElementById('hero-photos');
  if (photos) {
    var hero = photos.parentElement;
    var slides = Array.from(photos.querySelectorAll('img'));
    var copy = d.getElementById('hero-copy');
    var titles = copy.querySelector('h1').children;
    var descriptions = copy.querySelector('.sub-p').children;
    var controls = hero.querySelector('.hero-photo-controls');
    var dots = Array.from(controls.querySelectorAll('.hero-photo-dot'));
    var play = controls.querySelector('.hero-photo-play');
    var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var paused = motion.matches, currentSlide = 0, slideTimer, slideRequest = 0;

    function loadPhoto(slide) {
      if (slide.dataset.src) {
        slide.fetchPriority = 'low';
        slide.src = slide.dataset.src;
        delete slide.dataset.src;
      }
    }
    function scheduleSlide() {
      clearTimeout(slideTimer);
      if (!paused && !d.hidden) {
        slideTimer = setTimeout(function () {
          showSlide((currentSlide + 1) % slides.length);
        }, 7000);
      }
    }
    function setSlideActive(index, active) {
      slides[index].classList.toggle('is-active', active);
      titles[index].setAttribute('aria-hidden', !active);
      descriptions[index].setAttribute('aria-hidden', !active);
      dots[index].setAttribute('aria-pressed', active);
    }
    async function showSlide(index) {
      var request = ++slideRequest;
      var slide = slides[index];
      loadPhoto(slide);
      try {
        await slide.decode();
      } catch (err) {
        if (request === slideRequest) scheduleSlide();
        return;
      }
      if (request !== slideRequest) return;
      if (index !== currentSlide) {
        setSlideActive(currentSlide, false);
        setSlideActive(index, true);
        currentSlide = index;
      }
      scheduleSlide();
    }
    function setPaused(value) {
      paused = value;
      play.classList.toggle('is-paused', paused);
      play.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
      scheduleSlide();
    }
    dots.forEach(function (dot, index) {
      dot.addEventListener('click', function () {
        setPaused(true);
        showSlide(index);
      });
    });
    play.addEventListener('click', function () {
      ++slideRequest;
      setPaused(!paused);
    });
    hero.addEventListener('focusin', function (event) {
      if (!hero.contains(event.relatedTarget) && event.target.matches(':focus-visible')) {
        ++slideRequest;
        setPaused(true);
      }
    });
    motion.addEventListener('change', function () {
      if (motion.matches) {
        ++slideRequest;
        setPaused(true);
      }
    });
    d.addEventListener('visibilitychange', scheduleSlide);
    function loadOtherPhotos() { slides.slice(1).forEach(loadPhoto); }
    if (slides[0].complete) loadOtherPhotos();
    else {
      slides[0].addEventListener('load', loadOtherPhotos, { once: true });
      slides[0].addEventListener('error', loadOtherPhotos, { once: true });
    }
    controls.hidden = false;
    setPaused(paused);
  }

  /* ---------- In-place navigation within Services ---------- */
  var serviceMain = d.querySelector('main[data-services]');
  if (serviceMain && /^https?:$/.test(window.location.protocol)) {
    var serviceViews = new Map();
    var serviceLinks = Array.from(nav.querySelectorAll('.sub a'));
    var servicePages = new Map(serviceLinks.map(function (link) {
      return [link.pathname, link.href];
    }));
    var pageDescription = d.querySelector('meta[name="description"]');
    var activeService = window.location.pathname, serviceRequest = 0;
    serviceViews.set(activeService, Promise.resolve({
      main: serviceMain.cloneNode(true), title: d.title, description: pageDescription.content
    }));

    function loadService(path) {
      if (!serviceViews.has(path)) {
        var pending = fetch(servicePages.get(path))
          .then(function (response) {
            if (!response.ok) throw new Error('Service page request failed');
            return response.text();
          })
          .then(function (html) {
            var page = new DOMParser().parseFromString(html, 'text/html');
            var main = page.querySelector('main[data-services]');
            if (!main) throw new Error('Service content is missing');
            return { main: main, title: page.title, description: page.querySelector('meta[name="description"]').content };
          })
          .catch(function (err) {
            serviceViews.delete(path);
            throw err;
          });
        serviceViews.set(path, pending);
      }
      return serviceViews.get(path);
    }

    async function switchService(url, fromHistory) {
      var request = ++serviceRequest;
      if (url.pathname === activeService) {
        serviceMain.removeAttribute('aria-busy');
        return;
      }
      serviceMain.setAttribute('aria-busy', 'true');
      try {
        var view = await loadService(url.pathname);
        if (request !== serviceRequest) return;
        var content = view.main.cloneNode(true);
        var effects = ['data-reveal', 'data-stagger', 'data-mask', 'data-line'];
        content.querySelectorAll(effects.map(function (attr) { return '[' + attr + ']'; }).join(',')).forEach(function (el) {
          effects.forEach(function (attr) { el.removeAttribute(attr); });
          el.classList.add('in');
        });
        if (!fromHistory) window.history.pushState(null, '', url.href);
        serviceMain.replaceChildren.apply(serviceMain, Array.from(content.childNodes));
        activeService = url.pathname;
        serviceLinks.forEach(function (link) {
          if (link.pathname === activeService) link.setAttribute('aria-current', 'page');
          else link.removeAttribute('aria-current');
        });
        d.title = view.title;
        pageDescription.content = view.description;
        syms = d.querySelectorAll('.sym-bg');
        if (!fromHistory) {
          window.scrollTo({ top: 0, behavior: 'instant' });
          var heading = serviceMain.querySelector('h1');
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
        onScroll();
      } catch (err) {
        if (request === serviceRequest) window.location.assign(url.href);
      } finally {
        if (request === serviceRequest) serviceMain.removeAttribute('aria-busy');
      }
    }

    d.addEventListener('click', function (event) {
      var link = event.target.closest('a[href]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey ||
          event.ctrlKey || event.shiftKey || event.altKey || link.hasAttribute('download') ||
          (link.target && link.target !== '_self') || link.origin !== window.location.origin ||
          link.hash || link.search || !servicePages.has(link.pathname)) return;
      event.preventDefault();
      switchService(new URL(link.href), false);
    });
    window.addEventListener('popstate', function () {
      if (servicePages.has(window.location.pathname)) switchService(new URL(window.location.href), true);
    });
    function preloadServices() {
      servicePages.forEach(function (href, path) { loadService(path).catch(function () {}); });
    }
    if ('requestIdleCallback' in window) window.requestIdleCallback(preloadServices, { timeout: 1200 });
    else setTimeout(preloadServices, 200);
  }

  /* ---------- Scroll-triggered reveals ---------- */
  d.querySelectorAll('[data-stagger]').forEach(function (el) {
    Array.prototype.forEach.call(el.children, function (c, i) { c.style.setProperty('--i', i); });
  });
  var targets = d.querySelectorAll('[data-reveal],[data-stagger],[data-mask],[data-line],.eyebrow,.steps');
  function reveal(el) {
    el.classList.add('in');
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
