/*
 * Jannatuk — account mockup: every state of sign-up, sign-in, forgotten password, first name and
 * gender, in French and Arabic, day and night. `?s=<state>&theme=day|night&lang=fr|ar&shot=1`
 * opens one state alone (the captures); without `shot`, the board on the left lists them all and
 * the buttons of the phone walk the whole path.
 */
(function () {
  'use strict';

  // ------------------------------------------------------------------ words
  const WORDS = {
    fr: {
      choiceTitle: 'Ton jardin est prêt.',
      choiceLead: 'Crée un compte pour le retrouver sur tous tes appareils.',
      apple: 'Continuer avec Apple',
      google: 'Continuer avec Google',
      email: 'Continuer avec un e-mail',
      have: 'Déjà un compte ?',
      signIn: 'Se connecter',
      later: 'Plus tard',
      segUp: 'S’inscrire',
      segIn: 'Se connecter',
      upTitle: 'Crée ton compte',
      upLead: 'Avec ton e-mail et un mot de passe.',
      emailLabel: 'Adresse e-mail',
      emailPh: 'nom@exemple.com',
      emailValue: 'omar@exemple.com',
      pwLabel: 'Mot de passe',
      pwPh: '8 caractères au moins',
      pwHint: '8 caractères au moins, avec un chiffre ou un symbole.',
      weak: 'Trop faible',
      ok: 'Correct',
      strong: 'Solide',
      upCta: 'Créer mon compte',
      upLoading: 'Création du compte…',
      inTitle: 'Te revoilà.',
      inLead: 'Connecte-toi pour retrouver ton jardin et tes proches.',
      forgot: 'Mot de passe oublié ?',
      inCta: 'Se connecter',
      inLoading: 'Connexion…',
      errUsed: 'Cette adresse a déjà un compte.',
      errUsedAct: 'Se connecter avec cette adresse',
      errWeak: 'Trop court : 8 caractères au moins, avec un chiffre ou un symbole.',
      errWrong: 'L’e-mail ou le mot de passe ne correspond pas.',
      netTitle: 'Pas de connexion à Internet',
      netText: 'Ce que tu as tapé est gardé. Réessaie quand le réseau revient.',
      retry: 'Réessayer',
      appleLoading: 'Connexion…',
      forgotTitle: 'Mot de passe oublié',
      forgotLead: 'Indique ton e-mail : on t’envoie un lien pour choisir un nouveau mot de passe.',
      forgotCta: 'Envoyer le lien',
      forgotLoading: 'Envoi du lien…',
      boxTitle: 'Vérifie ta boîte',
      boxLead:
        'Un lien part vers <b>omar@exemple.com</b>. Ouvre-le sur ce téléphone : Jannatuk s’ouvrira pour choisir ton nouveau mot de passe.',
      boxOpen: 'Ouvrir Mail',
      boxResend: 'Renvoyer le lien dans 0:45',
      boxSmall: 'Rien reçu ? Regarde dans les indésirables.',
      newTitle: 'Nouveau mot de passe',
      newLead: 'Pour <b>omar@exemple.com</b>.',
      newLabel: 'Nouveau mot de passe',
      save: 'Enregistrer',
      expTitle: 'Ce lien a expiré',
      expLead: 'Un lien reste valable une heure et ne sert qu’une fois. Demande-en un nouveau.',
      expCta: 'Recevoir un nouveau lien',
      expBack: 'Retour à la connexion',
      profileTitle: 'Ce que verront tes proches',
      profileLead: 'Voici ce que verront tes proches. Ton pseudo leur sert à te trouver.',
      nameLabel: 'Prénom',
      handleLabel: 'Pseudo',
      handleRules:
        'Tes proches te trouvent avec lui. 3 à 20 caractères : a à z, 0 à 9, « . » ou « _ », et d’abord une lettre.',
      checking: 'Vérification…',
      free: (h) => `<bdi>@${h}</bdi> est libre.`,
      taken: (h) => `<bdi>@${h}</bdi> est déjà pris. Ceux-ci sont libres :`,
      invalid: 'Le tiret « - » n’est pas permis. Seulement a à z, 0 à 9, « . » ou « _ ».',
      short: 'Encore un caractère : 3 au moins.',
      nameValue: 'Omar',
      initial: 'O',
      previewSub: 'Nouveau jardin',
      next: 'Continuer',
      genderTitle: 'Pour s’adresser à toi correctement',
      genderLead:
        'Tu es un homme ou une femme ? C’est facultatif, et tu pourras le changer dans les réglages. Tes proches le voient aussi.',
      genderExample: 'Par exemple : <q>Tu t’es arrêté</q> ou <q>Tu t’es arrêtée</q>.',
      male: 'Un homme',
      female: 'Une femme',
      unspecified: 'Préférer ne pas dire',
      saved: 'Ton jardin est sauvegardé',
      back: 'Retour',
      show: 'Afficher le mot de passe',
      passwords: 'Mots de passe',
      strongPw: 'Mot de passe fort',
      kbNext: 'suivant',
      kbDone: 'OK',
      kbSpace: 'espace',
    },
    ar: {
      choiceTitle: 'حديقتك جاهزة.',
      choiceLead: 'حساب واحد يحفظها لك على كل أجهزتك.',
      apple: 'المتابعة باستخدام Apple',
      google: 'المتابعة باستخدام Google',
      email: 'المتابعة بالبريد الإلكتروني',
      have: 'لديك حساب؟',
      signIn: 'تسجيل الدخول',
      later: 'لاحقًا',
      segUp: 'حساب جديد',
      segIn: 'تسجيل الدخول',
      upTitle: 'إنشاء حسابك',
      upLead: 'ببريدك الإلكتروني وكلمة مرور.',
      emailLabel: 'البريد الإلكتروني',
      emailPh: 'name@example.com',
      emailValue: 'omar@exemple.com',
      pwLabel: 'كلمة المرور',
      pwPh: '8 أحرف على الأقل',
      pwHint: '8 أحرف على الأقل، مع رقم أو رمز.',
      weak: 'ضعيفة جدًا',
      ok: 'مقبولة',
      strong: 'قوية',
      upCta: 'إنشاء الحساب',
      upLoading: 'جارٍ إنشاء الحساب…',
      inTitle: 'أهلًا بعودتك.',
      inLead: 'تسجيل الدخول يعيد إليك حديقتك وأحبّتك.',
      forgot: 'نسيت كلمة المرور؟',
      inCta: 'تسجيل الدخول',
      inLoading: 'جارٍ تسجيل الدخول…',
      errUsed: 'لهذا البريد حساب بالفعل.',
      errUsedAct: 'تسجيل الدخول بهذا البريد',
      errWeak: 'قصيرة جدًا: 8 أحرف على الأقل، مع رقم أو رمز.',
      errWrong: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
      netTitle: 'لا يوجد اتصال بالإنترنت',
      netText: 'ما كتبته محفوظ. يمكن إعادة المحاولة عند عودة الشبكة.',
      retry: 'إعادة المحاولة',
      appleLoading: 'جارٍ تسجيل الدخول…',
      forgotTitle: 'نسيت كلمة المرور',
      forgotLead: 'نرسل إلى بريدك رابطًا لاختيار كلمة مرور جديدة.',
      forgotCta: 'إرسال الرابط',
      forgotLoading: 'جارٍ إرسال الرابط…',
      boxTitle: 'الرابط في بريدك',
      boxLead:
        'أرسلنا رابطًا إلى <b dir="ltr">omar@exemple.com</b>. عند فتحه على هذا الهاتف، يفتح جنتك لاختيار كلمة مرور جديدة.',
      boxOpen: 'فتح البريد',
      boxResend: 'إعادة الإرسال بعد 0:45',
      boxSmall: 'لم يصل شيء؟ قد يكون في البريد غير المرغوب فيه.',
      newTitle: 'كلمة مرور جديدة',
      newLead: 'للحساب <b dir="ltr">omar@exemple.com</b>.',
      newLabel: 'كلمة المرور الجديدة',
      save: 'حفظ',
      expTitle: 'انتهت صلاحية الرابط',
      expLead: 'يبقى الرابط صالحًا ساعة واحدة، ولمرة واحدة. يمكن طلب رابط جديد.',
      expCta: 'طلب رابط جديد',
      expBack: 'العودة إلى تسجيل الدخول',
      profileTitle: 'ما يراه أحبّتك',
      profileLead: 'هذا ما يراه أحبّتك. باسم المستخدم يجدونك.',
      nameLabel: 'الاسم',
      handleLabel: 'اسم المستخدم',
      handleRules:
        'به يجدك أحبّتك. من 3 إلى 20 حرفًا، أولها حرف: <bdi dir="ltr">a-z</bdi> و<bdi dir="ltr">0-9</bdi> والنقطة والشرطة السفلية.',
      checking: 'جارٍ التحقق…',
      free: (h) => `<bdi dir="ltr">@${h}</bdi> متاح.`,
      taken: (h) => `<bdi dir="ltr">@${h}</bdi> مأخوذ. هذه متاحة:`,
      invalid:
        'الشرطة «-» غير مسموحة. المسموح: <bdi dir="ltr">a-z</bdi> و<bdi dir="ltr">0-9</bdi> والنقطة والشرطة السفلية.',
      short: 'حرف واحد بعد: 3 أحرف على الأقل.',
      nameValue: 'عمر',
      initial: 'ع',
      previewSub: 'حديقة جديدة',
      next: 'متابعة',
      genderTitle: 'ليخاطبك التطبيق بالصيغة الصحيحة',
      genderLead: 'هل أنت رجل أم امرأة؟ هذا اختياري، ويمكنك تغييره من الإعدادات. يراه أحبّتك أيضًا.',
      genderExample: 'مثلًا: <q>توقّفتَ</q> أو <q>توقّفتِ</q>.',
      male: 'رجل',
      female: 'امرأة',
      unspecified: 'أفضّل ألّا أقول',
      saved: 'حُفظت حديقتك',
      back: 'رجوع',
      show: 'إظهار كلمة المرور',
      passwords: 'كلمات السر',
      strongPw: 'كلمة سر قوية',
      kbNext: 'التالي',
      kbDone: 'تم',
      kbSpace: 'مسافة',
    },
  };

  // ------------------------------------------------------------------ icons
  const STAR = (r) => {
    const H = Math.SQRT1_2 / Math.cos(Math.PI / 8);
    let p = '';
    for (let i = 0; i < 16; i++) {
      const l = i % 2 ? r * H : r,
        a = (i * Math.PI) / 8 - Math.PI / 2;
      p += (i ? 'L' : 'M') + (Math.cos(a) * l).toFixed(2) + ' ' + (Math.sin(a) * l).toFixed(2);
    }
    return p + 'Z';
  };
  const INSIDE = (r) => {
    const H = Math.SQRT1_2 / Math.cos(Math.PI / 8),
      I = Math.SQRT2 - 1;
    const at = (l, a) => `${(Math.cos(a) * l).toFixed(2)} ${(Math.sin(a) * l).toFixed(2)}`;
    let p = '';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2,
        h = at(r * I, a);
      p += `M${at(r * H, a - Math.PI / 8)}L${h}L${at(r * H, a + Math.PI / 8)}M${at(r, a)}L${h}`;
    }
    return p;
  };
  const I = {
    back: '<svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>',
    apple:
      '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.9-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.8ZM14.1 5.8c.6-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.1 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4Z"/></svg>',
    google:
      '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6Z"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    alert:
      '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.4v.1"/></svg>',
    wifiOff:
      '<svg viewBox="0 0 24 24"><path d="M2 8.8a15 15 0 0 1 20 0M5.3 12.2a10 10 0 0 1 13.4 0M8.6 15.6a5 5 0 0 1 6.8 0"/><circle cx="12" cy="19" r="1" fill="currentColor"/><path d="M3 3l18 18"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    key: '<svg viewBox="0 0 24 24"><circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2"/></svg>',
    globe:
      '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
    shift:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 4 4 12h4.5v7h7v-7H20Z"/></svg>',
    del: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M8.5 5H20a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H8.5L2.5 12Z"/><path d="m11 9 6 6M17 9l-6 6"/></svg>',
  };
  const SPIN =
    '<svg class="spin" viewBox="-12 -12 24 24" aria-hidden="true">' +
    Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return `<line x1="${(Math.sin(a) * 5).toFixed(2)}" y1="${(-Math.cos(a) * 5).toFixed(2)}" x2="${(Math.sin(a) * 9).toFixed(2)}" y2="${(-Math.cos(a) * 9).toFixed(2)}" opacity="${(1 - i * 0.11).toFixed(2)}"/>`;
    }).join('') +
    '</svg>';
  const SEED =
    '<svg viewBox="-9 -19 18 22"><path d="M0 2V-8" stroke="#4E8A3A" stroke-width="1.6" stroke-linecap="round" fill="none"/><path d="M0-7C-1-12-6-13-8-12-7-9-3-7 0-7Z" fill="#6FAE4A"/><path d="M0-9C1-15 6-17 8-16 7-12 3-9 0-9Z" fill="#82C057"/></svg>';
  const ENVELOPE = (gold) => `<svg viewBox="18 16 96 96" aria-hidden="true">
    <rect x="28" y="40" width="76" height="54" rx="9" fill="var(--panel)" stroke="var(--action-tint)" stroke-width="2"/>
    <path d="M31 44 66 70 101 44" fill="none" stroke="var(--action-tint)" stroke-width="2" stroke-linejoin="round"/>
    <path d="M31 91 56 66M101 91 76 66" fill="none" stroke="var(--action-tint)" stroke-width="1.4" opacity=".45"/>
    <g transform="translate(66 70)"><path d="${STAR(13)}" fill="${gold}"/><path d="${INSIDE(13)}" fill="none" stroke="#fff" stroke-width=".9" opacity=".55"/></g></svg>`;
  const MINI_GARDEN =
    '<svg class="mini" viewBox="0 0 46 28" aria-hidden="true"><path d="M23 2 44 14 23 26 2 14Z" fill="#C49A6C" stroke="#EADFC9" stroke-width="1.4" stroke-linejoin="round"/><circle cx="23" cy="14" r="5" fill="rgba(255,214,130,.55)"/><circle cx="23" cy="14" r="1.6" fill="#82C057"/></svg>';

  // ------------------------------------------------------------------ pieces
  let L = 'fr',
    T = WORDS.fr;
  const btn = (cls, label, go, icon = '', extra = '') =>
    `<button class="btn ${cls}"${go ? ` data-go="${go}"` : ''}${extra}>${icon}<span>${label}</span></button>`;
  const loading = (cls, label) =>
    `<button class="btn ${cls} loading" aria-busy="true">${SPIN}<span>${label}</span></button>`;
  const back = (go) =>
    `<button class="round back" data-go="${go}" data-back aria-label="${T.back}">${I.back}</button>`;
  const seg = (on, dim) =>
    `<div class="seg${dim ? ' dim' : ''}" role="tablist"><button role="tab" class="${on === 'up' ? 'on' : ''}" data-go="up">${T.segUp}</button><button role="tab" class="${on === 'in' ? 'on' : ''}" data-go="in">${T.segIn}</button></div>`;
  const msg = (text, act) =>
    `<div class="msg" role="alert">${I.alert}<div>${text}${act ? `<button class="act link" data-go="${act[1]}">${act[0]}</button>` : ''}</div></div>`;
  /** One field: its label above, the box (value or placeholder), an optional eye and message. */
  function field({
    label,
    value = '',
    ph = '',
    kind = 'text',
    focus = false,
    err = false,
    dim = false,
    message = '',
  }) {
    const isPw = kind === 'pw';
    const dir = kind === 'name' && L === 'ar' ? 'rtl' : 'ltr';
    let shown = value
      ? isPw
        ? `<span class="dots">${'•'.repeat(12)}</span>`
        : value
      : `<span class="ph">${ph}</span>`;
    if (focus) shown += '<i class="caret"></i>';
    const eye = isPw ? `<button class="eye" aria-label="${T.show}">${I.eye}</button>` : '';
    return `<label class="field"><span>${label}</span><div class="box${focus ? ' focus' : ''}${err ? ' err' : ''}${dim ? ' dim' : ''}"><span class="val ${dir}">${shown}</span>${eye}</div>${message}</label>`;
  }
  const meter = (level) =>
    `<div class="meter" data-level="${level}"><i></i><i></i><i></i><b>${[T.weak, T.ok, T.strong][level - 1]}</b></div>`;
  const emailField = (o = {}) =>
    field({
      label: T.emailLabel,
      ph: T.emailPh,
      kind: 'email',
      value: o.empty ? '' : T.emailValue,
      ...o,
    });
  const pwField = (o = {}) => field({ label: T.pwLabel, ph: T.pwPh, kind: 'pw', ...o });

  // ------------------------------------------------------------------ the states
  const choice = (appleLoading) => `
    <div class="grab"></div>
    <svg class="star" viewBox="-30 -30 60 60" aria-hidden="true"><path d="${STAR(26)}"/><path d="${INSIDE(26)}" opacity=".7"/></svg>
    <h2>${T.choiceTitle}</h2><p class="lead">${T.choiceLead}</p>
    ${appleLoading ? loading('apple', T.appleLoading) : btn('apple', T.apple, 'profile', I.apple)}
    ${btn('google' + (appleLoading ? ' dim' : ''), T.google, 'profile', I.google)}
    ${btn('tonal' + (appleLoading ? ' dim' : ''), T.email, 'up', I.mail)}
    <div class="foot">${T.have} <button class="link" data-go="in">${T.signIn}</button></div>
    ${btn('plain', T.later, 'home')}`;

  const upForm = ({ email = {}, pw = {}, after = '', cta, segDim }) => `
    <div class="top-row">${back('choice')}${seg('up', segDim)}</div>
    <h2>${T.upTitle}</h2><p class="lead">${T.upLead}</p>
    ${emailField(email)}${pwField(pw)}${after}<div class="grow"></div>${cta}`;

  const inForm = ({ email = {}, pw = {}, after = '', cta, segDim }) => `
    <div class="top-row">${back('choice')}${seg('in', segDim)}</div>
    <h2>${T.inTitle}</h2><p class="lead">${T.inLead}</p>
    ${emailField(email)}${pwField(pw)}<button class="forgot link" data-go="forgot">${T.forgot}</button>${after}<div class="grow"></div>${cta}`;

  /** The profile step: first name and pseudo in one group, the live answer under it. */
  function profile(handle, status) {
    const icon = {
      free: I.check,
      checking: SPIN,
      taken: I.alert,
      invalid: I.alert,
      short: I.alert,
    }[status];
    const isError = status === 'taken' || status === 'invalid' || status === 'short';
    const line = {
      free: `<p class="avail ok" role="status">${T.free(handle)}</p>`,
      checking: `<p class="avail" role="status">${T.checking}</p>`,
      taken: `<p class="avail err" role="alert">${T.taken(handle)}</p><div class="chips">${['omar.b', 'omar_27', 'omar.jardin'].map((h) => `<button class="chip" data-go="profile"><bdi>@${h}</bdi></button>`).join('')}</div>`,
      invalid: `<p class="avail err" role="alert">${T.invalid}</p>`,
      short: `<p class="avail err" role="alert">${T.short}</p>`,
    }[status];
    const nameDir = L === 'ar' ? 'rtl' : 'ltr';
    return `
      <h2 class="profile-title">${T.profileTitle}</h2>
      <div class="preview" aria-hidden="true"><div class="avatar">${T.initial}</div><div><b>${T.nameValue}</b><span><bdi dir="ltr">@${handle}</bdi></span></div>${MINI_GARDEN}</div>
      <div class="group">
        <label class="frow"><span class="lbl">${T.nameLabel}</span><span class="v ${nameDir}">${T.nameValue}</span></label>
        <label class="frow focus${isError ? ' err' : ''}"><span class="lbl">${T.handleLabel}</span><span class="v ltr"><span class="at">@</span>${handle}<i class="caret"></i></span><span class="st ${status}">${icon}</span></label>
      </div>
      ${line}${status === 'free' || status === 'checking' ? `<p class="rules">${T.handleRules}</p>` : ''}
      <div class="grow"></div>${status === 'free' ? btn('primary', T.next, 'gender') : btn('primary off', T.next, '', '', ' aria-disabled="true"')}`;
  }

  const STATES = [
    {
      group: 'Entrée',
      id: 'choice',
      name: 'Choisir comment continuer',
      render: () => choice(false),
    },
    {
      id: 'apple-loading',
      next: 'profile',
      name: 'Apple : chargement',
      render: () => choice(true),
    },

    {
      group: 'S’inscrire',
      id: 'up',
      name: 'Formulaire vide',
      render: () =>
        upForm({
          email: { empty: true },
          after: `<p class="hint">${T.pwHint}</p>`,
          cta: btn('primary off', T.upCta, '', '', ' aria-disabled="true"'),
        }),
    },
    {
      id: 'up-typing',
      name: 'Saisie, clavier',
      kb: 'pw',
      full: true,
      render: () =>
        upForm({
          pw: { value: 1, focus: true },
          after: meter(3),
          cta: btn('primary', T.upCta, 'up-loading'),
        }),
    },
    {
      id: 'up-loading',
      next: 'profile',
      name: 'Création du compte',
      render: () =>
        upForm({
          email: { dim: true },
          pw: { value: 1, dim: true },
          after: meter(3),
          segDim: true,
          cta: loading('primary', T.upLoading),
        }),
    },
    {
      id: 'up-used',
      name: 'Erreur : e-mail déjà utilisé',
      render: () =>
        upForm({
          email: { err: true, message: msg(T.errUsed, [T.errUsedAct, 'in']) },
          pw: { value: 1 },
          after: meter(3),
          cta: btn('primary', T.upCta, 'up-loading'),
        }),
    },
    {
      id: 'up-weak',
      name: 'Erreur : mot de passe trop faible',
      render: () =>
        upForm({
          pw: { value: 1, err: true },
          after: `<div class="meter" data-level="1" style="margin-bottom:0"><i></i><i></i><i></i><b>${T.weak}</b></div>${msg(T.errWeak)}<div style="height:14px"></div>`,
          cta: btn('primary off', T.upCta, '', '', ' aria-disabled="true"'),
        }),
    },

    {
      group: 'Se connecter',
      id: 'in',
      name: 'Formulaire rempli',
      render: () => inForm({ pw: { value: 1 }, cta: btn('primary', T.inCta, 'in-loading') }),
    },
    {
      id: 'in-loading',
      next: 'done',
      name: 'Connexion en cours',
      render: () =>
        inForm({
          email: { dim: true },
          pw: { value: 1, dim: true },
          segDim: true,
          cta: loading('primary', T.inLoading),
        }),
    },
    {
      id: 'in-wrong',
      name: 'Erreur : mauvais mot de passe',
      render: () =>
        inForm({
          pw: { value: 1, err: true, message: msg(T.errWrong) },
          cta: btn('primary', T.inCta, 'in-loading'),
        }),
    },
    {
      id: 'in-offline',
      name: 'Erreur : pas de réseau',
      render: () =>
        inForm({
          pw: { value: 1 },
          after: `<div class="notice" role="alert">${I.wifiOff}<div><b>${T.netTitle}</b><span>${T.netText}</span></div></div>`,
          cta: btn('primary', T.retry, 'in-loading'),
        }),
    },

    {
      group: 'Mot de passe oublié',
      id: 'forgot',
      name: 'Indiquer son e-mail',
      render: () => `
      <div class="top-row">${back('in')}</div>
      <h2>${T.forgotTitle}</h2><p class="lead">${T.forgotLead}</p>
      ${emailField()}<div class="grow"></div>${btn('primary', T.forgotCta, 'forgot-loading')}`,
    },
    {
      id: 'forgot-loading',
      next: 'inbox',
      name: 'Envoi du lien',
      render: () => `
      <div class="top-row">${back('in')}</div>
      <h2>${T.forgotTitle}</h2><p class="lead">${T.forgotLead}</p>
      ${emailField({ dim: true })}<div class="grow"></div>${loading('primary', T.forgotLoading)}`,
    },
    {
      id: 'inbox',
      name: 'Vérifie ta boîte',
      render: () => `
      <div class="top-row">${back('forgot')}</div>
      <div class="center"><div class="mail-art">${ENVELOPE('var(--gold)')}</div>
      <h2>${T.boxTitle}</h2><p class="lead">${T.boxLead}</p></div>
      ${btn('primary', T.boxOpen, 'new')}${btn('plain', T.boxResend, '', '', ' aria-disabled="true" style="opacity:.6"')}
      <p class="small">${T.boxSmall}</p>`,
    },
    {
      id: 'new',
      name: 'Le lien ouvre l’appli : nouveau mot de passe',
      kb: 'pw',
      full: true,
      render: () => `
      <div class="grab"></div>
      <h2>${T.newTitle}</h2><p class="lead">${T.newLead}</p>
      ${field({ label: T.newLabel, kind: 'pw', value: 1, focus: true })}${meter(3)}<div class="grow"></div>${btn('primary', T.save, 'done')}`,
    },
    {
      id: 'expired',
      name: 'Le lien a expiré',
      render: () => `
      <div class="grab"></div>
      <div class="center"><div class="mail-art">${ENVELOPE('color-mix(in srgb, var(--ink) 30%, transparent)')}</div>
      <h2>${T.expTitle}</h2><p class="lead">${T.expLead}</p></div>
      ${btn('primary', T.expCta, 'inbox')}${btn('plain', T.expBack, 'in')}`,
    },

    {
      group: 'Profil (prénom, pseudo, genre)',
      id: 'profile',
      name: 'Pseudo libre',
      kb: 'handle',
      full: true,
      render: () => profile('omar.b', 'free'),
    },
    {
      id: 'profile-checking',
      name: 'Pseudo : vérification',
      kb: 'handle',
      full: true,
      render: () => profile('omar.b', 'checking'),
    },
    {
      id: 'profile-taken',
      name: 'Pseudo déjà pris, suggestions',
      kb: 'handle',
      full: true,
      render: () => profile('omar', 'taken'),
    },
    {
      id: 'profile-invalid',
      name: 'Pseudo : caractère interdit',
      kb: 'handle',
      full: true,
      render: () => profile('omar-b', 'invalid'),
    },
    {
      id: 'profile-short',
      name: 'Pseudo trop court',
      kb: 'handle',
      full: true,
      render: () => profile('om', 'short'),
    },
    {
      id: 'gender',
      name: 'Le genre',
      render: () => `
      <div class="grab"></div>
      <h2>${T.genderTitle}</h2><p class="lead">${T.genderLead}</p>
      <p class="example">${T.genderExample}</p>
      <div class="pair">${btn('tonal', T.male, 'done')}${btn('tonal', T.female, 'done')}</div>
      ${btn('plain', T.unspecified, 'done')}`,
    },
    { id: 'done', name: 'Fini : le jardin est gardé', none: true, render: () => '' },
  ];
  const BY_ID = Object.fromEntries(
    STATES.map((s, i) => [s.id, { ...s, n: String(i + 1).padStart(2, '0') }]),
  );

  // ------------------------------------------------------------------ keyboards
  const KB = {
    azerty: [
      ['a', 'z', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
      ['q', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'm'],
      ['w', 'x', 'c', 'v', 'b', 'n', '’'],
    ],
    qwerty: [
      ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
      ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
      ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
    ],
    arabic: [
      ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج'],
      ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ة'],
      ['ء', 'ظ', 'ط', 'ذ', 'د', 'ز', 'ر', 'و', 'ى'],
    ],
  };
  function keyboard(kind) {
    const isArabic = kind === 'name' && L === 'ar';
    const rows = isArabic ? KB.arabic : L === 'ar' ? KB.qwerty : KB.azerty;
    const keys = (r) => r.map((k) => `<i class="k">${k}</i>`).join('');
    const qt =
      kind === 'pw'
        ? `<div class="qt">${I.key}<span>${T.strongPw}</span></div>`
        : kind === 'name' || kind === 'handle'
          ? '<div class="qt"></div>'
          : `<div class="qt">${I.key}<span>${T.passwords}</span></div>`;
    const ret = kind === 'name' ? T.kbDone : T.kbDone;
    return `<div class="kb${isArabic ? ' ar' : ''}" aria-hidden="true">${qt}
      <div class="row r1">${keys(rows[0])}</div><div class="row">${keys(rows[1])}</div>
      <div class="row">${isArabic ? '' : `<i class="k alt w">${I.shift}</i>`}${keys(rows[2])}<i class="k alt w">${I.del}</i></div>
      <div class="row bottom"><i class="k alt w">123</i><i class="k wide">${kind === 'email' ? '' : T.kbSpace}</i>${kind === 'email' ? '<i class="k">@</i><i class="k">.</i>' : ''}<i class="k alt ret">${ret}</i></div>
      <div class="tray">${I.globe}${I.mic}</div></div>`;
  }

  // ------------------------------------------------------------------ the phone
  const phone = document.querySelector('.phone');
  const panel = document.querySelector('.panel');
  const params = new URLSearchParams(location.search);
  const isShot = params.has('shot');
  if (isShot) document.body.classList.add('shot');
  const reduce = () => isShot || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = null;

  function setWorld(theme) {
    phone.dataset.theme = theme;
    document.querySelector('.world img').src =
      `img/jardin-${theme === 'night' ? 'nuit' : 'jour'}.jpg`;
    document.querySelector('.status .time').textContent = theme === 'night' ? '21:30' : '13:00';
  }
  function setLang(lang) {
    L = lang;
    T = WORDS[lang];
    phone.dataset.lang = lang;
    phone.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    phone.lang = lang;
    document.querySelector('.toast span').textContent = T.saved;
  }

  /** Draws a state; `how` is 'forward', 'back' or 'none'. The panel changes size from where it is. */
  async function show(id, how = 'none') {
    // "Plus tard": the garden alone (the validated home comes next; not drawn here).
    const s =
      id === 'home'
        ? { id: 'home', none: true, quiet: true, render: () => '' }
        : BY_ID[id] || BY_ID.choice;
    const before = panel.getBoundingClientRect();
    const wasHidden = panel.hidden;
    phone.classList.toggle('kb-up', !!s.kb);
    phone.querySelector('.kb')?.remove();
    if (s.kb) phone.insertAdjacentHTML('beforeend', keyboard(s.kb));
    document.querySelector('.toast').hidden = !s.none || !!s.quiet;
    panel.hidden = !!s.none;
    panel.classList.toggle('full', !!s.full);
    panel.innerHTML = `<div class="step">${s.render()}</div>`;
    current = id;
    clearTimeout(show.timer);
    // In the live page, a loading state moves on by itself, as the real answer would.
    if (s.next && !isShot) show.timer = setTimeout(() => show(s.next, 'forward'), 1400);
    document
      .querySelectorAll('.states button')
      .forEach((b) => b.classList.toggle('on', b.dataset.s === id));
    if (!isShot) history.replaceState(null, '', `?s=${id}&theme=${phone.dataset.theme}&lang=${L}`);
    if (reduce() || how === 'none' || s.none || wasHidden) return;
    const after = panel.getBoundingClientRect();
    const rtl = L === 'ar' ? -1 : 1;
    const dx = (how === 'back' ? -1 : 1) * 28 * rtl;
    panel.animate(
      [
        {
          top: `${before.top - phone.getBoundingClientRect().top}px`,
          bottom: `${phone.getBoundingClientRect().bottom - before.bottom}px`,
        },
        {
          top: `${after.top - phone.getBoundingClientRect().top}px`,
          bottom: `${phone.getBoundingClientRect().bottom - after.bottom}px`,
        },
      ],
      { duration: 440, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
    );
    panel.firstElementChild.animate(
      [
        { opacity: 0, transform: `translateX(${dx}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 340, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    );
  }

  phone.addEventListener('click', (e) => {
    const target = e.target.closest('[data-go]');
    if (!target || !target.dataset.go) return;
    e.preventDefault();
    show(target.dataset.go, target.hasAttribute('data-back') ? 'back' : 'forward');
  });
  document.querySelector('.toast').addEventListener('click', () => show('choice', 'back'));

  // ------------------------------------------------------------------ board
  const list = document.querySelector('.states');
  STATES.forEach((s) => {
    if (s.group) list.insertAdjacentHTML('beforeend', `<li class="grp">${s.group}</li>`);
    list.insertAdjacentHTML(
      'beforeend',
      `<li><button data-s="${s.id}">${BY_ID[s.id].n} ${s.name}</button></li>`,
    );
  });
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-s]');
    if (b) show(b.dataset.s);
  });
  document.querySelectorAll('[data-theme-set]').forEach((b) =>
    b.addEventListener('click', () => {
      setWorld(b.dataset.themeSet);
      mark();
      show(current);
    }),
  );
  document.querySelectorAll('[data-lang-set]').forEach((b) =>
    b.addEventListener('click', () => {
      setLang(b.dataset.langSet);
      mark();
      show(current);
    }),
  );
  function mark() {
    document
      .querySelectorAll('[data-theme-set]')
      .forEach((b) => b.classList.toggle('on', b.dataset.themeSet === phone.dataset.theme));
    document
      .querySelectorAll('[data-lang-set]')
      .forEach((b) => b.classList.toggle('on', b.dataset.langSet === L));
  }

  document.querySelector('.seed').innerHTML = SEED;
  setWorld(params.get('theme') === 'night' ? 'night' : 'day');
  setLang(params.get('lang') === 'ar' ? 'ar' : 'fr');
  mark();
  show(params.get('s') || 'choice');
  window.ACCOUNT = {
    STATES: STATES.map((s) => ({ id: s.id, n: BY_ID[s.id].n, name: s.name })),
    show,
  };
  Promise.all([
    document.fonts.ready,
    new Promise((r) => {
      const img = document.querySelector('.world img');
      if (img.complete) r();
      else img.onload = r;
    }),
  ]).then(() => {
    document.documentElement.dataset.ready = '1';
  });
})();
