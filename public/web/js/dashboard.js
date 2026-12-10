/**
 * Clinic API — tableau de bord (Phase 2).
 * Dépend de `js/api.js` (window.ClinicAPI) chargé avant ce fichier.
 *
 * Ne contient aucune logique de rendez-vous : les pages correspondantes
 * arrivent à la phase 3. Les « accès rapides » sont donc des repères
 * désactivés, pas des fonctionnalités.
 */
(function () {
  'use strict';

  var API = window.ClinicAPI;

  if (!API) {
    // api.js doit être chargé avant dashboard.js (attribut defer conservé).
    console.error('ClinicAPI introuvable : vérifie l’ordre de chargement de js/api.js et js/dashboard.js.');
    return;
  }

  var LOGIN_PAGE = 'index.html';

  var ROLE_STYLES = {
    admin: 'bg-rose-500/10 text-rose-300 ring-rose-500/25',
    doctor: 'bg-sky-500/10 text-sky-300 ring-sky-500/25',
    receptionist: 'bg-amber-500/10 text-amber-300 ring-amber-500/25',
    patient: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/25',
    default: 'bg-slate-500/10 text-slate-300 ring-slate-500/25',
  };

  var ROLE_SUBTITLES = {
    admin: 'Supervise l’activité de la clinique, les comptes et les accès.',
    doctor: 'Retrouve ton planning, tes patients et tes ordonnances.',
    receptionist: 'Gère l’accueil, les rendez-vous et le suivi de la clinique.',
    patient: 'Consulte tes rendez-vous et ton suivi médical en un coup d’œil.',
    default: 'Bienvenue dans ton espace personnel Clinic API.',
  };

  var QUICK_ACTIONS = {
    patient: [
      { icon: 'calendar', title: 'Mes rendez-vous', description: 'Consulter et suivre tes rendez-vous.', href: 'appointments.html' },
      { icon: 'plus', title: 'Prendre rendez-vous', description: 'Réserver un créneau avec un médecin.', href: 'create-appointment.html' },
    ],
    receptionist: [
      { icon: 'calendar', title: 'Tous les rendez-vous', description: 'Voir le planning de la clinique.', href: 'appointments.html' },
    ],
    doctor: [
      { icon: 'calendar', title: 'Mon planning', description: 'Consulter les rendez-vous à venir.', href: 'appointments.html' },
    ],
    admin: [
      { icon: 'calendar', title: 'Rendez-vous', description: 'Superviser l’activité de la clinique.', href: 'appointments.html' },
    ],
    default: [
      { icon: 'calendar', title: 'Mes rendez-vous', description: 'Consulter et suivre tes rendez-vous.', href: 'appointments.html' },
    ],
  };

  var ICONS = {
    calendar:
      '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    plus:
      '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    file:
      '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg>',
    users:
      '<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/></svg>',
  };

  var API_STATUS = {
    checking: { label: 'Vérification…', dot: 'bg-amber-400 animate-pulse' },
    online: { label: 'Connectée', dot: 'bg-emerald-400' },
    offline: { label: 'Hors ligne', dot: 'bg-rose-400' },
  };

  var BANNER_STYLES = {
    warning: 'mb-5 flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-amber-200',
    error: 'mb-5 flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-rose-200',
    info: 'mb-5 flex items-start gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sky-200',
  };

  var el = {};
  var currentUser = null;
  var refreshing = false;

  document.addEventListener('DOMContentLoaded', init);

  /* ----------------------------------------------------------------------- */
  /* Initialisation                                                          */
  /* ----------------------------------------------------------------------- */

  function init() {
    cacheElements();

    if (!API.isAuthenticated()) {
      redirectToLogin();
      return;
    }

    bindEvents();
    renderToday();

    if (el.year) {
      el.year.textContent = String(new Date().getFullYear());
    }

    if (el.apiBase) {
      el.apiBase.textContent = API.getApiBase();
    }

    var cachedUser = API.getUser();
    if (cachedUser) {
      renderUser(cachedUser);
    }

    refreshUser();
  }

  function cacheElements() {
    el.sidebar = byId('sidebar');
    el.backdrop = byId('sidebar-backdrop');
    el.menuButton = byId('menu-button');
    el.closeSidebar = byId('close-sidebar');

    el.pageBanner = byId('page-banner');
    el.pageBannerText = byId('page-banner-text');
    el.retryButton = byId('retry-button');

    el.todayDate = byId('today-date');
    el.year = byId('year');

    el.heroName = byId('hero-name');
    el.heroSubtitle = byId('hero-subtitle');
    el.heroRoles = byId('hero-roles');

    el.headerUserInitials = byId('header-user-initials');
    el.headerUserName = byId('header-user-name');
    el.headerUserRole = byId('header-user-role');

    el.statAccountName = byId('stat-account-name');
    el.statAccountEmail = byId('stat-account-email');
    el.statRole = byId('stat-role');
    el.statApiStatus = byId('stat-api-status');
    el.statApiDot = byId('stat-api-dot');
    el.apiBase = byId('stat-api-base');

    el.profileId = byId('profile-id');
    el.profileName = byId('profile-name');
    el.profileEmail = byId('profile-email');
    el.profilePhone = byId('profile-phone');
    el.profileRoles = byId('profile-roles');
    el.profileExtra = byId('profile-extra');
    el.profileExtraTitle = byId('profile-extra-title');
    el.profileExtraList = byId('profile-extra-list');

    el.quickActions = byId('quick-actions');
  }

  function bindEvents() {
    document.querySelectorAll('[data-logout]').forEach(function (button) {
      button.addEventListener('click', handleLogout);
    });

    if (el.menuButton) {
      el.menuButton.addEventListener('click', openSidebar);
    }

    if (el.closeSidebar) {
      el.closeSidebar.addEventListener('click', closeSidebar);
    }

    if (el.backdrop) {
      el.backdrop.addEventListener('click', closeSidebar);
    }

    if (el.retryButton) {
      el.retryButton.addEventListener('click', refreshUser);
    }

    window.addEventListener('clinic:unauthorized', redirectToLogin);

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        closeSidebar();
      }
    });
  }

  /* ----------------------------------------------------------------------- */
  /* Session                                                                 */
  /* ----------------------------------------------------------------------- */

  function refreshUser() {
    if (refreshing) {
      return;
    }

    refreshing = true;
    setApiStatus('checking');

    if (el.retryButton) {
      el.retryButton.disabled = true;
    }

    API.me()
      .then(function (payload) {
        var user = unwrapUser(payload);

        if (user) {
          // `/api/me` renvoie une ressource Laravel enveloppée dans `data` :
          // on réécrit le cache avec l'utilisateur à plat (forme du login).
          API.updateUser(user);
          renderUser(user);
        }

        setApiStatus('online');
        hideBanner();
      })
      .catch(function (error) {
        if (error.status === 401) {
          redirectToLogin();
          return;
        }

        setApiStatus('offline');

        if (currentUser) {
          showBanner(
            'warning',
            'Session locale : la vérification avec l’API a échoué. ' +
              (error.message || 'Le profil affiché peut être incomplet.')
          );
        } else {
          showBanner(
            'error',
            error.message || 'Impossible de charger ton profil. Vérifie que l’API est démarrée.'
          );
        }
      })
      .finally(function () {
        refreshing = false;
        if (el.retryButton) {
          el.retryButton.disabled = false;
        }
      });
  }

  function handleLogout() {
    API.logout();
    redirectToLogin();
  }

  function redirectToLogin() {
    window.location.replace(LOGIN_PAGE);
  }

  /* ----------------------------------------------------------------------- */
  /* Rendu du profil                                                         */
  /* ----------------------------------------------------------------------- */

  function renderUser(user) {
    user = unwrapUser(user);

    if (!user) {
      return;
    }

    currentUser = user;

    var name = user.name || 'Utilisateur';
    var roles = Array.isArray(user.roles) ? user.roles : [];
    var primaryRole = roles[0] || 'default';

    var canCreate = roles.indexOf('patient') !== -1;
    if (el.navCreate) {
      el.navCreate.classList.toggle('hidden', !canCreate);
      el.navCreate.classList.toggle('flex', canCreate);
    }

    text(el.headerUserName, name);
    text(
      el.headerUserRole,
      roles.length ? roles.map(API.roleLabel).join(' · ') : 'Utilisateur'
    );
    text(el.headerUserInitials, initials(name));

    text(el.heroName, name);
    text(el.heroSubtitle, ROLE_SUBTITLES[primaryRole] || ROLE_SUBTITLES.default);
    renderRoleChips(el.heroRoles, roles);

    text(el.statAccountName, name);
    text(el.statAccountEmail, user.email || '—');
    text(
      el.statRole,
      roles.length ? roles.map(API.roleLabel).join(', ') : 'Utilisateur'
    );

    text(el.profileName, name);
    text(el.profileEmail, user.email || '—');
    text(el.profilePhone, user.phone || 'Non renseigné');
    text(el.profileId, user.id != null ? String(user.id) : '—');
    renderRoleChips(el.profileRoles, roles);

    renderProfileExtra(user);
    renderQuickActions(primaryRole);
  }

  function renderRoleChips(container, roles) {
    if (!container) {
      return;
    }

    container.replaceChildren();

    if (!roles.length) {
      container.appendChild(createRoleChip('Utilisateur', ROLE_STYLES.default));
      return;
    }

    roles.forEach(function (role) {
      container.appendChild(
        createRoleChip(API.roleLabel(role), ROLE_STYLES[role] || ROLE_STYLES.default)
      );
    });
  }

  function createRoleChip(label, styles) {
    var chip = document.createElement('span');
    chip.className = 'role-chip ring-1 ring-inset ' + styles;
    chip.textContent = label;
    return chip;
  }

  function renderProfileExtra(user) {
    if (!el.profileExtra || !el.profileExtraList) {
      return;
    }

    var title = '';
    var rows = [];

    if (user.doctor) {
      title = 'Profil médecin';
      rows.push(['Spécialité', user.doctor.specialty || '—']);
      rows.push(['N° d’ordre', user.doctor.license_number || '—']);
    } else if (user.patient) {
      title = 'Profil patient';
      rows.push(['Date de naissance', formatDate(user.patient.date_of_birth)]);
      rows.push(['Groupe sanguin', user.patient.blood_type || '—']);
    }

    el.profileExtraList.replaceChildren();

    if (!rows.length) {
      el.profileExtra.classList.add('hidden');
      return;
    }

    text(el.profileExtraTitle, title);

    rows.forEach(function (row) {
      var wrapper = document.createElement('div');
      wrapper.className = 'min-w-0';

      var term = document.createElement('dt');
      term.className = 'text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500';
      term.textContent = row[0];

      var value = document.createElement('dd');
      value.className = 'mt-1 truncate text-sm font-medium text-slate-200';
      value.textContent = row[1];

      wrapper.appendChild(term);
      wrapper.appendChild(value);
      el.profileExtraList.appendChild(wrapper);
    });

    el.profileExtra.classList.remove('hidden');
  }

  /* ----------------------------------------------------------------------- */
  /* Accès rapides (désactivés jusqu'à la phase 3)                           */
  /* ----------------------------------------------------------------------- */

  function renderQuickActions(role) {
    if (!el.quickActions) {
      return;
    }

    var actions = QUICK_ACTIONS[role] || QUICK_ACTIONS.default;

    el.quickActions.replaceChildren();

    actions.forEach(function (action) {
      el.quickActions.appendChild(createActionCard(action));
    });
  }

  function createActionCard(action) {
    var button = document.createElement('button');
    button.type = 'button';
    button.disabled = true;
    button.setAttribute('aria-disabled', 'true');
    button.className =
      'flex w-full items-center gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60';

    var icon = document.createElement('span');
    icon.className =
      'grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-500/10 text-emerald-300';
    icon.innerHTML = ICONS[action.icon] || ICONS.calendar;

    var copy = document.createElement('span');
    copy.className = 'min-w-0 flex-1';

    var title = document.createElement('span');
    title.className = 'block text-sm font-semibold text-slate-200';
    title.textContent = action.title;

    var description = document.createElement('span');
    description.className = 'mt-0.5 block text-xs text-slate-500';
    description.textContent = action.description;

    copy.appendChild(title);
    copy.appendChild(description);

    var badge = document.createElement('span');
    badge.className =
      'shrink-0 rounded-full bg-slate-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400 ring-1 ring-inset ring-white/10';
    badge.textContent = 'Phase 3';

    button.appendChild(icon);
    button.appendChild(copy);
    button.appendChild(badge);

    return button;
  }

  /* ----------------------------------------------------------------------- */
  /* État de l'API et bannière                                               */
  /* ----------------------------------------------------------------------- */

  function setApiStatus(state) {
    var config = API_STATUS[state] || API_STATUS.checking;

    text(el.statApiStatus, config.label);

    if (el.statApiDot) {
      el.statApiDot.className = 'h-2 w-2 rounded-full ' + config.dot;
    }
  }

  function showBanner(type, message) {
    if (!el.pageBanner) {
      return;
    }

    el.pageBanner.className = BANNER_STYLES[type] || BANNER_STYLES.info;
    text(el.pageBannerText, message);
    el.pageBanner.classList.remove('hidden');
  }

  function hideBanner() {
    if (el.pageBanner) {
      el.pageBanner.classList.add('hidden');
    }
  }

  /* ----------------------------------------------------------------------- */
  /* Menu latéral mobile                                                     */
  /* ----------------------------------------------------------------------- */

  function openSidebar() {
    if (!el.sidebar) {
      return;
    }

    el.sidebar.classList.remove('-translate-x-full');

    if (el.backdrop) {
      el.backdrop.classList.remove('hidden');
    }

    if (el.menuButton) {
      el.menuButton.setAttribute('aria-expanded', 'true');
    }

    document.body.classList.add('overflow-hidden');

    if (el.closeSidebar) {
      el.closeSidebar.focus();
    }
  }

  function closeSidebar() {
    if (!el.sidebar || window.innerWidth >= 1024) {
      return;
    }

    el.sidebar.classList.add('-translate-x-full');

    if (el.backdrop) {
      el.backdrop.classList.add('hidden');
    }

    if (el.menuButton) {
      el.menuButton.setAttribute('aria-expanded', 'false');
      el.menuButton.focus();
    }

    document.body.classList.remove('overflow-hidden');
  }

  /* ----------------------------------------------------------------------- */
  /* Utilitaires                                                             */
  /* ----------------------------------------------------------------------- */

  function byId(id) {
    return document.getElementById(id);
  }

  /**
   * Accepte `{ data: user }` (ressource Laravel) ou `user` à plat.
   * @param {*} payload
   * @returns {object|null}
   */
  function unwrapUser(payload) {
    if (payload && payload.data && payload.data.id != null) {
      return payload.data;
    }

    if (payload && payload.id != null) {
      return payload;
    }

    return null;
  }

  function text(node, value) {
    if (!node) {
      return;
    }

    node.textContent = value == null ? '' : String(value);
  }

  function initials(name) {
    var parts = String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    if (!parts.length) {
      return '?';
    }

    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }

    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  function renderToday() {
    if (!el.todayDate) {
      return;
    }

    var now = new Date();

    try {
      var formatted = new Intl.DateTimeFormat('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(now);

      el.todayDate.textContent = formatted.charAt(0).toUpperCase() + formatted.slice(1);
    } catch (error) {
      el.todayDate.textContent = now.toLocaleDateString('fr-FR');
    }
  }

  function formatDate(value) {
    if (!value) {
      return '—';
    }

    var date = new Date(String(value) + 'T00:00:00');

    if (isNaN(date.getTime())) {
      return String(value);
    }

    try {
      return new Intl.DateTimeFormat('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(date);
    } catch (error) {
      return date.toLocaleDateString('fr-FR');
    }
  }
})();
