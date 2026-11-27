/*
 * « Le prof » mockup. Every Quran word comes from js/data.js, built by tools/build-data.ts from the
 * app's data and src/domain/memorize (exercises, distractors, and the recital frames: what the
 * reader says, and what the real rules answer, word by word).
 *
 * The recital is drawn from a virtual clock (`PROF.seek(ms)`), so any moment can be photographed
 * exactly; the exercises answer taps with CSS transitions.
 */
(function () {
  'use strict';
  const D = window.PROF_DATA;
  const phone = document.getElementById('phone');
  const host = document.getElementById('screens');
  const annots = document.getElementById('annots');
  const S = { theme: 'day', lang: 'fr', gender: 'none', reduced: false, labels: true };
  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  const num = (n) => (S.lang === 'ar' ? String(n).replace(/\d/g, (d) => AR_DIGITS[d]) : String(n));
  const arNum = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d]);
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
    );
  const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const wait = (ms) => new Promise((r) => setTimeout(r, S.reduced ? Math.min(ms, 220) : ms));

  // ------------------------------------------------------------------ copy (ux-writing; gendered)
  // A key with `_male` / `_female` is said to a man / a woman; the plain key to someone who has not
  // said (Arabic: the masculine, the app's convention; French: a wording without agreement).
  const T = {
    fr: {
      pickTitle: 'Apprendre par cœur',
      pickLead: 'Choisis une sourate. On avance pas à pas, jusqu’à la réciter de mémoire.',
      resume: 'Reprendre',
      resumeStep: 'Étape {{n}} sur 5 : {{step}}',
      continue: 'Continuer',
      startHere: 'Pour commencer',
      verses: '{{n}} versets',
      back: 'Retour',
      close: 'Fermer',
      s1: 'Lire',
      s1d: 'Les versets, sous tes yeux.',
      s2: 'Compléter',
      s2d: 'Retrouve le mot qui manque.',
      s3: 'La suite',
      s3d: 'Dis la suite du verset, ou choisis-la.',
      s4: 'Quel verset',
      s4d: 'Choisis le verset qui vient ensuite.',
      s5: 'De mémoire',
      s5d: 'Une page blanche : récite, elle s’écrit.',
      done: 'Fait',
      pathOf: 'Sourate {{name}}',
      readPrompt: 'Lis la sourate à ton rythme.',
      listen: 'Écouter',
      readDone: 'C’est lu',
      gapPrompt: 'Quel mot manque ?',
      right: 'Juste',
      notThis: 'Pas celui-ci',
      contPrompt: 'Comment continue ce verset ?',
      speak: 'Dire la suite',
      choose: 'Choisir parmi les réponses',
      contRight: 'C’est la suite',
      unsure: 'Je n’ai pas bien entendu. Choisis la suite :',
      whichPrompt: 'Quel verset vient ensuite ?',
      whichFirst: 'Quel verset ouvre la sourate ?',
      roundOf: '{{n}} sur {{total}}',
      byHeart: 'De mémoire',
      listening: 'J’écoute',
      stop: 'Arrêter l’écoute',
      invite: 'C’est à toi.',
      invite_male: 'Prêt ?',
      invite_female: 'Prête ?',
      inviteSub: 'Récite de mémoire : les versets s’écrivent à mesure.',
      begin: 'Commencer',
      takeTime: 'Prends ton temps.',
      sayAgain: 'Redis ce mot :',
      endTitle: '{{name}}, de mémoire',
      endSub: '{{n}} mots sur {{total}} sans aide',
      toReview: 'À revoir',
      whyCorrected: 'Repris',
      whyHelped: 'Soufflé',
      watered: 'Ton jardin est arrosé pour aujourd’hui.',
      reviewThese: 'Revoir ces {{n}} mots',
      again: 'Réciter encore',
      annHaptic: 'vibration : impact léger',
      annSuccess: 'vibration : succès',
      annDrop: 'son : goutte',
    },
    ar: {
      pickTitle: 'الحفظ',
      pickLead: 'اختر سورة، ونتقدّم خطوة خطوة حتى تتلوها غيبًا.',
      pickLead_female: 'اختاري سورة، ونتقدّم خطوة خطوة حتى تتلِيها غيبًا.',
      resume: 'متابعة',
      resumeStep: 'الخطوة {{n}} من ٥: {{step}}',
      continue: 'متابعة',
      startHere: 'للبداية',
      verses: '{{n}} آيات',
      back: 'رجوع',
      close: 'إغلاق',
      s1: 'القراءة',
      s1d: 'الآيات أمام عينيك.',
      s2: 'الإكمال',
      s2d: 'جد الكلمة الناقصة.',
      s2d_female: 'جدي الكلمة الناقصة.',
      s3: 'التتمّة',
      s3d: 'قل تتمّة الآية أو اخترها.',
      s3d_female: 'قولي تتمّة الآية أو اختاريها.',
      s4: 'أيّ آية',
      s4d: 'اختر الآية التالية.',
      s4d_female: 'اختاري الآية التالية.',
      s5: 'غيبًا',
      s5d: 'صفحة بيضاء: اتلُ فتُكتب.',
      s5d_female: 'صفحة بيضاء: اتلي فتُكتب.',
      done: 'تمّ',
      pathOf: 'سورة {{name}}',
      readPrompt: 'اقرأ السورة على مهلك.',
      readPrompt_female: 'اقرئي السورة على مهلك.',
      listen: 'استمع',
      listen_female: 'استمعي',
      readDone: 'قرأتها',
      readDone_female: 'قرأتُها',
      gapPrompt: 'ما الكلمة الناقصة؟',
      right: 'صحيح',
      notThis: 'ليست هذه',
      contPrompt: 'ما تتمّة هذه الآية؟',
      speak: 'قل التتمّة',
      speak_female: 'قولي التتمّة',
      choose: 'اختر من الأجوبة',
      choose_female: 'اختاري من الأجوبة',
      contRight: 'هذه هي التتمّة',
      unsure: 'لم أسمعك جيدًا. اختر التتمّة:',
      unsure_female: 'لم أسمعك جيدًا. اختاري التتمّة:',
      whichPrompt: 'ما الآية التالية؟',
      whichFirst: 'بأيّ آية تبدأ السورة؟',
      roundOf: '{{n}} من {{total}}',
      byHeart: 'غيبًا',
      listening: 'أستمع إليك',
      stop: 'أوقف الاستماع',
      stop_female: 'أوقفي الاستماع',
      invite: 'مستعد؟',
      invite_female: 'مستعدة؟',
      inviteSub: 'اتلُ غيبًا، وتُكتب الآيات مع صوتك.',
      inviteSub_female: 'اتلي غيبًا، وتُكتب الآيات مع صوتك.',
      begin: 'ابدأ',
      begin_female: 'ابدئي',
      takeTime: 'خذ وقتك.',
      takeTime_female: 'خذي وقتك.',
      sayAgain: 'أعد هذه الكلمة:',
      sayAgain_female: 'أعيدي هذه الكلمة:',
      endTitle: '{{name}} غيبًا',
      endSub: '{{n}} كلمة من {{total}} بلا مساعدة',
      toReview: 'للمراجعة',
      whyCorrected: 'صُحّحت',
      whyHelped: 'لُقّنت',
      watered: 'سُقيت حديقتك اليوم.',
      reviewThese: 'راجع الكلمتين',
      reviewThese_female: 'راجعي الكلمتين',
      again: 'اتلُ مرة أخرى',
      again_female: 'اتلي مرة أخرى',
      annHaptic: 'vibration : impact léger',
      annSuccess: 'vibration : succès',
      annDrop: 'son : goutte',
    },
  };
  function t(key, vars) {
    const tab = T[S.lang];
    let s = (S.gender !== 'none' && tab[`${key}_${S.gender}`]) || tab[key] || T.fr[key] || key;
    if (vars) for (const k in vars) s = s.replace(`{{${k}}}`, vars[k]);
    return s;
  }
  const surahName = (n) => {
    const s = D.surahs.find((x) => x.surah === n);
    return S.lang === 'ar' ? s.nameArabic : s.nameTransliterated;
  };

  // ------------------------------------------------------------------ icons and ornaments
  const HOLLOW = Math.SQRT1_2 / Math.cos(Math.PI / 8),
    INNER = Math.SQRT2 - 1,
    TOP = -Math.PI / 2;
  const r2 = (v) => Math.round(v * 100) / 100;
  const at = (cx, cy, r, a) => `${r2(cx + Math.cos(a) * r)} ${r2(cy + Math.sin(a) * r)}`;
  // The validated eight-pointed star of the hizb quarters (rosette-geometry.ts).
  function starPath(cx, cy, r) {
    let p = '';
    for (let i = 0; i < 16; i++) {
      const l = i % 2 === 0 ? r : r * HOLLOW;
      p += (i ? 'L' : 'M') + at(cx, cy, l, (i * Math.PI) / 8 + TOP);
    }
    return p + 'Z';
  }
  function insidePath(cx, cy, r) {
    let p = '';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + TOP,
        h = at(cx, cy, r * INNER, a);
      p += `M${at(cx, cy, r * HOLLOW, a - Math.PI / 8)}L${h}L${at(cx, cy, r * HOLLOW, a + Math.PI / 8)}M${at(cx, cy, r, a)}L${h}`;
    }
    return p;
  }
  const I = {
    back: '<svg viewBox="0 0 24 24" class="flip"><path d="M15 5l-7 7 7 7"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    chev: '<svg viewBox="0 0 24 24" class="flip"><path d="M9 5l7 7-7 7"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
    phones:
      '<svg viewBox="0 0 24 24"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3.5" y="14" width="4" height="6" rx="1.6"/><rect x="16.5" y="14" width="4" height="6" rx="1.6"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg>',
    drop: '<svg viewBox="0 0 20 24"><path d="M10 1.5C10 1.5 2 10.6 2 15.6a8 8 0 0 0 16 0C18 10.6 10 1.5 10 1.5z"/></svg>',
    haptic:
      '<svg viewBox="0 0 24 24"><rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4 9v6M20 9v6"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6L8 10H4zM17 9a4 4 0 0 1 0 6"/></svg>',
    star: (r = 22) =>
      `<svg viewBox="-24 -24 48 48"><path class="o" d="${starPath(0, 0, r)}"/><path class="i" d="${insidePath(0, 0, r * 0.82)}"/></svg>`,
    miniStar: '<svg viewBox="-12 -12 24 24"><path d="' + starPath(0, 0, 10) + '"/></svg>',
  };
  const cartouche = (name) =>
    `<div class="cart"><svg viewBox="0 0 340 70" preserveAspectRatio="none"><rect x="1" y="5" width="338" height="60" rx="30" stroke-width="1"/><rect x="6" y="10" width="328" height="50" rx="25" stroke-width=".6" opacity=".7"/></svg><span class="oc" lang="ar">سُورَةُ ${name}</span></div>`;
  const FATIHA_AR = 'ٱلْفَاتِحَةِ'; // the reader's cartouche title (a heading, not Quran text)
  const W = D.words; // words per verse, Uthmani, from assets/data
  const verseText = (v) => W[v - 1].join(' ');
  const marker = (v) => `<span class="vn">۝${arNum(v)}</span>`;

  // ------------------------------------------------------------------ optical centring
  // A label is centred on its INK, not on its line box: Amiri Quran's line box is far taller than its
  // glyphs, and a Latin line box keeps room for descenders. The ink is measured with the canvas
  // (actualBoundingBox: the shaped glyphs, marks included) against the font box that CSS uses
  // (fontBoundingBox), for the very font, size and line-height of the label.
  // Residuals measured on the rendered pixels (tools/measure.py --calibrate), added to the estimate.
  const OPTICAL = window.PROF_OPTICAL || {};
  const metrics = document.createElement('canvas').getContext('2d');
  /**
   * The ink of an element's text, in px from the top of its box: the baseline is read from the page
   * itself (a zero-size probe on the line), the glyph extents from the canvas (the shaped glyphs,
   * marks included). A `.dots` row counts as ink by its own box.
   */
  function inkOf(el, text = el.textContent) {
    const box = el.getBoundingClientRect();
    if (el.classList.contains('dots')) return { top: 0, bottom: box.height, L: box.height };
    const cs = getComputedStyle(el);
    metrics.font = `${cs.fontWeight} ${parseFloat(cs.fontSize)}px ${cs.fontFamily}`;
    metrics.direction = cs.direction === 'rtl' ? 'rtl' : 'ltr';
    const m = metrics.measureText(text);
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    el.appendChild(probe);
    const baseline = probe.getBoundingClientRect().top - box.top;
    probe.remove();
    return {
      top: baseline - m.actualBoundingBoxAscent,
      bottom: baseline + m.actualBoundingBoxDescent,
      L: box.height,
    };
  }
  /** Ink of a block of lines (`.oc-block`): from the top of its first line's ink to the bottom of its last. */
  function blockInkOf(el) {
    const box = el.getBoundingClientRect();
    let top = Infinity;
    let bottom = -Infinity;
    for (const line of el.children) {
      const dots = line.querySelector('.dots');
      if (dots) {
        const d = dots.getBoundingClientRect();
        top = Math.min(top, d.top - box.top);
        bottom = Math.max(bottom, d.bottom - box.top);
        continue;
      }
      const r = line.getBoundingClientRect();
      const k = inkOf(line, line.dataset.ocText || line.textContent);
      top = Math.min(top, r.top - box.top + k.top);
      bottom = Math.max(bottom, r.top - box.top + k.bottom);
    }
    return { top, bottom, L: box.height };
  }
  /** Wraps the bare text of labels in `.oc`, then moves every `.oc` so that its ink sits in the middle of its box. */
  function centerInk(root) {
    root.querySelectorAll('.btn, .chip, .vcard, .rv .rw').forEach((box) => {
      for (const node of [...box.childNodes]) {
        if (node.nodeType !== 3 || !node.textContent.trim()) continue;
        const span = document.createElement('span');
        span.className = 'oc';
        span.textContent = node.textContent.trim();
        box.replaceChild(span, node);
      }
    });
    root.querySelectorAll('.oc, .oc-block').forEach((el) => {
      el.style.transform = '';
      const isBlock = el.classList.contains('oc-block');
      const text = el.dataset.ocText || el.textContent;
      const k = isBlock ? blockInkOf(el) : inkOf(el, text);
      const key = `${isBlock ? 'b' : 't'}|${parseFloat(getComputedStyle(el).fontSize)}|${text.trim()}`;
      el.dataset.ocKey = key;
      const shift = k.L / 2 - (k.top + k.bottom) / 2 + (OPTICAL[key] || 0);
      el.style.transform = `translateY(${shift.toFixed(2)}px)`;
    });
  }

  // ------------------------------------------------------------------ annotations
  function annotate(text, x, y, icon = 'haptic', ms = 1700) {
    if (!S.labels) return;
    const el = document.createElement('div');
    el.className = 'ann';
    el.innerHTML = I[icon] + `<span>${esc(text)}</span>`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    annots.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
    setTimeout(() => {
      el.classList.remove('on');
      setTimeout(() => el.remove(), 400);
    }, ms);
  }
  function rectIn(el) {
    const p = phone.getBoundingClientRect(),
      r = el.getBoundingClientRect();
    return {
      x: r.left - p.left,
      y: r.top - p.top,
      w: r.width,
      h: r.height,
      cx: r.left - p.left + r.width / 2,
      cy: r.top - p.top + r.height / 2,
    };
  }

  // ------------------------------------------------------------------ screens and navigation
  const ORDER = ['pick', 'path', 'read', 'gap', 'cont', 'which', 'recite'];
  const screens = {};
  let current = null;
  function mount(name, html, cls) {
    let el = screens[name];
    if (!el) {
      el = document.createElement('section');
      el.className = `screen ${name} off-next gone`;
      host.appendChild(el);
      screens[name] = el;
    }
    el.className = `screen ${name} ${cls || ''} ${el === screens[current] ? '' : 'off-next gone'}`;
    el.innerHTML = html;
    centerInk(el);
    return el;
  }
  function show(name, dir) {
    const from = current;
    if (from === name) return;
    const fwd = dir ? dir === 'fwd' : !from || ORDER.indexOf(name) >= ORDER.indexOf(from);
    const enter = screens[name],
      leave = from && screens[from];
    enter.classList.remove('gone');
    enter.classList.toggle('off-next', fwd);
    enter.classList.toggle('off-prev', !fwd);
    void enter.offsetWidth;
    enter.classList.remove('off-next', 'off-prev');
    if (leave) {
      leave.classList.add(fwd ? 'off-prev' : 'off-next');
      setTimeout(() => {
        if (current !== from) leave.classList.add('gone');
      }, 500);
    }
    current = name;
  }
  function chrome(left, title, sub, right = '<span class="spacer"></span>') {
    return `<div class="top"><button class="round glass" data-act="${left}" aria-label="${t(left === 'close' ? 'close' : 'back')}">${I[left]}</button><div class="tpill glass"><span class="oc-block"><span class="t1">${title}</span>${sub ? `<span class="t2">${sub}</span>` : ''}</span></div>${right}</div>`;
  }
  const dotsHtml = (n, total) =>
    `<span class="dots" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${i < n ? 'done' : i === n ? 'on' : ''}"></i>`).join('')}</span>`;

  // 0 · choose a surah
  function renderPick() {
    const list = D.surahs
      .filter((s) => s.surah !== 1)
      .sort((a, b) => a.verseCount - b.verseCount || a.surah - b.surah);
    const fatiha = D.surahs.find((s) => s.surah === 1);
    const mini = [1, 2, 3, 4, 5]
      .map(
        (i) =>
          `<span class="st ${i < 4 ? 'done' : i === 4 ? 'now' : ''}">${I.miniStar}</span>${i < 5 ? `<span class="ln ${i >= 4 ? 'todo' : ''}"></span>` : ''}`,
      )
      .join('');
    mount(
      'pick',
      `
      <div class="col">
        <header class="pick-head"><svg class="wm" viewBox="-50 -50 100 100" aria-hidden="true"><path d="${starPath(0, 0, 46)}"/><path d="${insidePath(0, 0, 46)}"/><path d="${starPath(0, 0, 46 * INNER)}"/></svg>
          <h1 class="h-large">${t('pickTitle')}</h1><p class="lead">${t('pickLead')}</p></header>
        <button class="resume glass thick" data-act="open-path">
          <div class="r-top"><span class="r-ar" aria-hidden="true">${I.star(22)}<span class="oc" lang="ar">${fatiha.nameArabic}</span></span><div><div class="r-name">${surahName(1)}</div><div class="r-step">${t('resumeStep', { n: num(4), step: t('s4') })}</div></div></div>
          <div class="mini-path" aria-hidden="true">${mini}</div>
          <span class="btn primary">${t('continue')}</span>
        </button>
        <h2 class="sec-h">${t('startHere')}</h2>
        <div class="list glass">${list.map((s) => `<button class="row"><span class="ar" lang="ar">${s.nameArabic}</span><span class="tx">${S.lang === 'ar' ? '' : `<span class="nm">${s.nameTransliterated}</span>`}<span class="meta">${s.verseCount <= 10 || S.lang !== 'ar' ? t('verses', { n: num(s.verseCount) }) : `${num(s.verseCount)} آية`}</span></span><span class="chev">${I.chev}</span></button>`).join('')}</div>
      </div>`,
    );
  }
  // 1 · the path of the surah
  function renderPath() {
    const steps = [1, 2, 3, 4, 5]
      .map((i) => {
        const cls = i < 4 ? 'done' : i === 4 ? 'now' : 'locked';
        const card =
          i === 4
            ? `<div class="card glass thick"><p class="peek" lang="ar">${verseText(4)} ${marker(4)}<br><span class="slot"></span></p><button class="btn primary" data-act="open-which">${t('continue')}</button></div>`
            : '';
        return `<div class="stp ${cls}"><span class="node">${I.star()}<b class="oc">${num(i)}</b></span><div class="body"><div class="ttl">${t('s' + i)}</div><div class="dsc">${t('s' + i + 'd')}</div>${i < 4 ? `<span class="tag">${I.check}${t('done')}</span>` : ''}${card}</div></div>`;
      })
      .join('');
    mount(
      'path',
      `${chrome('back', surahName(1), '')}<div class="col fade-top">${cartouche(FATIHA_AR)}<p class="cart-sub">${t('pathOf', { name: surahName(1) })}</p><div class="trail" style="--done:56%">${steps}</div></div>`,
    );
  }
  // 2 · step 1, read
  function renderRead() {
    const text = W.map((ws, i) => `${ws.join(' ')} ${marker(i + 1)}`).join(' ');
    mount(
      'read',
      `${chrome('close', t('s1'), surahName(1))}<div class="col fade-top">${cartouche(FATIHA_AR)}<p class="prompt" style="text-align:center;margin-top:18px;font-size:18px;color:var(--muted)">${t('readPrompt')}</p><p class="q" lang="ar" style="font-size:27px;line-height:2.2;text-align:justify;text-align-last:center;margin-top:12px">${text}</p></div>
      <div class="speak" style="flex-direction:row;gap:10px"><button class="btn glassy" style="flex:1">${I.phones}${t('listen')}</button><button class="btn primary" style="flex:1.4" data-act="open-gap">${t('readDone')}</button></div>`,
      'ex',
    );
  }

  // 3 · step 2, fill the gap
  let gapAt = 0,
    gapMisses = 0,
    gapBusy = false;
  function renderGap() {
    const ex = D.gaps[gapAt];
    const words = ex.words
      .map((w, k) => (k === ex.gapIndex ? `<span class="slot empty" id="slot"></span>` : esc(w)))
      .join(' ');
    const ctx =
      gapAt > 0
        ? `<p class="ctx" lang="ar">${verseText(gapAt)} ${marker(gapAt)}</p>`
        : '<p class="ctx"></p>';
    mount(
      'gap',
      `${chrome('close', t('s2'), dotsHtml(gapAt, D.gaps.length))}<div class="col"><p class="prompt">${t('gapPrompt')}</p><div class="mid">${ctx}<p class="verse-big" lang="ar">${words} ${marker(ex.verse)}</p>
      <div class="answers"><div class="choices" id="choices">${ex.choices.map((c, i) => `<button class="chip glass thick" data-chip="${i}" lang="ar">${esc(c)}</button>`).join('')}</div>
      <div class="ok-mark glass thick" id="okGap">${I.check}<span class="oc">${t('right')}</span></div></div></div></div>`,
      'ex',
    );
    gapMisses = 0;
    gapBusy = false;
  }
  async function chooseGap(i) {
    if (gapBusy) return;
    const ex = D.gaps[gapAt],
      el = screens.gap;
    const chip = el.querySelector(`[data-chip="${i}"]`);
    if (i !== ex.answer) {
      chip.style.animationDuration = `${360 * PROF.slow}ms`;
      chip.classList.add('wrong');
      const r = rectIn(chip);
      annotate(t('annHaptic'), r.cx, r.y - 40, 'haptic', 1700 * PROF.slow);
      gapMisses += 1;
      await wait(380 * PROF.slow);
      chip.classList.remove('wrong');
      chip.classList.add('spent');
      if (gapMisses < 2) return;
      i = ex.answer; // a second miss: the right word goes to its place by itself
      el.querySelector(`[data-chip="${i}"]`).classList.add('flash');
      await wait(500);
    }
    gapBusy = true;
    await fillSlot(
      el.querySelector(`[data-chip="${i}"]`),
      el.querySelector('#slot'),
      ex.choices[i],
    );
    el.querySelector('#choices').classList.add('done');
    const ok = el.querySelector('#okGap');
    ok.classList.add('on');
    const r = rectIn(ok);
    annotate(t('annSuccess'), r.cx, r.y - 40);
    await wait(1500);
    if (current !== 'gap' || PROF.holdGap) return;
    ok.classList.remove('on');
    if (gapAt < D.gaps.length - 1) {
      gapAt += 1;
      const col = el.querySelector('.mid');
      col.style.transition = 'opacity .25s, transform .35s var(--ease-drawer)';
      col.style.opacity = '0';
      col.style.transform = 'translateY(-14px)';
      await wait(260);
      renderGap();
      el.classList.remove('off-next', 'off-prev', 'gone');
    }
  }
  /** The chosen word flies from its chip into the gap, then inks itself in place. */
  async function fillSlot(chip, slot, word) {
    const a = rectIn(chip),
      b = rectIn(slot);
    const fly = document.createElement('div');
    fly.className = 'flyer';
    fly.lang = 'ar';
    fly.textContent = word;
    phone.appendChild(fly);
    const fr = rectIn(fly);
    fly.style.left = `${a.cx - fr.w / 2}px`;
    fly.style.top = `${a.cy - fr.h / 2}px`;
    chip.classList.add('ghost');
    void fly.offsetWidth;
    const dur = 460 * PROF.slow;
    fly.style.transitionDuration = `${dur}ms`;
    if (!S.reduced)
      fly.style.transform = `translate(${b.cx - a.cx}px, ${b.cy - a.cy}px) scale(1.15)`;
    await wait(dur + 10);
    fly.remove();
    slot.className = 'slot filled';
    slot.innerHTML = `<span class="w ink anim-ink">${esc(word)}</span>`;
  }

  // 4 · step 3, the continuation (verse 7, the longest)
  const CONT = D.continuations.find((c) => c.verse === 7);
  function renderCont() {
    mount(
      'cont',
      `${chrome('close', t('s3'), dotsHtml(5, 7))}<div class="col"><p class="prompt">${t('contPrompt')}</p><div class="mid"><p class="ctx" lang="ar">${verseText(6)} ${marker(6)}</p>
      <p class="verse-big" lang="ar" id="contVerse">${CONT.shown.map(esc).join(' ')} <span id="contRest"><span class="tail"></span></span></p></div></div>
      <div class="speak" id="speak"><button class="btn primary" data-act="speak">${I.mic}${t('speak')}</button><button class="btn text" data-act="cont-choose">${t('choose')}</button></div>
      <div class="cards off" id="contCards"><p class="note" id="contNote"></p>${CONT.choices.map((c, i) => `<button class="vcard glass thick" data-card="${i}" lang="ar">${c.map(esc).join(' ')}</button>`).join('')}</div>
      ${vbarHtml('contBar')}
      <div class="ok-mark glass thick" id="okCont">${I.check}<span class="oc">${t('contRight')}</span></div>`,
      'ex',
    );
  }
  function vbarHtml(id) {
    return `<div class="vbar off2" id="${id}"><span class="wave" aria-hidden="true">${'<i></i>'.repeat(9)}</span><span class="vt"><span class="v1">${t('listening')}</span><span class="v2"></span></span><button class="stop" aria-label="${t('stop')}"><i></i></button></div>`;
  }
  let waveTimer = null;
  function wave(bar, on) {
    clearInterval(waveTimer);
    const bars = bar.querySelectorAll('.wave i');
    if (!on) {
      bars.forEach((b) => (b.style.height = '6px'));
      return;
    }
    let k = 0;
    waveTimer = setInterval(() => {
      k += 1;
      bars.forEach(
        (b, i) =>
          (b.style.height = `${6 + Math.abs(Math.sin(k * 0.7 + i * 1.3)) * 22 * (0.5 + 0.5 * Math.sin(k * 0.21 + i))}px`),
      );
    }, 90);
  }
  async function speakCont(kind) {
    const el = screens.cont;
    const bar = el.querySelector('#contBar'),
      rest = el.querySelector('#contRest'),
      v2 = bar.querySelector('.v2');
    el.querySelector('#speak').classList.add('off');
    await wait(200);
    bar.classList.remove('off2');
    wave(bar, true);
    await wait(600);
    const heardRest = D.heardWords[6].slice(CONT.shown.length);
    const said = kind === 'right' ? heardRest : [heardRest[0], 'قال'];
    const shown = [];
    rest.innerHTML = '';
    for (let k = 0; k < said.length; k += 1) {
      v2.innerHTML = `<span class="heard" lang="ar">${esc(said.slice(Math.max(0, k - 3), k + 1).join(' '))}</span>`;
      // A word of the rest heard in order inks in at its place; anything else waits.
      if (kind === 'right' || k === 0) {
        shown.push(CONT.rest[k]);
        rest.innerHTML =
          shown
            .map((w, j) => `<span class="w ink ${j === k ? 'anim-ink' : ''}">${esc(w)}</span>`)
            .join(' ') + (kind === 'right' ? '' : ' <span class="tail"></span>');
      }
      await wait(560);
    }
    if (kind === 'right') {
      wave(bar, false);
      bar.classList.add('off2');
      const ok = el.querySelector('#okCont');
      ok.classList.add('on');
      const r = rectIn(ok);
      annotate(t('annSuccess'), r.cx, r.y - 40);
      return;
    }
    // "Unsure" (judgeSpokenContinuation): no verdict on shaky evidence, the choices instead.
    await wait(900);
    wave(bar, false);
    bar.classList.add('off2');
    rest.innerHTML = '<span class="tail"></span>';
    openContChoices(t('unsure'));
  }
  function openContChoices(note) {
    const el = screens.cont;
    el.querySelector('#speak').classList.add('off');
    el.querySelector('#contNote').textContent = note || '';
    el.querySelector('#contNote').hidden = !note;
    el.querySelector('#contCards').classList.remove('off');
  }
  async function chooseCont(i) {
    const el = screens.cont,
      card = el.querySelector(`[data-card="${i}"]`);
    if (i !== CONT.answer) {
      card.classList.add('wrong');
      const r = rectIn(card);
      annotate(t('annHaptic'), r.cx, r.y - 40);
      await wait(380);
      card.classList.remove('wrong');
      card.classList.add('spent');
      return;
    }
    card.classList.add('right');
    el.querySelectorAll('.vcard').forEach((c) => c !== card && c.classList.add('away'));
    await wait(420);
    el.querySelector('#contCards').classList.add('off');
    el.querySelector('#contRest').innerHTML =
      `<span class="w ink anim-ink">${CONT.rest.map(esc).join(' ')}</span> ${marker(7)}`;
    const ok = el.querySelector('#okCont');
    ok.classList.add('on');
    const r = rectIn(ok);
    annotate(t('annSuccess'), r.cx, r.y - 40);
  }

  // 5 · step 4, which verse comes next (after verse 4)
  const WHICH = D.whichVerse.find((w) => w.verse === 5);
  function renderWhich() {
    mount(
      'which',
      `${chrome('close', t('s4'), dotsHtml(3, 6))}<div class="col" style="padding-bottom:330px"><p class="prompt">${WHICH.after ? t('whichPrompt') : t('whichFirst')}</p><div class="mid">
      <p class="shown-v" lang="ar">${verseText(WHICH.after)} ${marker(WHICH.after)}</p><div class="qmark" aria-hidden="true"><svg viewBox="-8 -8 16 16"><path d="${starPath(0, 0, 7)}"/></svg></div><p class="next-v" lang="ar" id="nextV"></p></div></div>
      <div class="cards" id="whichCards">${WHICH.choices.map((v, i) => `<button class="vcard glass thick" data-which="${i}" lang="ar">${esc(verseText(v))}</button>`).join('')}</div>
      <div class="ok-mark glass thick" id="okWhich">${I.check}<span class="oc">${t('right')}</span></div>`,
      'ex',
    );
  }
  async function chooseWhich(i) {
    const el = screens.which,
      card = el.querySelector(`[data-which="${i}"]`);
    if (i !== WHICH.answer) {
      card.classList.add('wrong');
      const r = rectIn(card);
      annotate(t('annHaptic'), r.cx, r.y - 40);
      await wait(380);
      card.classList.remove('wrong');
      card.classList.add('spent');
      return;
    }
    card.classList.add('right');
    el.querySelectorAll('.vcard').forEach((c) => c !== card && c.classList.add('away'));
    await wait(380);
    const target = el.querySelector('#nextV');
    target.innerHTML = `<span class="w" style="visibility:hidden">${esc(verseText(WHICH.verse))}</span>`;
    const a = rectIn(card),
      b = rectIn(target.firstChild);
    card.style.transition = 'transform .5s var(--ease-drawer), opacity .3s .35s';
    if (!S.reduced) card.style.transform = `translate(${b.cx - a.cx}px, ${b.cy - a.cy}px)`;
    card.style.opacity = '0';
    await wait(430);
    target.innerHTML = `<span class="w ink anim-ink">${esc(verseText(WHICH.verse))}</span> <span class="vn" style="animation:fadeIn .5s .2s both">۝${arNum(WHICH.verse)}</span>`;
    const ok = el.querySelector('#okWhich');
    ok.classList.add('on');
    const r = rectIn(ok);
    annotate(t('annSuccess'), r.cx, r.y - 40);
  }

  // ------------------------------------------------------------------ 6 · the recital by heart
  const R = D.recital;
  const FLAT = W.flat();
  const VERSE_OF = W.flatMap((ws, v) => ws.map(() => v));
  const LAST_OF_VERSE = W.map((ws, v) => W.slice(0, v + 1).flat().length - 1);
  // When each word changed mark, and when the awaited word's hint changed (from the real frames).
  const markEvents = FLAT.map(() => []);
  const hintEvents = FLAT.map(() => []);
  {
    let prev = FLAT.map(() => 'hidden');
    for (const f of R.frames) {
      f.marks.forEach((m, i) => {
        if (m !== prev[i]) markEvents[i].push({ at: f.at, mark: m });
      });
      if (f.next < FLAT.length && f.hint > 0) {
        const ev = hintEvents[f.next];
        if (!ev.length || ev[ev.length - 1].hint !== f.hint) ev.push({ at: f.at, hint: f.hint });
      }
      prev = f.marks;
    }
  }
  const FIRST_AT = R.frames[0].at;
  const END_AT = R.end + 300;
  const CARD_AT = END_AT + 700,
    DROP_AT = CARD_AT + 650,
    DROP_MS = 620;
  function markAt(i, now) {
    let m = { mark: 'hidden', at: -Infinity };
    for (const e of markEvents[i]) if (e.at <= now) m = e;
    return m;
  }
  function hintAt(i, now) {
    let h = { hint: 0, at: -Infinity };
    for (const e of hintEvents[i]) if (e.at <= now) h = e;
    return h;
  }
  function frameAt(now) {
    let f = null;
    for (const x of R.frames) if (x.at <= now) f = x;
    return f;
  }

  function renderRecite() {
    let i = 0;
    const page = W.map(
      (ws, v) =>
        ws
          .map(
            (w) => `<span class="w" data-i="${i++}"><span class="pillbg"></span>${esc(w)}</span>`,
          )
          .join(' ') + ` <span class="vn" data-v="${v}">۝${arNum(v + 1)}</span>`,
    ).join(' ');
    const s = R.summary;
    const review = s.toReview
      .map((k) => {
        const helped = markEvents[k].some((e) => e.mark === 'helped');
        const v = VERSE_OF[k],
          ws = W[v],
          first = W.slice(0, v).flat().length,
          at = k - first;
        const ctx = ws.map((w, j) => (j === at ? `<b>${esc(w)}</b>` : esc(w))).join(' ');
        return `<div class="rv"><span class="rw ${helped ? 'help' : 'corr'}" lang="ar">${esc(FLAT[k])}</span><span class="rc" lang="ar">${ctx}</span><span class="why">${helped ? t('whyHelped') : t('whyCorrected')}</span></div>`;
      })
      .join('');
    const pct = Math.round(s.score * 100);
    mount(
      'recite',
      `
      <div class="top"><button class="round glass" data-act="close" aria-label="${t('close')}">${I.close}</button><div class="tpill glass"><span class="oc-block"><span class="t1">${surahName(1)}</span><span class="t2">${t('byHeart')}</span></span></div><span class="spacer"></span></div>
      <div class="counter glass" id="counter" hidden><b>0</b><small>/${num(FLAT.length)}</small></div>
      <div class="col" id="recCol" style="overflow:hidden"><div id="recMove" style="transition:transform .6s var(--ease-out)">${cartouche(FATIHA_AR)}<p class="cart-sub">${t('pathOf', { name: surahName(1) })}</p><p class="page" lang="ar" id="recPage">${page}</p></div></div>
      <div class="invite" id="invite">${t('invite')}<small>${t('inviteSub')}</small></div>
      <div class="start-mic" id="startMic"><button class="btn primary" data-act="begin">${I.mic}${t('begin')}</button></div>
      ${vbarHtml('recBar')}
      <div class="drop" id="drop">${I.drop}</div>
      <div class="endcard glass thick" id="endCard">
        <div class="e-head"><div class="e-ring"><svg viewBox="0 0 84 84"><circle class="tr" cx="42" cy="42" r="38"/><circle class="pr" cx="42" cy="42" r="38" id="eRing"/></svg><span class="pct"><span class="oc pctin" data-oc-text="${num(pct)}"><span>${num(pct)}</span><small>${S.lang === 'ar' ? '٪' : '%'}</small></span></span></div>
          <div><div class="e-ttl">${t('endTitle', { name: surahName(1) })}</div><div class="e-sub">${t('endSub', { n: num(s.recited), total: num(s.total) })}</div></div></div>
        <div class="e-sec">${t('toReview')}</div>${review}
        <div class="water" id="water"><span class="wd">${I.drop}<i class="ring2"></i></span><span>${t('watered')}</span></div>
        <div class="e-btns"><button class="btn primary">${t('reviewThese', { n: num(s.toReview.length) })}</button><button class="btn glassy">${t('again')}</button></div>
      </div>`,
      '',
    );
    pageCache = null;
  }
  let pageCache = null;
  /** The rose fill of a red word wraps the word's own ink (marks included), with the same room above and below. */
  const PILL_ROOM = 6;
  const inkCache = new Map();
  function fitPill(w, i) {
    if (!inkCache.has(i)) inkCache.set(i, inkOf(w, FLAT[i]));
    const k = inkCache.get(i);
    const pill = w.querySelector('.pillbg');
    const fix = OPTICAL[`p|${FLAT[i]}`] || 0;
    pill.style.top = `${(k.top - PILL_ROOM - fix).toFixed(2)}px`;
    pill.style.bottom = `${(w.offsetHeight - k.bottom - PILL_ROOM + fix).toFixed(2)}px`;
  }
  const shown = new Set();
  function drawRecital(now) {
    const el = screens.recite;
    if (!el) return;
    if (!pageCache)
      pageCache = {
        words: [...el.querySelectorAll('#recPage .w')],
        marks: [...el.querySelectorAll('#recPage .vn')],
      };
    const started = now >= 0;
    el.querySelector('#startMic').classList.toggle('off', started);
    el.querySelector('#counter').hidden = !started;
    const bar = el.querySelector('#recBar');
    bar.classList.toggle('off2', !started || now >= END_AT);
    el.querySelector('#invite').classList.toggle('away', now >= FIRST_AT + 200);
    let revealed = 0,
      redWord = null,
      hinting = false,
      nib = null;
    pageCache.words.forEach((w, i) => {
      const m = markAt(i, now),
        h = hintAt(i, now);
      const firstShown = markEvents[i].find((e) => e.mark !== 'hidden');
      w.className = 'w';
      w.style.cssText = '';
      if (m.mark === 'hidden') {
        if (h.hint === 1) {
          // firstLetterShare (domain): the word is whole, only its start shows; the mask ends 10 % later.
          w.classList.add('hint1', 'ink');
          const share = D.shares[i];
          const k = easeOut((now - h.at) / 600);
          w.style.cssText = `--p:${(share * 100 + 10) / 130};opacity:${0.7 * k}`;
          hinting = true;
        } else if (h.hint === 2) {
          w.classList.add('hint2');
          w.style.opacity = String(0.3 * easeOut((now - h.at) / 700));
          hinting = true;
        }
        return;
      }
      revealed += m.mark === 'red' ? 0 : 1;
      const since = firstShown ? firstShown.at : m.at;
      const p = S.reduced ? 1 : easeOut((now - since) / 460);
      w.classList.add('on', 'ink');
      w.style.setProperty('--p', p);
      if (S.reduced) w.style.opacity = String(clamp01((now - since) / 180));
      if (p > 0 && p < 1) nib = { w, p };
      if (m.mark === 'red') {
        w.classList.add('red');
        redWord = FLAT[i];
      }
      if (m.mark === 'helped') w.classList.add('helped');
      if (m.mark === 'corrected') {
        // The red is washed into ink by a ring of water.
        const k = clamp01((now - m.at) / 520);
        w.style.color = `color-mix(in srgb, var(--red-ink) ${Math.round((1 - easeOut(k)) * 100)}%, var(--ink))`;
        const pill = w.querySelector('.pillbg');
        fitPill(w, i);
        pill.style.opacity = String(1 - easeOut(k));
        pill.style.transform = `scale(${1 + 0.06 * k})`;
        let ring = w.querySelector('.wash');
        if (!S.reduced && k < 1) {
          if (!ring) {
            ring = document.createElement('i');
            ring.className = 'wash';
            w.appendChild(ring);
          }
          const kr = clamp01((now - m.at) / 760);
          ring.style.transform = `scale(${1 + easeOut(kr) * 7})`;
          ring.style.opacity = String(0.6 * (1 - kr));
        } else if (ring) ring.remove();
      }
      if (m.mark === 'red') {
        const k = easeOut((now - m.at) / 300);
        const pill = w.querySelector('.pillbg');
        fitPill(w, i);
        pill.style.opacity = String(k);
        pill.style.transform = `scale(${0.9 + 0.1 * k})`;
        // A small nudge, on the frame of the haptic (the owner's "impact light").
        const dt = now - m.at;
        if (!S.reduced && dt < 220)
          w.style.transform = `translateX(${Math.sin((dt / 220) * Math.PI * 3) * 2.5 * (1 - dt / 220)}px)`;
      }
    });
    pageCache.marks.forEach((vn, v) => {
      const m = markAt(LAST_OF_VERSE[v], now);
      const on = m.mark !== 'hidden' && m.mark !== 'red';
      const evs = markEvents[LAST_OF_VERSE[v]].filter(
        (e) => e.mark !== 'hidden' && e.mark !== 'red',
      );
      vn.className = 'vn' + (on ? ' on' : '');
      if (on && evs[0]) {
        const k = easeOut((now - evs[0].at - 120) / 500);
        vn.style.opacity = String(k);
        vn.style.transform = `scale(${0.6 + 0.4 * k})`;
        vn.style.display = 'inline-block';
      } else vn.style.cssText = '';
    });
    // The nib's glint, at the edge the qalam is writing (right to left).
    let nibEl = el.querySelector('#recPage .nib');
    if (nib && !S.reduced) {
      if (!nibEl) {
        nibEl = document.createElement('span');
        nibEl.className = 'nib';
        el.querySelector('#recPage').appendChild(nibEl);
      }
      const w = nib.w;
      nibEl.style.left = `${w.offsetLeft + w.offsetWidth * (1 - nib.p) - 5}px`;
      nibEl.style.top = `${w.offsetTop + w.offsetHeight * 0.18}px`;
      nibEl.style.height = `${w.offsetHeight * 0.64}px`;
      nibEl.style.opacity = String(Math.sin(nib.p * Math.PI) * 0.9);
    } else if (nibEl) nibEl.remove();
    el.querySelector('#counter b').textContent = num(revealed);
    // The bar: what the reader is told.
    const f = frameAt(now);
    const v2 = bar.querySelector('.v2');
    v2.classList.toggle('redline', !!redWord);
    if (redWord)
      v2.innerHTML = `<span>${t('sayAgain')}</span><span class="q" lang="ar">${esc(redWord)}</span>`;
    else if (hinting) v2.textContent = t('takeTime');
    else {
      const recent = R.frames
        .filter((x) => x.heard && x.at <= now && x.at > now - 2400)
        .flatMap((x) => x.heard);
      v2.innerHTML = recent.length
        ? `<span class="heard" lang="ar">${esc(recent.slice(-4).join(' '))}</span>`
        : '';
    }
    // Voice level: high just after a word is heard, breathing otherwise (deterministic in `now`).
    const lastHeard = R.frames.filter((x) => x.heard && x.at <= now).pop();
    const level = lastHeard ? Math.max(0, 1 - (now - lastHeard.at) / 520) : 0;
    bar.querySelectorAll('.wave i').forEach((b, k) => {
      b.style.height = `${5 + (level * 0.85 + 0.12) * 24 * Math.abs(Math.sin(now / 130 + k * 1.7))}px`;
    });
    // Keep the line being written above the bar.
    const nextI = f ? Math.min(f.next, FLAT.length - 1) : 0;
    const target = pageCache.words[nextI];
    const page = el.querySelector('#recPage');
    const y = page.offsetTop + target.offsetTop;
    const room = 852 - 118 - 210;
    el.querySelector('#recMove').style.transform = `translateY(${-Math.max(0, y - room)}px)`;
    // The end: the drop leaves the last medallion, the card rises, the garden is watered.
    const card = el.querySelector('#endCard');
    card.classList.toggle('on', now >= CARD_AT);
    el.querySelector('#eRing').style.strokeDashoffset =
      now >= CARD_AT ? String(238.8 * (1 - R.summary.score)) : '238.8';
    const drop = el.querySelector('#drop');
    if (now >= DROP_AT && now < DROP_AT + DROP_MS && !S.reduced) {
      const a = rectIn(pageCache.marks[pageCache.marks.length - 1]),
        b = rectIn(el.querySelector('#water .wd'));
      const k = clamp01((now - DROP_AT) / DROP_MS),
        g = k * k; // gravity
      drop.style.opacity = '1';
      drop.style.left = `${a.cx + (b.cx - a.cx) * k}px`;
      drop.style.top = `${a.cy + (b.cy - a.cy) * g}px`;
      drop.style.transform = `scale(${0.6 + 0.4 * Math.min(1, k * 3)}, ${1 + 0.35 * g})`;
    } else drop.style.opacity = '0';
    el.querySelector('#water').classList.toggle(
      'hit',
      now >= DROP_AT + DROP_MS && now < DROP_AT + DROP_MS + 900,
    );
    // Labels, once per crossing.
    for (const fr of R.frames)
      if (fr.cue === 'mistake')
        crossOnce(`m${fr.at}`, fr.at, now, () => {
          const k = fr.marks.indexOf('red');
          const r = rectIn(pageCache.words[k]);
          annotate(t('annHaptic'), r.cx, r.y - 42);
        });
    crossOnce('drop', DROP_AT + DROP_MS, now, () => {
      const r = rectIn(el.querySelector('#water'));
      annotate(t('annDrop'), r.cx, r.y - 40);
    });
    crossOnce('end', CARD_AT, now, () => {
      const r = rectIn(card);
      annotate(t('annSuccess'), r.cx, r.y - 40);
    });
    lastNow = now;
  }
  let lastNow = -Infinity;
  function crossOnce(key, at, now, fn) {
    if (lastNow < at && now >= at && now - at < 400) {
      if (!shown.has(key)) {
        shown.add(key);
        fn();
      }
    }
    if (now < at) shown.delete(key);
  }

  // the clock of the recital
  const clock = { t: -1000, playing: false, last: 0 };
  function tick(ts) {
    if (clock.playing) {
      clock.t += Math.min(64, ts - (clock.last || ts));
      if (clock.t > CARD_AT + 4000) clock.playing = false;
    }
    clock.last = ts;
    if (current === 'recite') drawRecital(clock.t);
    document.getElementById('scrub').value = String(Math.round(clock.t));
    document.getElementById('clock').textContent =
      clock.t < 0
        ? 'avant le début'
        : `${(clock.t / 1000).toFixed(1)} s${clock.playing ? '' : ' (pause)'}`;
    document.getElementById('playBtn').textContent = clock.playing ? 'Pause' : 'Lecture';
    requestAnimationFrame(tick);
  }

  // ------------------------------------------------------------------ wiring
  function renderAll() {
    phone.setAttribute('dir', S.lang === 'ar' ? 'rtl' : 'ltr');
    phone.setAttribute('lang', S.lang);
    renderPick();
    renderPath();
    renderRead();
    renderGap();
    renderCont();
    renderWhich();
    renderRecite();
    if (current) screens[current].classList.remove('off-next', 'off-prev', 'gone');
  }
  const PROF = {
    /** Slows the short exercise transitions, to photograph them on a slow machine. */
    slow: 1,
    async go(name) {
      if (name === 'end') {
        await PROF.go('recite');
        PROF.seek(CARD_AT + 2600);
        return;
      }
      if (name === 'cont-unsure') {
        renderCont();
        show('cont');
        await wait(500);
        speakCont('unsure');
        return;
      }
      if (name === 'gap') {
        gapAt = 0;
        renderGap();
      }
      if (name === 'cont') renderCont();
      if (name === 'which') renderWhich();
      if (name === 'recite') {
        clock.playing = false;
        clock.t = -1000;
        shown.clear();
      }
      show(name);
      document
        .querySelectorAll('#flows button')
        .forEach((b) => b.classList.toggle('is-on', b.dataset.go === name));
    },
    seek(ms) {
      clock.playing = false;
      clock.t = ms;
      lastNow = ms;
      if (current === 'recite') drawRecital(ms);
    },
    play(from) {
      if (from !== undefined) clock.t = from;
      lastNow = clock.t;
      clock.playing = true;
    },
    pause() {
      clock.playing = false;
    },
    chooseGap,
    chooseCont,
    chooseWhich,
    speakCont,
    openContChoices,
    set(key, value) {
      S[key] = value;
      apply();
    },
    get state() {
      return { ...S, current, t: clock.t, CARD_AT, END_AT, gapAt };
    },
  };
  window.PROF = PROF;
  function apply() {
    phone.dataset.theme = S.theme;
    phone.classList.toggle('reduced', S.reduced);
    phone.classList.toggle('no-labels', !S.labels);
    renderAll();
  }
  host.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'open-path') PROF.go('path');
    else if (act === 'open-which') PROF.go('which');
    else if (act === 'open-gap') PROF.go('gap');
    else if (act === 'back' || act === 'close') show(current === 'path' ? 'pick' : 'path', 'back');
    else if (act === 'speak') speakCont('right');
    else if (act === 'cont-choose') openContChoices('');
    else if (act === 'begin') PROF.play(0);
    else if (b.dataset.chip) chooseGap(+b.dataset.chip);
    else if (b.dataset.card) chooseCont(+b.dataset.card);
    else if (b.dataset.which) chooseWhich(+b.dataset.which);
    else if (b.classList.contains('row')) PROF.go('path');
  });
  document.getElementById('flows').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) PROF.go(b.dataset.go);
  });
  document.getElementById('playBtn').addEventListener('click', () => {
    if (current !== 'recite') PROF.go('recite');
    if (clock.playing) PROF.pause();
    else PROF.play(clock.t < 0 ? 0 : clock.t);
  });
  document.querySelectorAll('[data-seek]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (current !== 'recite') await PROF.go('recite');
      PROF.seek(+b.dataset.seek);
    }),
  );
  document.getElementById('scrub').addEventListener('input', (e) => {
    if (current !== 'recite') PROF.go('recite');
    PROF.seek(+e.target.value);
  });
  const chipGroup = (id, key) =>
    document.getElementById(id).addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      document
        .querySelectorAll(`#${id} button`)
        .forEach((x) => x.classList.toggle('is-on', x === b));
      PROF.set(key, b.dataset[key]);
    });
  chipGroup('themeChips', 'theme');
  chipGroup('langChips', 'lang');
  chipGroup('genderChips', 'gender');
  document
    .getElementById('optLabels')
    .addEventListener('change', (e) => PROF.set('labels', e.target.checked));
  document
    .getElementById('optReduced')
    .addEventListener('change', (e) => PROF.set('reduced', e.target.checked));
  document
    .getElementById('optTransp')
    .addEventListener('change', (e) => phone.classList.toggle('reduced-tr', e.target.checked));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    S.reduced = true;
    document.getElementById('optReduced').checked = true;
  }
  document.getElementById('scrub').max = String(CARD_AT + 4000);

  apply();
  document.fonts.ready.then(() => {
    // Centring on the ink needs the real fonts: draw again once they are there.
    inkCache.clear();
    apply();
    show('pick');
    requestAnimationFrame(tick);
  });
})();
