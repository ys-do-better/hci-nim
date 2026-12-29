(function () {
  'use strict';

  var D = window.SITE_DATA;
  if (!D) return;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function articleById(id) {
    for (var i = 0; i < D.articles.length; i++) if (D.articles[i].id === id) return D.articles[i];
    return null;
  }
  function articleUrl(id) {
    var a = articleById(id);
    return a ? a.url : '#archive';
  }
  function themeLabel(id) {
    for (var i = 0; i < D.workThemes.length; i++) if (D.workThemes[i].id === id) return D.workThemes[i].label;
    return id;
  }

  const icon = name => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
  const header = $('#siteHeader'), nav = $('#primaryNav'), toggle = $('#navToggle');
  const toTop = $('#toTop'), progress = $('#scrollProgress');
  const smallNav = matchMedia('(max-width: 1060px)');
  const search = $('#siteSearch');
  function setNav(open) {
    header.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
    if (open) $('a', nav).focus({preventScroll:true});
  }
  toggle.onclick = () => setNav(!header.classList.contains('nav-open'));
  smallNav.addEventListener('change', () => setNav(false));
  document.addEventListener('click', e => {
    if (!toggle.contains(e.target)) setNav(false);
    if (e.target.closest('.nav a')) {
      nav.classList.add('dismissed');
    }
  });
  nav.addEventListener('pointerleave', () => nav.classList.remove('dismissed'));
  nav.addEventListener('focusin', () => nav.classList.remove('dismissed'));
  header.addEventListener('focusout', e => {
    if (e.relatedTarget && !header.contains(e.relatedTarget)) setNav(false);
  });
  const links = $$('[data-spy]', nav);
  const mainSections = $$('main > section[id]');
  let frame = 0, lastSection;
  function onScroll() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const y = window.scrollY;
      const full = document.documentElement.scrollHeight - innerHeight;
      header.classList.toggle('scrolled', y > 8);
      progress.style.transform = 'scaleX(' + (full ? Math.min(1,y / full) : 0) + ')';
      toTop.classList.toggle('show', y > innerHeight * .8);
      let active = 'top';
      mainSections.forEach(el => {
        if (el.getBoundingClientRect().top <= Math.max(104, innerHeight * .23)) active = el.id;
      });
      if (active === 'news') active = 'top';
      if (active === lastSection) return;
      lastSection = active;
      links.forEach(a => {
        const current = a.dataset.spy === active || (active === 'archive' && a.dataset.spy === 'about');
        a.classList.toggle('active', current);
        if (a.dataset.spy === active) a.setAttribute('aria-current','location');
        else a.removeAttribute('aria-current');
      });
    });
  }
  window.addEventListener('scroll', onScroll, {passive:true});
  window.addEventListener('resize', onScroll);
  toTop.onclick = () => { location.hash = 'top'; $('#top').focus({preventScroll:true}); $('#top').scrollIntoView(); };

  function enableSwipe(el, move) {
    let start;
    el.addEventListener('touchstart', e => {start = e.touches.length === 1 ? e.touches[0] : null;}, {passive:true});
    el.addEventListener('touchend', e => {
      if (!start) return;
      const end = e.changedTouches[0], dx = end.clientX - start.clientX;
      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(end.clientY - start.clientY) * 1.5) move(dx < 0 ? 1 : -1);
      start = null;
    }, {passive:true});
  }
  function initHero() {
    const root = $('#top'), stage = $('.scenes', root), slides = $$('.scene', stage);
    const play = $('#playToggle'), pages = $('.pages', root);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const duration = 9000;
    let index = 0, paused = motion.matches, visible = false, overLink = false;
    let clock, zoom;
    const dots = slides.map((slide, i) => {
      const button = document.createElement('button');
      button.setAttribute('aria-label', '第 ' + (i + 1) + ' 张，' + $('.hero-title', slide).textContent);
      button.setAttribute('aria-pressed', String(i === 0));
      button.innerHTML = '<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16" opacity=".55"/><circle cx="18" cy="18" r="16" pathLength="100" stroke-dasharray="100"/></svg>';
      button.onclick = () => show(i);
      pages.appendChild(button);
      return button;
    });

    // The progress ring is the playback clock, including when a slide is paused.
    function sync() {
      const running = !paused && !overLink && visible && !document.hidden && !document.body.classList.contains('locked') && !header.classList.contains('nav-open');
      play.classList.toggle('paused', paused);
      play.setAttribute('aria-label', paused ? '播放轮播' : '暂停轮播');
      stage.setAttribute('aria-live', paused ? 'polite' : 'off');
      if (running) clock.play(); else clock.pause();
      if (zoom) {
        if (running) zoom.play(); else zoom.pause();
      }
    }
    function start() {
      const meter = $('circle:last-child', dots[index]);
      clock = meter.animate([{strokeDashoffset:'100'}, {strokeDashoffset:'0'}], {duration, fill:'both'});
      clock.onfinish = () => show(index + 1);
      if (!motion.matches) {
        zoom = $('img', slides[index]).animate([{transform:'scale(1)'}, {transform:'scale(1.055)'}], {duration, fill:'both'});
      }
      sync();
    }
    function show(n) {
      const next = (n + slides.length) % slides.length;
      if (next === index) return;
      const old = slides[index], active = slides[next];
      const hadFocus = old.contains(document.activeElement);
      clock.onfinish = null;
      clock.cancel();
      if (zoom) {
        zoom.pause();
        // Keep the outgoing image still until the new one fully covers it.
        $('img', old).style.transform = getComputedStyle($('img', old)).transform;
        zoom.cancel();
        zoom = null;
      }
      slides.forEach((slide, i) => {
        slide.classList.toggle('leaving', i === index);
        slide.classList.toggle('current', i === next);
        slide.classList.toggle('switching', i === next);
        slide.inert = i !== next;
        slide.setAttribute('aria-hidden', String(i !== next));
        dots[i].setAttribute('aria-pressed', String(i === next));
      });
      index = next;
      $('img', active).style.transform = '';
      start();
      if (hadFocus) $('a', active).focus({preventScroll:true});
    }
    $('.scene-prev',root).onclick = () => show(index-1);
    $('.scene-next',root).onclick = () => show(index+1);
    play.onclick = () => { paused = !paused; sync(); };
    root.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        paused = true;
        show(index + (e.key === 'ArrowRight' ? 1 : -1));
      }
    });
    root.addEventListener('focusin', e => {
      if (e.target !== root && e.target !== play && e.target.matches(':focus-visible')) { paused = true; sync(); }
    });
    $$('.hero-actions a', root).forEach(link => {
      link.addEventListener('pointerenter', e => {
        if (e.pointerType === 'mouse') { overLink = true; sync(); }
      });
      link.addEventListener('pointerleave', () => {
        if (overLink) { overLink = false; sync(); }
      });
    });
    enableSwipe(root, d => show(index+d));
    motion.addEventListener('change', () => {
      if (motion.matches) {
        paused = true;
        if (zoom) zoom.cancel();
        zoom = null;
        sync();
      }
    });
    document.addEventListener('visibilitychange', sync);
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {attributeFilter:['class']});
    observer.observe(header, {attributeFilter:['class']});
    new IntersectionObserver(entries => {
      visible = entries[0].intersectionRatio >= .2;
      sync();
    }, {threshold:.2}).observe(root);
    start();
  }

  const newsItems = D.articles.slice().sort((a,b) => b.date.localeCompare(a.date));
  function renderNews() {
    const categories = [
      ['综合动态', null, 'a18','hero-group', '课题组师生参加 2026 年中国情报学年会'],
      ['学术交流', ['conf','paper'], 'a17','conf-2026-health-1','课题组参加 2026 年健康信息学年会'],
      ['课程与作品', ['course','viz'], 'a7','course-debate', '人智交互与用户体验课上的辩论'],
      ['实验室开放', ['lab'], 'a20','visit-2026-new-4','2026 级本科新生走进人机交互实验室']
    ];
    const tabs = $('#newsTabs');
    tabs.innerHTML = categories.map(([label]) => '<button>'+label+'</button>').join('');
    function load(i) {
      const [,cats,art,img,title] = categories[i];
      $$('button',tabs).forEach((b,k) => b.setAttribute('aria-pressed', String(i===k)));
      $('#newsFeature').innerHTML = '<a href="'+esc(articleUrl(art))+'" target="_blank" rel="noopener"><img src="assets/img/'+img+'.webp" alt=""><span>'+title+icon('external')+'</span></a>';
      const feed = newsItems.filter(a => !cats || cats.includes(a.cat));
      const seen = new Set();
      const selection = feed.filter(a => {
        if (cats) return true;
        if (seen.has(a.cat) && a.cat==='viz') return false;
        seen.add(a.cat); return true;
      }).slice(0,4);
      $('#newsList').innerHTML = selection.map(a => {
        const projects = D.works.filter(w=>w.article===a.id).map(w=>w.shortTitle);
        const headline = projects.length ? '数据可视化优秀作品 · '+D.works.find(w=>w.article===a.id).issue+'｜'+projects.join('、')
          : a.title.replace(/^学术回顾\s*[|｜]\s*/, '').replace('南大信管人机交互课题组','课题组');
        return '<a class="news-item" href="'+esc(a.url)+'" target="_blank" rel="noopener"><time datetime="'+a.date+'"><b>'+a.date.slice(5).replace('-','.')+'</b>'+a.date.slice(0,4)+'</time><span>'+esc(headline)+'</span>'+icon('external')+'</a>';
      }).join('');
    }
    $$('button',tabs).forEach((btn,i) => btn.onclick = () => load(i));
    load(0);
  }

  function renderStats() {
    const targets = ['directions','gallery','conferences','visits','archive'];
    const labels = ['研究方向','学生作品','学术会议','实验室参访','推文档案'];
    $('#statsBar').innerHTML = D.stats.map((s,i) =>
      '<a href="#'+targets[i]+'"><b>'+s.num+'</b>'+labels[i]+'</a>').join('');
  }


  function renderAbout() {
    var pillars = $('#pillarsList');
    if (pillars) {
      pillars.innerHTML = D.pillars.map(function (p) {
        return '<details class="pillar"><summary>' + esc(p.k) + '</summary><p>' + esc(p.v) + '</p></details>';
      }).join('');
    }
    if ($('#piName')) $('#piName').textContent = D.pi.name;
    if ($('#piRole')) $('#piRole').textContent = D.pi.role + ' · ' + D.pi.dept;
    if ($('#piBio')) $('#piBio').textContent = D.pi.bio;
    if ($('#piHonors')) {
      $('#piHonors').innerHTML = D.pi.honors.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('');
    }
    if ($('#piQuote')) $('#piQuote').textContent = D.pi.quote;

    var grid = $('#directionsGrid');
    if (grid) {
      grid.innerHTML = D.directions.map(function (d, i) {
        return '<article class="direction-card">' +
          '<span class="dir-no" aria-hidden="true">' + esc(d.no) + '</span>' +
          '<div class="dir-en">' + esc(d.en) + '</div>' +
          '<h3 class="dir-title">' + esc(d.title) + '</h3>' +
          '<p class="dir-desc">' + esc(d.desc) + '</p>' +
          '<div class="dir-tags">' + d.tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' +
          '</article>';
      }).join('');
    }
  }

  /* ---------------------------------------------------------
     Render: research
     --------------------------------------------------------- */
  function renderResearch() {
    var cloud = $('#themeCloud');
    if (cloud) {
      cloud.innerHTML = D.themes.map(function (t) { return '<span class="theme-chip">' + esc(t) + '</span>'; }).join('');
    }
    var projects = $('#projectsGrid');
    if (projects) {
      projects.innerHTML = D.projects.map(function (p, i) {
        return '<article class="project-card">' +
          '<div class="proj-source">' + esc(p.source) + '</div>' +
          '<h4 class="proj-name">' + esc(p.name) + '</h4>' +
          (p.code ? '<div class="proj-code">项目编号 ' + esc(p.code) + '</div>' : '') +
          '<div class="proj-tags">' + p.tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' +
          '</article>';
      }).join('');
    }
    var paper = $('#paperCard');
    if (paper) {
      var f = D.featuredPaper;
      paper.innerHTML =
        '<div class="paper-media" data-lb data-src="' + esc(f.image) + '" data-cap="' + esc(f.journal) + '"><img src="' + esc(f.image) + '" alt="' + esc(f.journal) + ' 论文首页截图" loading="lazy"></div>' +
        '<div class="paper-body">' +
          '<div class="badge-row"><span class="badge">' + esc(f.badge) + '</span>' +
            f.metrics.map(function (m) { return '<span class="badge badge-gold">' + esc(m) + '</span>'; }).join('') + '</div>' +
          '<div class="paper-journal">' + esc(f.journal) + '</div>' +
          '<div class="paper-metrics"><span>' + esc(f.volume) + '</span><a href="https://doi.org/' + esc(f.doi) + '" target="_blank" rel="noopener">DOI ' + esc(f.doi) + ' ↗</a></div>' +
          '<h3 class="paper-title">' + esc(f.title) + '</h3>' +
          '<p class="paper-authors">' + esc(f.authors) + '</p>' +
          '<p class="paper-desc">' + esc(f.desc) + '</p>' +
          '<ul class="paper-findings">' + f.findings.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
          '<p class="paper-impact">' + esc(f.impact) + '</p>' +
        '</div>';
    }
  }

  /* ---------------------------------------------------------
     Render: outputs with filter
     --------------------------------------------------------- */
  function renderOutputs() {
    var list = $('#outputsList');
    var filter = $('#outputFilter');
    if (!list || !filter) return;
    var cats = [
      { id: 'all', label: '全部成果' },
      { id: 'journal', label: '期刊成果' },
      { id: 'ongoing', label: '在投与在研' },
      { id: 'conf', label: '会议报告与获奖' }
    ];
    var active = 'all';
    filter.innerHTML = cats.map(function (c, i) {
      return '<button type="button" class="chip' + (i === 0 ? ' active' : '') + '" data-out-cat="' + c.id + '">' + esc(c.label) + '</button>';
    }).join('');

    function paint() {
      var items = D.outputs.filter(function (o) { return active === 'all' || o.cat === active; });
      list.innerHTML = items.map(function (o) {
        return '<div class="output-item" id="output-' + D.outputs.indexOf(o) + '">' +
          '<span class="out-status status-' + esc(o.statusType) + '">' + esc(o.status) + '</span>' +
          '<div class="out-main">' +
            '<div class="out-title">' + esc(o.title) + '</div>' +
            '<div class="out-meta">' + esc(o.authors) + ' · ' + esc(o.venue) + '</div>' +
            (o.note ? '<div class="out-note">' + esc(o.note) + '</div>' : '') +
          '</div>' +
          '<span class="out-year">' + esc(o.year) + '</span>' +
        '</div>';
      }).join('');
    }
    filter.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-out-cat]');
      if (!btn) return;
      active = btn.getAttribute('data-out-cat');
      $$('.chip', filter).forEach(function (c) { c.classList.toggle('active', c === btn); c.setAttribute('aria-pressed', String(c === btn)); });
      paint();
    });
    paint();
  }

  /* ---------------------------------------------------------
     Render: conference timeline
     --------------------------------------------------------- */
  function renderConferences() {
    var wrap = $('#confTimeline');
    if (!wrap) return;
    wrap.innerHTML = D.conferences.slice().reverse().map(function (c) {
      var papers = c.papers.map(function (p) {
        return '<div class="tl-paper">' +
          '<div class="tp-head"><span class="tp-presenter">' + esc(p.presenter) + '</span><span class="tp-title">' + esc(p.title) + '</span></div>' +
          (p.note ? '<div class="tp-note">' + esc(p.note) + '</div>' : '') +
          (p.desc ? '<p class="tp-desc">' + esc(p.desc) + '</p>' : '') +
          '</div>';
      }).join('');
      var awards = c.awards.length
        ? '<div class="tl-awards">' + c.awards.map(function (a) { return '<span>获奖 · ' + esc(a) + '</span>'; }).join('') + '</div>'
        : '';
      var gallery = c.images.length
        ? '<div class="tl-gallery" data-lb-group>' + c.images.map(function (img) {
            return '<figure class="tl-thumb" data-lb data-src="' + esc(img.src) + '" data-cap="' + esc(img.cap) + '">' +
              '<img src="' + esc(img.src) + '" alt="' + esc(img.cap) + '" loading="lazy"></figure>';
          }).join('') + '</div>'
        : '';
      return '<details class="tl-item" id="conference-' + D.conferences.indexOf(c) + '">' +
        '<summary><span class="tl-date">' + esc(c.date) + '</span><span class="tl-name">' + esc(c.name) + '</span><span class="tl-loc">' + esc(c.location) + '</span></summary>' +
        '<div class="tl-card">' +
          '<p class="tl-theme">' + esc(c.theme) + '</p>' +
          '<div class="tl-role">' + esc(c.role) + '</div>' +
          '<div class="tl-papers">' + papers + '</div>' +
          awards + gallery +
          '<div class="tl-foot"><span>参会成员：' + esc(c.members.join('、')) + '</span>' +
            '<a class="tl-link" href="' + esc(articleUrl(c.article)) + '" target="_blank" rel="noopener">相关推文 →</a></div>' +
        '</div>' +
      '</details>';
    }).join('');
  }

  /* ---------------------------------------------------------
     Render: teaching
     --------------------------------------------------------- */
  function renderTeaching() {
    const c = D.course;
    const photos = [
      {src:'assets/img/course-seminar.webp', cap:'专题研讨现场'},
      c.photos[3], c.photos[0], c.photos[1],
      {src:'assets/img/course-design.webp', cap:'学生展示交互场景设计'}
    ];
    const root = $('#courseCard');
    $('#courseLink').href = articleUrl('a7');
    root.innerHTML = `
      <div class="course-spread">
        <div class="course-stage">
          <div class="course-images" data-lb-group>
            ${photos.map((p,i) => '<button class="course-image" data-lb data-src="'+esc(p.src)+'" data-cap="'+esc(p.cap)+'" aria-label="放大图片，'+esc(p.cap)+'"><img loading="lazy" src="'+esc(p.src)+'" alt="'+esc(p.cap)+'" class="step-'+i+'">'+icon('zoom')+'</button>').join('')}
          </div>
          <div class="course-controls">
            <span id="courseCaption"></span>
            <button class="prev" aria-label="上一教学环节">${icon('arrow')}</button>
            <button class="next" aria-label="下一教学环节">${icon('arrow')}</button>
          </div>
        </div>
        <div class="course-info">
          <p class="course-kicker">南京大学人工智能通识核心课程</p>
          <h3>${esc(c.name)}</h3>
          <p class="course-cat">${esc(c.category.split(' · ').slice(1).join(' · '))}</p>
          <dl class="course-meta">
            <div><dt>课程编号</dt><dd>${esc(c.code)}</dd></div>
            <div><dt>学分与周期</dt><dd>${esc(c.credit)}</dd></div>
            <div><dt>开课院系</dt><dd>${esc(c.school)}</dd></div>
            <div><dt>授课团队</dt><dd>${c.teachers.map(t=>'<span>'+esc(t)+'</span>').join('')}</dd></div>
          </dl>
          <details><summary>课程介绍</summary><p>${esc(c.intro)}</p><p>“${esc(c.motto)}”</p>
            <button class="award" data-lb data-src="${esc(c.photos[2].src)}" data-cap="${esc(c.photos[2].cap)}">查看颁奖合影 ${icon('zoom')}</button>
          </details>
        </div>
      </div>
      <div class="course-steps" id="courseSteps" role="group" aria-label="教学环节">
        ${c.steps.map(s => '<button aria-controls="stepDescription"><span>'+esc(s.no)+'</span>'+esc(s.title)+'</button>').join('')}
      </div>
      <p id="stepDescription" aria-live="polite"></p>`;
    let current;
    const buttons = $$('#courseSteps button');
    function choose(n) {
      current = (n + photos.length) % photos.length;
      buttons.forEach((el,i) => el.setAttribute('aria-pressed', String(i===current)));
      $$('.course-image',root).forEach((el,i) => {
        el.classList.toggle('current', i === current);
        el.inert = i !== current;
      });
      $('#courseCaption').textContent = photos[current].cap;
      $('#stepDescription').textContent = c.steps[current].desc;
    }
    buttons.forEach((el,i) => el.onclick = () => choose(i));
    $('.prev',root).onclick = () => choose(current-1);
    $('.next',root).onclick = () => choose(current+1);
    root.addEventListener('keydown',e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      choose(current + (e.key === 'ArrowRight' ? 1 : -1));
      if (buttons.includes(e.target)) buttons[current].focus();
      else if (e.target.closest('.course-image')) $('.course-image.current',root).focus();
    });
    enableSwipe($('.course-stage'), d => choose(current+d));
    choose(2);
  }


  /* ---------------------------------------------------------
     Render: works gallery + modal
     --------------------------------------------------------- */
  var GLYPHS = {
    'douban-movie': '影', 'football': '球', 'ich': '遗', 'xuxiake': '游',
    'detective': '侦', 'crab': '蟹', 'shandong': '数', 'retraction': '撤',
    'nobel': '诺', 'shuihu': '浒', 'shanghai': '沪'
  };
  var COVERS = {
    culture: ['#3D0640', '#9B3379'],
    health: ['#164A44', '#3C9184'],
    society: ['#4E1B3F', '#A6507F'],
    tech: ['#1F2A5E', '#5266B4'],
    sports: ['#5A2A1C', '#BD7A40'],
    life: ['#5E4014', '#C7A06B']
  };
  function workCover(w) {
    var t = (w.themes && w.themes[0]) || 'culture';
    return COVERS[t] || COVERS.culture;
  }

  var galleryState = { theme: 'all', year: 'all' };

  function renderGallery() {
    var grid = $('#worksGrid');
    var themeBox = $('#workThemeFilter');
    var yearBox = $('#workYearFilter');
    var countEl = $('#workCount');
    if (!grid || !themeBox || !yearBox) return;

    themeBox.innerHTML = D.workThemes.map(function (t, i) {
      return '<button type="button" class="chip' + (i === 0 ? ' active' : '') + '" data-theme="' + esc(t.id) + '">' + esc(t.label) + '</button>';
    }).join('');

    var years = [];
    D.works.forEach(function (w) { if (years.indexOf(w.year) === -1) years.push(w.year); });
    years.sort();
    yearBox.innerHTML = '<button type="button" class="chip active" data-year="all">全部年份</button>' +
      years.map(function (y) { return '<button type="button" class="chip" data-year="' + esc(y) + '">' + esc(y) + '</button>'; }).join('');

    function paint() {
      var items = D.works.filter(function (w) {
        var okTheme = galleryState.theme === 'all' || w.themes.indexOf(galleryState.theme) !== -1;
        var okYear = galleryState.year === 'all' || w.year === galleryState.year;
        return okTheme && okYear;
      });
      // keep chronological: newest issue first
      items = items.slice().sort(function (a, b) {
        if (a.date === b.date) return 0;
        return a.date < b.date ? 1 : -1;
      });
      if (countEl) countEl.textContent = '显示 ' + items.length + ' / ' + D.works.length + ' 个作品 · 共 7 期推送';
      grid.innerHTML = items.map(function (w, i) {
        var c = workCover(w);
        var cover;
        if (w.images && w.images.length) {
          cover = '<div class="work-cover"><img src="' + esc(w.images[0].src) + '" alt="' + esc(w.title) + ' 作品图" loading="lazy"></div>';
        } else {
          cover = '<div class="work-poster" style="--c1:' + c[0] + ';--c2:' + c[1] + '" data-glyph="' + esc(GLYPHS[w.id]) + '">' +
            '<span>' + esc(w.shortTitle) + '</span></div>';
        }
        return '<article class="work-card" tabindex="0" role="button" aria-label="查看作品详情：' + esc(w.title) + '" data-work="' + esc(w.id) + '">' +
          cover +
          '<div class="work-body">' +
            '<div class="work-meta"><span class="work-issue">' + esc(w.issue) + ' · ' + esc(w.year) + '</span>' +
              w.themes.map(function (t) { return '<span class="work-theme">' + esc(themeLabel(t)) + '</span>'; }).join('') + '</div>' +
            '<h3 class="work-title">' + esc(w.title) + '</h3>' +
            '<p class="work-members">成员：' + esc(w.members.join('、')) + '</p>' +
            '<div class="work-more"><span>' + (w.hasVideo ? '项目详情与视频入口' : '查看作品详情与图表') + '</span><i>→</i></div>' +
          '</div>' +
        '</article>';
      }).join('');
      if (!items.length) grid.innerHTML = '<div class="empty">该年份暂无这一主题的作品。<button type="button">查看全部作品</button></div>';
      const reset = $('.empty button',grid);
      if (reset) reset.onclick = function () {
        $('button',themeBox).click(); $('button',yearBox).click(); $('button',themeBox).focus();
      };
    }

    themeBox.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-theme]');
      if (!btn) return;
      galleryState.theme = btn.getAttribute('data-theme');
      $$('.chip', themeBox).forEach(function (c) { c.classList.toggle('active', c === btn); c.setAttribute('aria-pressed', String(c === btn)); });
      paint();
    });
    yearBox.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-year]');
      if (!btn) return;
      galleryState.year = btn.getAttribute('data-year');
      $$('.chip', yearBox).forEach(function (c) { c.classList.toggle('active', c === btn); c.setAttribute('aria-pressed', String(c === btn)); });
      paint();
    });
    paint();
  }

  /* ---------------------------------------------------------
     Modal: work detail
     --------------------------------------------------------- */
  var modal = $('#workModal');
  var modalBody = $('#modalBody');
  var lastFocus = null;

  function openWork(id, opener) {
    var w = null;
    for (var i = 0; i < D.works.length; i++) if (D.works[i].id === id) w = D.works[i];
    if (!w || !modal || !modalBody) return;
    lastFocus = opener || document.activeElement;
    var detailKeys = w.detail ? Object.keys(w.detail) : [];
    var gallery = '';
    if (w.images && w.images.length) {
      gallery = '<div class="m-gallery" data-lb-group>' + w.images.map(function (img) {
        return '<figure data-lb data-src="' + esc(img.src) + '" data-cap="' + esc(img.cap) + '">' +
          '<img src="' + esc(img.src) + '" alt="' + esc(w.shortTitle) + ' · ' + esc(img.cap) + '" loading="lazy">' +
          '<figcaption>' + esc(img.cap) + '</figcaption></figure>';
      }).join('') + '</div>';
    }
    var detail = detailKeys.length ? '<div class="m-detail">' + detailKeys.map(function (k) {
      return '<div class="m-block"><h4>' + esc(k) + '</h4><p>' + esc(w.detail[k]) + '</p></div>';
    }).join('') + '</div>' : '';
    var art = articleById(w.article);
    var footNote = w.hasVideo
      ? '该作品的交互可视化成果以视频形式呈现，可在公众号原文观看演示。'
      : '项目完整内容与更多图表见公众号推文原文。';
    var foot = '<div class="m-foot"><span>' + footNote + '</span>' +
      '<a class="m-link" href="' + esc(articleUrl(w.article)) + '" target="_blank" rel="noopener">' +
      (art ? '前往公众号原文《' + esc(art.title) + '》 →' : '前往公众号原文 →') + '</a></div>';

    modalBody.innerHTML =
      '<div class="m-head">' +
        '<div class="m-meta">' +
          '<span class="m-pill">' + esc(w.issue) + '</span>' +
          '<span class="m-pill m-pill-ghost">' + esc(w.year) + '</span>' +
          w.themes.map(function (t) { return '<span class="m-pill m-pill-soft">' + esc(themeLabel(t)) + '</span>'; }).join('') +
          (w.hasVideo ? '<span class="m-pill m-pill-soft">成果视频</span>' : '') +
        '</div>' +
        '<h3 class="m-title" id="modalTitle">' + esc(w.title) + '</h3>' +
        '<p class="m-members"><b>项目成员：</b>' + esc(w.members.join('、')) + '</p>' +
        '<div class="m-tools">' + (w.tools || []).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' +
        (w.summary ? '<p class="m-summary">' + esc(w.summary) + '</p>' : '') +
      '</div>' +
      gallery + detail + foot;

    preparePhotos(modalBody);
    setPageInert(true);
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('locked');
    var panel = $('.modal-panel', modal);
    if (panel) panel.scrollTop = 0;
    var closeBtn = $('.modal-close', modal);
    if (closeBtn) closeBtn.focus();
  }
  function closeModal() {
    if (!modal || modal.getAttribute('aria-hidden') === 'true') return;
    modal.setAttribute('aria-hidden', 'true');
    setPageInert(false);
    if ($('#lightbox').getAttribute('aria-hidden') === 'true') document.body.classList.remove('locked');
    if (lastFocus && lastFocus.focus) lastFocus.focus({preventScroll:true});
  }

  /* ---------------------------------------------------------
     Render: lab (devices + visits)
     --------------------------------------------------------- */
  function renderLab() {
    var grid = $('#devicesGrid');
    if (grid) {
      grid.innerHTML = D.devices.map(function (d, i) {
        return '<article class="device-card" id="device-' + i + '">' +
          '<div class="device-img" data-lb data-src="' + esc(d.img) + '" data-cap="' + esc(d.name + ' · ' + d.en) + '">' +
            '<img src="' + esc(d.img) + '" alt="' + esc(d.name) + '" loading="lazy"></div>' +
          '<div class="device-body">' +
            '<div class="device-tag">' + esc(d.tag) + '</div>' +
            '<h4 class="device-name">' + esc(d.name) + '</h4>' +
            '<div class="device-en">' + esc(d.en) + '</div>' +
            '<p class="device-desc">' + esc(d.desc) + '</p>' +
            '<p class="device-use">' + esc(d.use) + '</p>' +
          '</div>' +
        '</article>';
      }).join('');
    }

    var tabs = $('#visitTabs');
    var panel = $('#visitPanel');
    if (!tabs || !panel) return;
    var years = Object.keys(D.visits).sort().reverse();
    var activeYear = years[0];

    function paintTabs() {
      tabs.innerHTML = years.map(function (y) {
        var v = D.visits[y];
        return '<button type="button" class="visit-tab' + (y === activeYear ? ' active' : '') + '" aria-pressed="' + (y === activeYear) + '" data-visit="' + esc(y) + '">' +
          esc(y) + ' 年<small>' + v.events.length + ' 场</small></button>';
      }).join('');
    }
    function paintPanel() {
      var v = D.visits[activeYear];
      var events = v.events.map(function (ev) {
        return '<div class="ve-item">' +
          '<div class="ve-date">' + esc(ev.date) + '</div>' +
          '<div><div class="ve-title">' + esc(ev.title) + '</div>' +
            '<p class="ve-desc">' + esc(ev.desc) + '</p>' +
            (ev.extra ? '<a class="ve-link" href="' + esc(articleUrl(ev.extra)) + '" target="_blank" rel="noopener">查看活动推文 →</a>' : '') +
          '</div></div>';
      }).join('');
      var photos = v.photos.map(function (p) {
        return '<figure data-lb data-src="' + esc(p.src) + '" data-cap="' + esc(p.cap) + '">' +
          '<img src="' + esc(p.src) + '" alt="' + esc(p.cap) + '" loading="lazy">' +
          '<figcaption>' + esc(p.cap) + '</figcaption></figure>';
      }).join('');
      panel.innerHTML =
        '<div class="visit-summary"><p>' + esc(v.summary) + '</p>' +
          '<a class="tl-link" href="' + esc(articleUrl(v.article)) + '" target="_blank" rel="noopener">查看年度推文 →</a></div>' +
        '<div class="visit-events">' + events + '</div>' +
        '<div class="visit-photos" data-lb-group>' + photos + '</div>';
    }
    tabs.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-visit]');
      if (!btn) return;
      activeYear = btn.getAttribute('data-visit');
      $$('.visit-tab',tabs).forEach(el => {
        el.classList.toggle('active', el === btn);
        el.setAttribute('aria-pressed', String(el === btn));
      });
      paintPanel();
      preparePhotos(panel);
    });
    paintTabs();
    paintPanel();
  }

  /* ---------------------------------------------------------
     Render: team
     --------------------------------------------------------- */
  function renderTeam() {
    var people = $('#peopleGrid');
    if (people) {
      people.innerHTML = D.people.map(function (p, i) {
        return '<article class="person-card" id="member-' + i + '">' +
          '<div class="person-top">' +
            '<div class="person-avatar" aria-hidden="true">' + esc(p.avatar) + '</div>' +
            '<div><h3 class="person-name">' + esc(p.name) + '</h3><div class="person-role">' + esc(p.role) + '</div></div>' +
          '</div>' +
          '<div class="person-field">研究方向 · ' + esc(p.field) + '</div>' +
          '<ul class="person-points">' + p.points.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
          '<p class="person-quote">“' + esc(p.quote) + '”</p>' +
        '</article>';
      }).join('');
    }
    var culture = $('#cultureGrid');
    if (culture) {
      culture.innerHTML = D.culture.map(function (c, i) {
        return '<article class="culture-card">' +
          '<span class="culture-tag">' + esc(c.tag) + '</span>' +
          '<h4 class="culture-title">' + esc(c.title) + '</h4>' +
          '<p class="culture-desc">' + esc(c.desc) + '</p>' +
        '</article>';
      }).join('');
    }
    var life = $('#lifeStrip');
    if (life) {
      life.setAttribute('data-lb-group', '');
      life.innerHTML = D.lifePhotos.map(function (p) {
        return '<figure data-lb data-src="' + esc(p.src) + '" data-cap="' + esc(p.cap) + '">' +
          '<img src="' + esc(p.src) + '" alt="' + esc(p.cap) + '" loading="lazy">' +
          '<figcaption>' + esc(p.cap) + '</figcaption></figure>';
      }).join('');
    }
    var wall = $('#nameWall');
    if (wall) {
      var teachers = { '柯青': 1, '庾海媛': 1, '赵宇翔': 1 };
      var seen = {};
      var names = D.credits.filter(function (n) {
        if (seen[n]) return false;
        seen[n] = 1;
        return true;
      });
      wall.innerHTML = names.map(function (n, i) {
        return '<span class="name-chip' + (teachers[n] ? ' is-teacher' : '') + '"' + '>' + esc(n) + '</span>';
      }).join('');
    }
  }

  /* ---------------------------------------------------------
     Render: join + archive + footer
     --------------------------------------------------------- */
  function renderJoin() {
    var grid = $('#expectGrid');
    if (grid) {
      grid.innerHTML = D.expectations.map(function (e, i) {
        return '<article class="expect-card" data-no="0' + (i + 1) + '">' +
          '<div class="expect-k">' + esc(e.k) + '</div>' +
          '<p class="expect-v">' + esc(e.v) + '</p>' +
        '</article>';
      }).join('');
    }
    var mail = $('#contactEmail');
    if (mail) {
      mail.textContent = D.meta.email;
      mail.setAttribute('href', 'mailto:' + D.meta.email);
    }
    var upd = $('#footUpdated');
    if (upd) upd.textContent = D.meta.updated;
  }

  function renderArchive() {
    var list = $('#archiveList');
    if (!list) return;
    var sorted = newsItems;
    var groups = [];
    var map = {};
    sorted.forEach(function (a) {
      var y = a.date.slice(0, 4);
      if (!map[y]) { map[y] = { year: y, items: [] }; groups.push(map[y]); }
      map[y].items.push(a);
    });
    list.innerHTML = groups.map(function (g) {
      var items = g.items.map(function (a) {
        var catLabel = D.categories[a.cat] || a.cat;
        var d = a.date.replace(/-/g, '.');
        return '<a class="archive-item" id="post-' + esc(a.id) + '" href="' + esc(a.url) + '" target="_blank" rel="noopener">' +
          '<span class="ai-date">' + esc(d) + '</span>' +
          '<span class="ai-cat cat-' + esc(a.cat) + '">' + esc(catLabel) + '</span>' +
          '<span class="ai-title">' + esc(a.title) + '</span>' +
          '<span class="ai-arrow" aria-hidden="true">↗</span>' +
        '</a>';
      }).join('');
      return '<div class="archive-year">' +
        '<h4>' + esc(g.year) + ' 年 <span>' + g.items.length + ' 篇</span></h4>' +
        '<div class="archive-items">' + items + '</div>' +
      '</div>';
    }).join('');
  }

  /* ---------------------------------------------------------
     Lightbox
     --------------------------------------------------------- */
  var lightbox = $('#lightbox');
  var lbImg = $('#lbImg');
  var lbCap = $('#lbCap');
  var lbItems = [];
  var lbIndex = 0;
  var lbLastFocus = null, returnToWork = false;

  function lbShow(idx) {
    if (!lbItems.length) return;
    lbIndex = (idx + lbItems.length) % lbItems.length;
    var item = lbItems[lbIndex];
    lbImg.src = item.src;
    lbImg.alt = item.cap || '';
    lbCap.textContent = (item.cap || '') + (lbItems.length > 1 ? '　'+(lbIndex+1)+' / '+lbItems.length : '');
    var hasMany = lbItems.length > 1;
    $('#lbPrev').style.display = hasMany ? '' : 'none';
    $('#lbNext').style.display = hasMany ? '' : 'none';
  }
  function openLightbox(group, startEl) {
    lbItems = $$('[data-lb]', group).map(function (el) {
      return { src: el.getAttribute('data-src'), cap: el.getAttribute('data-cap') || '' };
    });
    var idx = 0;
    for (var i = 0; i < lbItems.length; i++) {
      if (lbItems[i].src === startEl.getAttribute('data-src') && lbItems[i].cap === (startEl.getAttribute('data-cap') || '')) { idx = i; break; }
    }
    lbLastFocus = startEl;
    returnToWork = modal.contains(startEl);
    if (returnToWork) modal.setAttribute('aria-hidden','true');
    setPageInert(true);
    lbShow(idx);
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.classList.add('locked');
    $('.lightbox-close', lightbox).focus();
  }
  function closeLightbox() {
    if (!lightbox || lightbox.getAttribute('aria-hidden') === 'true') return;
    lightbox.setAttribute('aria-hidden', 'true');
    lbImg.removeAttribute('src');
    if (returnToWork) modal.setAttribute('aria-hidden','false');
    else setPageInert(false);
    if (!modal || modal.getAttribute('aria-hidden') === 'true') document.body.classList.remove('locked');
    if (lbLastFocus && lbLastFocus.focus) lbLastFocus.focus({preventScroll:true});
  }
  if ($('#lbPrev')) $('#lbPrev').addEventListener('click', function () { lbShow(lbIndex - 1); });
  if ($('#lbNext')) $('#lbNext').addEventListener('click', function () { lbShow(lbIndex + 1); });

  /* ---------------------------------------------------------
     Global delegation: cards, lightbox, modal close, keys
     --------------------------------------------------------- */
  document.addEventListener('click', function (e) {
    var closeEl = e.target.closest('[data-close]');
    if (closeEl) {
      var which = closeEl.getAttribute('data-close');
      if (which === 'modal') closeModal();
      if (which === 'lightbox') closeLightbox();
      return;
    }
    if (lightbox && lightbox.getAttribute('aria-hidden') === 'false' && e.target.closest('.lightbox-figure')) return;

    var card = e.target.closest('[data-work]');
    if (card) { openWork(card.getAttribute('data-work'),card); return; }

    var lbEl = e.target.closest('[data-lb]');
    if (lbEl) {
      openLightbox(lbEl.closest('[data-lb-group]') || lbEl.parentElement, lbEl);
    }
  });

  document.addEventListener('keydown', function (e) {
    if (search.open || e.defaultPrevented) return;
    if (e.key === 'Tab') {
      if (lightbox.getAttribute('aria-hidden') === 'false') keepFocus(e,lightbox);
      else if (modal.getAttribute('aria-hidden') === 'false') keepFocus(e,modal);
      return;
    }
    if (e.key === 'Escape') {
      if (lightbox && lightbox.getAttribute('aria-hidden') === 'false') { closeLightbox(); return; }
      if (modal && modal.getAttribute('aria-hidden') === 'false') { closeModal(); return; }
      if (header.classList.contains('nav-open')) {setNav(false); toggle.focus();}
      else if (nav.contains(e.target)) {
        const group = e.target.closest('.nav-group');
        if (group) $('a',group).focus();
        nav.classList.add('dismissed');
      }
      return;
    }
    if (lightbox && lightbox.getAttribute('aria-hidden') === 'false') {
      if (e.key === 'ArrowLeft') { lbShow(lbIndex - 1); e.preventDefault(); }
      if (e.key === 'ArrowRight') { lbShow(lbIndex + 1); e.preventDefault(); }
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      const image = e.target.closest('[data-lb]:not(button)');
      if (image) { e.preventDefault(); image.click(); return; }
      var card = e.target.closest && e.target.closest('.work-card');
      if (card) { e.preventDefault(); openWork(card.getAttribute('data-work'),card); }
    }
  });

  // Local index also works when the project is opened from disk.
  function initSearch() {
    const input = $('#query'), results = $('#searchResults'), open = $('#openSearch');
    const docs = [];
    function add(hash, label, title, keywords, action) {
      docs.push({hash,label,title,action,haystack:[label,title,keywords].join(' ').toLowerCase()});
    }
    [['about','课题组概况'],['research','科学研究'],['teaching','课程教学'],['gallery','数据可视化作品展'],
     ['lab','人机交互实验室'],['team','团队风采'],['join','加入我们与预约参观'],['archive','推文档案']]
       .forEach(([hash,title]) => add(hash,'栏目',title, hash==='join' ? D.meta.email+' 联系方式 微信' : ''));
    add('about','导师',D.pi.name+'教授',D.pi.bio+' HCI NIM');
    D.directions.forEach(d => add('directions','研究方向',d.title,d.tags.join(' ')+d.desc+d.en));
    D.projects.forEach(p => add('projects','项目',p.name,p.code+' '+p.source));
    D.outputs.forEach((o,i) => add('output-'+i,'学术成果',o.title,o.authors+' '+o.venue+' '+o.year, () => $('[data-out-cat="all"]').click()));
    D.conferences.forEach((c,i) => add('conference-'+i,'学术会议',c.name,c.location+c.members.join(' '), () => { $('#conference-'+i).open=true; }));
    add('teaching','课程',D.course.name,[D.course.code,...D.course.teachers,...D.course.steps.map(s=>s.title+s.desc)].join(' '));
    D.devices.forEach((d,i) => add('device-'+i,'实验设备',d.name,d.desc+' '+d.en));
    D.people.forEach((p,i) => add('member-'+i,'团队成员',p.name,p.field+' '+p.role));
    D.works.forEach(w => add('gallery','学生作品',w.title,[w.year,...w.tools,...w.members].join(' '), () => openWork(w.id,open)));
    newsItems.forEach(a => add('post-'+a.id,'推文',a.title,a.date+' '+D.categories[a.cat]));
    function paint() {
      const q = input.value.trim().toLowerCase();
      const matches = q ? docs.filter(doc=>q.split(/\s+/).every(term=>doc.haystack.includes(term))) : docs.slice(0,8);
      $('#searchStatus').textContent = !q ? '快速访问' : matches.length ? '找到 '+matches.length+' 项' : '没有匹配的内容，请尝试其他关键词。';
      results.innerHTML = matches.map(d => '<a href="#'+d.hash+'"><small>'+esc(d.label)+'</small><span>'+esc(d.title)+'</span>'+icon('arrow')+'</a>').join('');
      $$('a',results).forEach((a,i) => a.onclick = e => {
        e.preventDefault();
        search.close();
        document.body.classList.remove('locked');
        const doc = matches[i];
        if (doc.action) doc.action();
        if (modal.getAttribute('aria-hidden') === 'false') return;
        const dest = $('#'+doc.hash);
        if (dest) {
          if (!dest.matches('a,button,details')) dest.tabIndex = -1;
          dest.focus({preventScroll:true});
          location.hash = doc.hash;
          dest.scrollIntoView();
        }
      });
      results.scrollTop=0;
    }
    input.oninput = paint;
    input.onkeydown = e => {
      if (e.isComposing) return;
      const first = $('a',results);
      if (first && e.key === 'Enter') { e.preventDefault(); first.click(); }
      if (first && e.key === 'ArrowDown') {e.preventDefault(); first.focus();}
    };
    open.onclick = () => {
      setNav(false);
      input.value=''; paint();
      document.body.classList.add('locked');
      search.showModal(); input.focus();
    };
    search.addEventListener('close', () => { if (modal.getAttribute('aria-hidden') !== 'false') document.body.classList.remove('locked'); });
    search.onclick = e => {
      if (e.target.closest('[data-close="search"]') || e.target === search) {
        const r = search.getBoundingClientRect();
        if (e.target !== search || e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) search.close();
      }
    };
  }

  function preparePhotos(root = document) {
    $$('[data-lb]:not(button)',root).forEach(el => {
      el.setAttribute('role','button');
      el.setAttribute('aria-label','放大图片，'+el.dataset.cap);
      el.tabIndex = 0;
    });
  }
  function setPageInert(value) {
    $$('header, main, footer, #toTop, .skip').forEach(el => el.inert = value);
  }
  function keepFocus(e, box) {
    const list = $$('button, a[href], [tabindex="0"]', box).filter(el => el.offsetWidth && el.offsetHeight);
    if (e.shiftKey && document.activeElement === list[0]) { e.preventDefault(); list[list.length-1].focus(); }
    else if (!e.shiftKey && document.activeElement === list[list.length-1]) { e.preventDefault(); list[0].focus(); }
  }


  function boot() {
    renderNews();
    renderStats();
    renderAbout();
    renderResearch();
    renderOutputs();
    renderConferences();
    renderTeaching();
    renderGallery();
    renderLab();
    renderTeam();
    renderJoin();
    renderArchive();
    initHero();
    initSearch();
    preparePhotos();
    enableSwipe(lightbox, d => lbShow(lbIndex+d));
    $$('.chip').forEach(el => el.setAttribute('aria-pressed', String(el.classList.contains('active'))));
    new ResizeObserver(onScroll).observe(document.body);
    if (location.hash) {
      const dest = document.getElementById(location.hash.slice(1));
      if (dest) dest.scrollIntoView({behavior:'instant'});
    }
    requestAnimationFrame(() => document.documentElement.classList.add('ready'));
    onScroll();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
