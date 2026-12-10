/**
 * Clinic API — liste des rendez-vous (Phase 3).
 * Dépend de `js/api.js` (window.ClinicAPI) chargé avant ce fichier.
 *
 * - Lecture : GET /api/appointments (le périmètre est appliqué par l'API).
 * - Confirmation : PATCH /api/appointments/{id}/confirm (médecin / secrétariat).
 * - Suppression : DELETE /api/appointments/{id} (admin uniquement).
 */
(function () {
  'use strict';

  var API = window.ClinicAPI;

  if (!API) {
    console.error('ClinicAPI introuvable : vérifie l’ordre de chargement de js/api.js et js/appointments.js.');
    return;
  }

  var LOGIN_PAGE = 'index.html';

  var STATUS_META = {
    pending: {
      label: 'En attente',
      chip: 'bg-amber-500/10 text-amber-300 ring-amber-500/25',
      dot: 'bg-amber-400',
    },
    confirmed: {
      label: 'Confirmé',
      chip: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/25',
      dot: 'bg-emerald-400',
    },
    completed: {
      label: 'Terminé',
      chip: 'bg-sky-500/10 text-sky-300 ring-sky-500/25',
      dot: 'bg-sky-400',
    },
    cancelled: {
      label: 'Annulé',
      chip: 'bg-rose-500/10 text-rose-300 ring-rose-500/25',
      dot: 'bg-rose-400',
    },
  };

  var FILTER_BASE =
    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60';
  var FILTER_ACTIVE = 'bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/20';
  var FILTER_IDLE = 'text-slate-400 hover:bg-white/5 hover:text-slate-200';

  var BANNER_STYLES = {
    warning: 'mb-5 flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-amber-200',
    error: 'mb-5 flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-rose-200',
    info: 'mb-5 flex items-start gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sky-200',
  };

  var TOAST_STYLES = {
    success: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-200',
    error: 'border-rose-500/30 bg-rose-500/15 text-rose-200',
    info: 'border-sky-500/30 bg-sky-500/15 text-sky-200',
  };

  var el = {};
  var user = null;
  var appointments = [];
  var filter = 'all';
  var query = '';
  var hasLoaded = false;
  var loadFailed = false;
  var loading = false;
  var actioning = false;
  var toastTimer = null;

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
    renderFilterButtons();

    if (el.year) {
      el.year.textContent = String(new Date().getFullYear());
    }

    var cached = API.getUser();
    if (cached) {
      applyUser(cached);
    }

    loadAppointments();
    refreshUser();
  }

  function cacheElements() {
    el.sidebar = byId('sidebar');
    el.backdrop = byId('sidebar-backdrop');
    el.menuButton = byId('menu-button');
    el.closeSidebar = byId('close-sidebar');

    el.banner = byId('page-banner');
    el.bannerText = byId('page-banner-text');
    el.retryButton = byId('retry-button');

    el.pageSubtitle = byId('page-subtitle');
    el.refreshButton = byId('refresh-button');
    el.refreshIcon = byId('refresh-icon');
    el.createButton = byId('create-button');
    el.navCreate = byId('nav-create');

    el.headerUserInitials = byId('header-user-initials');
    el.headerUserName = byId('header-user-name');
    el.headerUserRole = byId('header-user-role');

    el.statTotal = byId('stat-total');
    el.statPending = byId('stat-pending');
    el.statConfirmed = byId('stat-confirmed');
    el.statCompleted = byId('stat-completed');

    el.filters = byId('status-filters');
    el.searchInput = byId('search-input');

    el.list = byId('appointments-list');
    el.emptyState = byId('empty-state');
    el.emptyTitle = byId('empty-title');
    el.emptyText = byId('empty-text');

    el.year = byId('year');
    el.toast = byId('toast');
    el.toastBox = byId('toast-box');
    el.toastText = byId('toast-text');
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
      el.retryButton.addEventListener('click', function () {
        refreshUser();
        loadAppointments();
      });
    }

    if (el.refreshButton) {
      el.refreshButton.addEventListener('click', loadAppointments);
    }

    if (el.searchInput) {
      el.searchInput.addEventListener('input', function () {
        query = el.searchInput.value.trim().toLowerCase();
        renderList();
      });
    }

    if (el.filters) {
      el.filters.querySelectorAll('[data-filter]').forEach(function (button) {
        button.addEventListener('click', function () {
          filter = button.getAttribute('data-filter') || 'all';
          renderFilterButtons();
          renderList();
        });
      });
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

  function applyUser(candidate) {
    var current = unwrapItem(candidate);

    if (!current) {
      return;
    }

    user = current;

    var roles = Array.isArray(user.roles) ? user.roles : [];
    var name = user.name || 'Utilisateur';

    text(el.headerUserName, name);
    text(el.headerUserRole, roles.length ? roles.map(API.roleLabel).join(' · ') : 'Utilisateur');
    text(el.headerUserInitials, initials(name));

    text(el.pageSubtitle, roleSubtitle(roles));

    var isPatient = API.hasRole(user, 'patient');
    setPatientEntry(isPatient);
  }

  function roleSubtitle(roles) {
    if (roles.indexOf('patient') !== -1) {
      return 'Retrouve tes rendez-vous à venir et ton historique de consultations.';
    }
    if (roles.indexOf('doctor') !== -1) {
      return 'Consulte ton planning et confirme les rendez-vous en attente.';
    }
    if (roles.indexOf('receptionist') !== -1) {
      return 'Gère les rendez-vous de la clinique et confirme les créneaux.';
    }
    if (roles.indexOf('admin') !== -1) {
      return 'Supervise tous les rendez-vous de la clinique.';
    }
    return 'Consulte les rendez-vous auxquels tu as accès.';
  }

  function setPatientEntry(visible) {
    if (el.navCreate) {
      el.navCreate.classList.toggle('hidden', !visible);
      el.navCreate.classList.toggle('flex', visible);
    }

    if (el.createButton) {
      el.createButton.classList.toggle('hidden', !visible);
      el.createButton.classList.toggle('inline-flex', visible);
    }
  }

  function refreshUser() {
    API.request('/me')
      .then(function (payload) {
        var current = unwrapItem(payload);

        if (current) {
          API.updateUser(current);
          applyUser(current);
          renderAll();
        }
      })
      .catch(function (error) {
        if (error.status === 401) {
          return;
        }

        if (user) {
          showBanner('warning', 'Session locale : la vérification du profil a échoué. ' + (error.message || ''));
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
  /* Chargement de la liste                                                  */
  /* ----------------------------------------------------------------------- */

  function loadAppointments() {
    if (loading) {
      return;
    }

    loading = true;
    setRefreshing(true);
    hideBanner();

    API.request('/appointments')
      .then(function (payload) {
        appointments = unwrapList(payload);
        hasLoaded = true;
        loadFailed = false;
        renderAll();
      })
      .catch(function (error) {
        if (error.status === 401) {
          return;
        }

        hasLoaded = true;
        loadFailed = true;
        showBanner('error', errorMessage(error));
        renderAll();
      })
      .finally(function () {
        loading = false;
        setRefreshing(false);
      });
  }

  function setRefreshing(state) {
    if (el.refreshButton) {
      el.refreshButton.disabled = state;
    }

    if (el.refreshIcon) {
      el.refreshIcon.classList.toggle('animate-spin', state);
    }
  }

  function errorMessage(error) {
    if (error && error.status === 0) {
      return 'Impossible de joindre l’API. Vérifie que le serveur Laravel est démarré.';
    }

    if (error && error.status === 403) {
      return 'Action non autorisée pour ton rôle.';
    }

    return (error && error.message) || 'Impossible de charger les rendez-vous.';
  }

  /* ----------------------------------------------------------------------- */
  /* Rendu                                                                   */
  /* ----------------------------------------------------------------------- */

  function renderAll() {
    updateStats();
    renderFilterButtons();
    renderList();
  }

  function updateStats() {
    var counts = { all: appointments.length, pending: 0, confirmed: 0, completed: 0, cancelled: 0 };

    appointments.forEach(function (appointment) {
      if (counts[appointment.status] !== undefined) {
        counts[appointment.status] += 1;
      }
    });

    text(el.statTotal, counts.all);
    text(el.statPending, counts.pending);
    text(el.statConfirmed, counts.confirmed);
    text(el.statCompleted, counts.completed);

    document.querySelectorAll('[data-count]').forEach(function (node) {
      var key = node.getAttribute('data-count');
      text(node, counts[key] !== undefined ? counts[key] : 0);
    });
  }

  function renderFilterButtons() {
    if (!el.filters) {
      return;
    }

    el.filters.querySelectorAll('[data-filter]').forEach(function (button) {
      var isActive = button.getAttribute('data-filter') === filter;
      button.className = FILTER_BASE + ' ' + (isActive ? FILTER_ACTIVE : FILTER_IDLE);
      button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function renderList() {
    if (!el.list) {
      return;
    }

    el.list.replaceChildren();
    setHidden(el.emptyState, true);

    if (!hasLoaded && loading) {
      renderSkeleton();
      return;
    }

    if (loadFailed && !appointments.length) {
      showEmpty(
        'Impossible de charger les rendez-vous',
        'Vérifie que l’API est démarrée, puis réessaie avec le bouton Actualiser.'
      );
      return;
    }

    var groups = filteredGroups();

    if (!groups.upcoming.length && !groups.history.length) {
      showEmpty(
        'Aucun rendez-vous',
        query || filter !== 'all'
          ? 'Aucun rendez-vous ne correspond à ce filtre ou à cette recherche.'
          : 'Aucun rendez-vous n’est encore enregistré.'
      );
      return;
    }

    if (groups.upcoming.length) {
      el.list.appendChild(renderGroup('À venir', groups.upcoming, true));
    }

    if (groups.history.length) {
      el.list.appendChild(renderGroup('Historique', groups.history, false));
    }
  }

  function filteredGroups() {
    var now = Date.now();
    var upcoming = [];
    var history = [];

    appointments.forEach(function (appointment) {
      if (filter !== 'all' && appointment.status !== filter) {
        return;
      }

      if (query && !matchesQuery(appointment, query)) {
        return;
      }

      var date = parseDate(appointment.scheduled_at);
      var isHistory =
        (date && date.getTime() < now) ||
        appointment.status === 'completed' ||
        appointment.status === 'cancelled';

      if (isHistory) {
        history.push(appointment);
      } else {
        upcoming.push(appointment);
      }
    });

    upcoming.sort(function (a, b) {
      return dateValue(a) - dateValue(b);
    });

    history.sort(function (a, b) {
      return dateValue(b) - dateValue(a);
    });

    return { upcoming: upcoming, history: history };
  }

  function matchesQuery(appointment, value) {
    var parts = [
      doctorName(appointment),
      appointment.doctor && appointment.doctor.specialty,
      patientName(appointment),
      appointment.notes,
      appointment.status,
      STATUS_META[appointment.status] ? STATUS_META[appointment.status].label : '',
    ];

    return parts
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .indexOf(value) !== -1;
  }

  function renderGroup(title, items, upcoming) {
    var section = document.createElement('section');

    var heading = document.createElement('div');
    heading.className = 'flex items-center gap-2 px-1';

    var badge = document.createElement('span');
    badge.className = upcoming
      ? 'grid h-5 w-5 place-items-center rounded-md bg-emerald-500/10 text-emerald-300'
      : 'grid h-5 w-5 place-items-center rounded-md bg-white/5 text-slate-500';

    badge.innerHTML = upcoming
      ? '<svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="9"/></svg>'
      : '<svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9"/><path d="M3 4v5h5"/></svg>';

    var label = document.createElement('h2');
    label.className = 'text-xs font-semibold uppercase tracking-[0.14em] text-slate-400';
    label.textContent = title;

    var count = document.createElement('span');
    count.className = 'rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-bold text-slate-500';
    count.textContent = String(items.length);

    heading.appendChild(badge);
    heading.appendChild(label);
    heading.appendChild(count);

    var stack = document.createElement('div');
    stack.className = 'mt-2.5 space-y-2.5';

    items.forEach(function (appointment) {
      stack.appendChild(createCard(appointment));
    });

    section.appendChild(heading);
    section.appendChild(stack);

    return section;
  }

  function createCard(appointment) {
    var date = parseDate(appointment.scheduled_at);
    var parts = dateParts(date);

    var card = document.createElement('article');
    card.className =
      'rounded-2xl border border-white/5 bg-slate-900/40 p-4 transition hover:border-white/10 sm:p-5';

    var row = document.createElement('div');
    row.className = 'flex flex-col gap-4 sm:flex-row sm:items-start';

    /* Date */
    var when = document.createElement('div');
    when.className = 'flex shrink-0 items-center gap-3 sm:w-32 sm:flex-col sm:items-start sm:gap-1.5';

    var dateBox = document.createElement('div');
    dateBox.className =
      'grid h-14 w-14 shrink-0 place-items-center rounded-xl border border-white/5 bg-white/[0.03]';

    var day = document.createElement('span');
    day.className = 'block text-lg font-extrabold leading-none text-white';
    day.textContent = parts.day;

    var month = document.createElement('span');
    month.className = 'mt-0.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-500';
    month.textContent = parts.month;

    dateBox.appendChild(day);
    dateBox.appendChild(month);

    var whenMeta = document.createElement('div');
    whenMeta.className = 'min-w-0';

    var weekday = document.createElement('p');
    weekday.className = 'text-xs font-semibold text-slate-300';
    weekday.textContent = parts.weekday;

    var time = document.createElement('p');
    time.className = 'mt-0.5 text-xs text-slate-500';
    time.textContent = parts.time + ' · ' + appointment.duration_minutes + ' min';

    whenMeta.appendChild(weekday);
    whenMeta.appendChild(time);
    when.appendChild(dateBox);
    when.appendChild(whenMeta);

    /* Contenu */
    var body = document.createElement('div');
    body.className = 'min-w-0 flex-1';

    var titleRow = document.createElement('div');
    titleRow.className = 'flex flex-wrap items-center gap-2';

    var title = document.createElement('h3');
    title.className = 'text-sm font-bold text-slate-100';
    title.textContent = doctorName(appointment);
    titleRow.appendChild(title);
    titleRow.appendChild(statusChip(appointment.status));

    if (isHistory(appointment)) {
      var past = document.createElement('span');
      past.className = 'rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-500';
      past.textContent = 'Passé';
      titleRow.appendChild(past);
    }

    body.appendChild(titleRow);

    var specialty = appointment.doctor && appointment.doctor.specialty;
    var details = document.createElement('p');
    details.className = 'mt-1 text-xs text-slate-500';
    details.textContent = specialty ? specialty : 'Consultation';

    body.appendChild(details);

    var patient = patientName(appointment);

    if (patient) {
      var patientLine = document.createElement('p');
      patientLine.className = 'mt-2 text-xs text-slate-400';
      patientLine.textContent = 'Patient : ' + patient;
      body.appendChild(patientLine);
    } else if (user && API.hasRole(user, 'patient')) {
      var ownLine = document.createElement('p');
      ownLine.className = 'mt-2 text-xs text-emerald-300/80';
      ownLine.textContent = 'Votre rendez-vous';
      body.appendChild(ownLine);
    }

    if (appointment.notes) {
      var notes = document.createElement('p');
      notes.className = 'mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500';
      notes.textContent = appointment.notes;
      body.appendChild(notes);
    }

    /* Actions */
    var actions = document.createElement('div');
    actions.className = 'flex shrink-0 flex-wrap items-start gap-2';

    if (canConfirm(appointment)) {
      var confirmButton = document.createElement('button');
      confirmButton.type = 'button';
      confirmButton.className =
        'inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 disabled:cursor-not-allowed disabled:opacity-60';
      confirmButton.textContent = 'Confirmer';
      confirmButton.addEventListener('click', function () {
        confirmAppointment(appointment, confirmButton);
      });
      actions.appendChild(confirmButton);
    }

    if (canDelete(appointment)) {
      var deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className =
        'inline-flex items-center gap-1.5 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 disabled:cursor-not-allowed disabled:opacity-60';
      deleteButton.textContent = 'Supprimer';
      deleteButton.addEventListener('click', function () {
        deleteAppointment(appointment, deleteButton);
      });
      actions.appendChild(deleteButton);
    }

    row.appendChild(when);
    row.appendChild(body);
    row.appendChild(actions);
    card.appendChild(row);

    return card;
  }

  function statusChip(status) {
    var meta = STATUS_META[status] || {
      label: status || 'Inconnu',
      chip: 'bg-slate-500/10 text-slate-300 ring-slate-500/25',
      dot: 'bg-slate-400',
    };

    var chip = document.createElement('span');
    chip.className =
      'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ' +
      meta.chip;

    var dot = document.createElement('span');
    dot.className = 'h-1.5 w-1.5 rounded-full ' + meta.dot;
    dot.setAttribute('aria-hidden', 'true');

    chip.appendChild(dot);
    chip.appendChild(document.createTextNode(meta.label));

    return chip;
  }

  function renderSkeleton() {
    for (var i = 0; i < 3; i += 1) {
      var card = document.createElement('div');
      card.className = 'animate-pulse rounded-2xl border border-white/5 bg-slate-900/40 p-5';
      card.innerHTML =
        '<div class="flex gap-4">' +
        '<div class="h-14 w-14 shrink-0 rounded-xl bg-white/5"></div>' +
        '<div class="flex-1 space-y-2.5">' +
        '<div class="h-3.5 w-1/3 rounded bg-white/5"></div>' +
        '<div class="h-3 w-1/2 rounded bg-white/5"></div>' +
        '<div class="h-3 w-2/3 rounded bg-white/5"></div>' +
        '</div></div>';
      el.list.appendChild(card);
    }
  }

  function showEmpty(title, message) {
    text(el.emptyTitle, title);
    text(el.emptyText, message);
    setHidden(el.emptyState, false);
  }

  /* ----------------------------------------------------------------------- */
  /* Actions                                                                 */
  /* ----------------------------------------------------------------------- */

  function canConfirm(appointment) {
    if (!user || appointment.status !== 'pending') {
      return false;
    }

    if (API.hasRole(user, 'receptionist')) {
      return true;
    }

    return Boolean(
      API.hasRole(user, 'doctor') &&
        appointment.doctor &&
        appointment.doctor.user &&
        appointment.doctor.user.id === user.id
    );
  }

  function canDelete() {
    return Boolean(user && API.hasRole(user, 'admin'));
  }

  function confirmAppointment(appointment, button) {
    if (actioning) {
      return;
    }

    actioning = true;
    button.disabled = true;
    button.textContent = 'Confirmation…';

    API.request('/appointments/' + appointment.id + '/confirm', { method: 'PATCH' })
      .then(function (payload) {
        var updated = unwrapItem(payload) || { status: 'confirmed' };

        appointments = appointments.map(function (item) {
          if (item.id !== appointment.id) {
            return item;
          }

          return Object.assign({}, item, updated, {
            status: updated.status || 'confirmed',
          });
        });

        renderAll();
        toast('Rendez-vous confirmé.', 'success');
      })
      .catch(function (error) {
        if (error.status === 401) {
          return;
        }

        renderAll();
        toast(errorMessage(error), 'error');
      })
      .finally(function () {
        actioning = false;
      });
  }

  function deleteAppointment(appointment, button) {
    if (actioning) {
      return;
    }

    var label = formatFullDate(appointment.scheduled_at);

    if (!window.confirm('Supprimer définitivement le rendez-vous du ' + label + ' ?')) {
      return;
    }

    actioning = true;
    button.disabled = true;
    button.textContent = 'Suppression…';

    API.request('/appointments/' + appointment.id, { method: 'DELETE' })
      .then(function () {
        appointments = appointments.filter(function (item) {
          return item.id !== appointment.id;
        });

        renderAll();
        toast('Rendez-vous supprimé.', 'success');
      })
      .catch(function (error) {
        if (error.status === 401) {
          return;
        }

        renderAll();
        toast(errorMessage(error), 'error');
      })
      .finally(function () {
        actioning = false;
      });
  }

  /* ----------------------------------------------------------------------- */
  /* Toast / bannière                                                        */
  /* ----------------------------------------------------------------------- */

  function toast(message, type) {
    if (!el.toast || !el.toastBox) {
      return;
    }

    el.toastBox.className =
      'rounded-xl border px-4 py-3 text-sm shadow-soft ' + (TOAST_STYLES[type] || TOAST_STYLES.info);

    text(el.toastText, message);
    setHidden(el.toast, false);

    if (toastTimer) {
      clearTimeout(toastTimer);
    }

    toastTimer = window.setTimeout(function () {
      setHidden(el.toast, true);
    }, 4000);
  }

  function showBanner(type, message) {
    if (!el.banner) {
      return;
    }

    el.banner.className = BANNER_STYLES[type] || BANNER_STYLES.info;
    text(el.bannerText, message);
    el.banner.classList.remove('hidden');
  }

  function hideBanner() {
    if (el.banner) {
      el.banner.classList.add('hidden');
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

  function text(node, value) {
    if (!node) {
      return;
    }

    node.textContent = value == null ? '' : String(value);
  }

  function setHidden(node, hidden) {
    if (node) {
      node.classList.toggle('hidden', hidden);
    }
  }

  function unwrapItem(payload) {
    if (payload && payload.data && payload.data.id != null) {
      return payload.data;
    }

    if (payload && payload.id != null) {
      return payload;
    }

    return null;
  }

  function unwrapList(payload) {
    if (Array.isArray(payload)) {
      return payload;
    }

    if (payload && Array.isArray(payload.data)) {
      return payload.data;
    }

    return [];
  }

  function doctorName(appointment) {
    if (appointment && appointment.doctor && appointment.doctor.user && appointment.doctor.user.name) {
      return appointment.doctor.user.name;
    }

    return 'Médecin';
  }

  function patientName(appointment) {
    if (appointment && appointment.patient && appointment.patient.user && appointment.patient.user.name) {
      return appointment.patient.user.name;
    }

    return null;
  }

  function isHistory(appointment) {
    var date = parseDate(appointment.scheduled_at);

    return Boolean(
      (date && date.getTime() < Date.now()) ||
        appointment.status === 'completed' ||
        appointment.status === 'cancelled'
    );
  }

  function dateValue(appointment) {
    var date = parseDate(appointment.scheduled_at);
    return date ? date.getTime() : 0;
  }

  function parseDate(value) {
    if (!value) {
      return null;
    }

    var date = new Date(value);

    return isNaN(date.getTime()) ? null : date;
  }

  function dateParts(date) {
    if (!date) {
      return { day: '—', month: '—', weekday: 'Date inconnue', time: '—' };
    }

    try {
      return {
        day: new Intl.DateTimeFormat('fr-FR', { day: 'numeric' }).format(date),
        month: new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(date).replace('.', ''),
        weekday: capitalize(new Intl.DateTimeFormat('fr-FR', { weekday: 'long' }).format(date)),
        time: new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(date),
      };
    } catch (error) {
      return { day: '—', month: '—', weekday: 'Date inconnue', time: '—' };
    }
  }

  function formatFullDate(value) {
    var date = parseDate(value);

    if (!date) {
      return '—';
    }

    try {
      var formatted = new Intl.DateTimeFormat('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);

      return capitalize(formatted);
    } catch (error) {
      return date.toLocaleString('fr-FR');
    }
  }

  function capitalize(value) {
    var string = String(value || '');
    return string.charAt(0).toUpperCase() + string.slice(1);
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
})();
