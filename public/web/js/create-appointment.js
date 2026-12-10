/**
 * Clinic API — création d'un rendez-vous (Phase 3).
 * Dépend de `js/api.js` (window.ClinicAPI) chargé avant ce fichier.
 *
 * - Page réservée aux patients (l'API accepte aussi le secrétariat,
 *   mais cette interface est volontairement limitée au rôle patient).
 * - Médecins : GET /api/doctors
 * - Création : POST /api/appointments  → 201, errors 409 / 422 / 403
 */
(function () {
  'use strict';

  var API = window.ClinicAPI;

  if (!API) {
    console.error('ClinicAPI introuvable : vérifie l’ordre de chargement de js/api.js et js/create-appointment.js.');
    return;
  }

  var LOGIN_PAGE = 'index.html';
  var APPOINTMENTS_PAGE = 'appointments.html';

  var ALERT_STYLES = {
    error: 'mt-5 flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-rose-200',
    warning: 'mt-5 flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-amber-200',
    info: 'mt-5 flex items-start gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sky-200',
  };

  var BANNER_STYLES = {
    warning: 'mb-5 flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-amber-200',
    error: 'mb-5 flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-rose-200',
    info: 'mb-5 flex items-start gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sky-200',
  };

  var FIELD_MAP = {
    doctor_id: { input: 'doctor-select', error: 'doctor-error' },
    scheduled_at: { input: 'datetime-input', error: 'datetime-error' },
    duration_minutes: { input: 'duration-select', error: 'duration-error' },
    notes: { input: 'notes-input', error: 'notes-error' },
  };

  var el = {};
  var user = null;
  var doctors = [];
  var doctorsFailed = false;
  var submitting = false;
  var allowed = false;
  var roleKnown = false;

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

    if (el.year) {
      el.year.textContent = String(new Date().getFullYear());
    }

    var cached = API.getUser();
    if (cached) {
      applyUser(cached);
    }

    if (roleKnown && !allowed) {
      blockPage(
        'Accès réservé aux patients',
        'La création d’un rendez-vous depuis cette interface est réservée aux comptes patients. Retourne à la liste des rendez-vous pour consulter ton planning.'
      );
      return;
    }

    prepareDatetime();
    updateNotesCount();
    updateSummary();
    loadDoctors();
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

    el.headerUserInitials = byId('header-user-initials');
    el.headerUserName = byId('header-user-name');
    el.headerUserRole = byId('header-user-role');

    el.formLayout = byId('form-layout');
    el.form = byId('appointment-form');
    el.formAlert = byId('form-alert');
    el.formAlertText = byId('form-alert-text');

    el.doctorSelect = byId('doctor-select');
    el.doctorError = byId('doctor-error');
    el.doctorsRetry = byId('doctors-retry');

    el.datetimeInput = byId('datetime-input');
    el.datetimeError = byId('datetime-error');

    el.durationSelect = byId('duration-select');
    el.durationError = byId('duration-error');

    el.notesInput = byId('notes-input');
    el.notesError = byId('notes-error');
    el.notesCount = byId('notes-count');

    el.submitButton = byId('submit-button');
    el.submitLabel = byId('submit-label');
    el.submitSpinner = byId('submit-spinner');

    el.summaryDoctor = byId('summary-doctor');
    el.summarySpecialty = byId('summary-specialty');
    el.summaryDatetime = byId('summary-datetime');
    el.summaryDuration = byId('summary-duration');
    el.summaryNotes = byId('summary-notes');

    el.successView = byId('success-view');
    el.successHeading = byId('success-heading');
    el.successDoctor = byId('success-doctor');
    el.successDatetime = byId('success-datetime');
    el.successDuration = byId('success-duration');
    el.successNotes = byId('success-notes');
    el.newAgain = byId('new-again');

    el.year = byId('year');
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
      });
    }

    if (el.form) {
      el.form.addEventListener('submit', handleSubmit);
    }

    if (el.doctorSelect) {
      el.doctorSelect.addEventListener('change', function () {
        clearFieldError('doctor_id');
        updateSummary();
      });
    }

    if (el.datetimeInput) {
      el.datetimeInput.addEventListener('input', function () {
        clearFieldError('scheduled_at');
        updateSummary();
      });
    }

    if (el.durationSelect) {
      el.durationSelect.addEventListener('change', function () {
        clearFieldError('duration_minutes');
        updateSummary();
      });
    }

    if (el.notesInput) {
      el.notesInput.addEventListener('input', function () {
        clearFieldError('notes');
        updateNotesCount();
        updateSummary();
      });
    }

    if (el.newAgain) {
      el.newAgain.addEventListener('click', resetForm);
    }

    if (el.doctorsRetry) {
      var retryDoctors = el.doctorsRetry.querySelector('button');
      if (retryDoctors) {
        retryDoctors.addEventListener('click', loadDoctors);
      }
    }

    window.addEventListener('clinic:unauthorized', redirectToLogin);

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        closeSidebar();
      }
    });
  }

  /* ----------------------------------------------------------------------- */
  /* Session / rôle                                                          */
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

    allowed = API.hasRole(user, 'patient');
    roleKnown = true;
  }

  function refreshUser() {
    API.request('/me')
      .then(function (payload) {
        var current = unwrapItem(payload);

        if (!current) {
          return;
        }

        API.updateUser(current);
        applyUser(current);

        if (!allowed) {
          blockPage(
            'Accès réservé aux patients',
            'Ton compte n’a pas le rôle patient : la création de rendez-vous est désactivée.'
          );
          return;
        }

        if (doctorsFailed) {
          loadDoctors();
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

  function blockPage(title, message) {
    allowed = false;

    if (el.formLayout) {
      el.formLayout.classList.add('hidden');
    }

    if (el.successView) {
      el.successView.classList.add('hidden');
    }

    showBanner('error', title + ' — ' + message);
    hideFormAlert();

    document.querySelectorAll('#appointment-form input, #appointment-form select, #appointment-form textarea, #appointment-form button').forEach(
      function (node) {
        node.disabled = true;
      }
    );

    if (el.submitButton) {
      el.submitButton.disabled = true;
    }
  }

  function handleLogout() {
    API.logout();
    redirectToLogin();
  }

  function redirectToLogin() {
    window.location.replace(LOGIN_PAGE);
  }

  /* ----------------------------------------------------------------------- */
  /* Médecins                                                                */
  /* ----------------------------------------------------------------------- */

  function loadDoctors() {
    if (!el.doctorSelect) {
      return;
    }

    doctorsFailed = false;
    setHidden(el.doctorsRetry, true);
    el.doctorSelect.disabled = true;
    el.doctorSelect.innerHTML = '<option value="">Chargement des médecins…</option>';

    API.request('/doctors')
      .then(function (payload) {
        doctors = unwrapList(payload);

        if (!doctors.length) {
          doctorsFailed = true;
          renderDoctorOptions([]);
          showDoctorsError('Aucun médecin n’est disponible pour le moment.');
          return;
        }

        renderDoctorOptions(doctors);
      })
      .catch(function (error) {
        if (error.status === 401) {
          return;
        }

        doctorsFailed = true;
        renderDoctorOptions([]);
        showDoctorsError(errorMessage(error));
        setHidden(el.doctorsRetry, false);
      })
      .finally(function () {
        el.doctorSelect.disabled = false;
        updateSummary();
      });
  }

  function renderDoctorOptions(items) {
    el.doctorSelect.replaceChildren();

    var placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = items.length ? 'Choisir un médecin…' : 'Aucun médecin disponible';
    el.doctorSelect.appendChild(placeholder);

    items.forEach(function (doctor) {
      var option = document.createElement('option');
      option.value = String(doctor.id);
      var name = doctor.user && doctor.user.name ? doctor.user.name : 'Médecin #' + doctor.id;
      option.textContent = doctor.specialty ? name + ' · ' + doctor.specialty : name;
      el.doctorSelect.appendChild(option);
    });
  }

  function showDoctorsError(message) {
    showFieldError('doctor_id', message || 'Impossible de charger la liste des médecins.');
    showFormAlert(message || 'Impossible de charger la liste des médecins.', 'error');
  }

  function selectedDoctor() {
    var value = el.doctorSelect ? el.doctorSelect.value : '';
    if (!value) {
      return null;
    }

    for (var i = 0; i < doctors.length; i += 1) {
      if (String(doctors[i].id) === String(value)) {
        return doctors[i];
      }
    }

    return null;
  }

  /* ----------------------------------------------------------------------- */
  /* Formulaire                                                              */
  /* ----------------------------------------------------------------------- */

  function prepareDatetime() {
    if (!el.datetimeInput) {
      return;
    }

    var now = new Date();
    el.datetimeInput.min = toLocalInput(now);

    if (!el.datetimeInput.value) {
      el.datetimeInput.value = toLocalInput(nextSlot(now));
    }
  }

  function nextSlot(date) {
    var slot = new Date(date.getTime() + 60 * 60 * 1000);
    var minutes = slot.getMinutes();

    if (minutes === 0) {
      // déjà aligné sur l'heure pile
    } else if (minutes <= 30) {
      slot.setMinutes(30, 0, 0);
    } else {
      slot.setMinutes(0, 0, 0);
      slot.setHours(slot.getHours() + 1);
    }

    return slot;
  }

  function toLocalInput(date) {
    function pad(value) {
      return String(value).padStart(2, '0');
    }

    return (
      date.getFullYear() +
      '-' +
      pad(date.getMonth() + 1) +
      '-' +
      pad(date.getDate()) +
      'T' +
      pad(date.getHours()) +
      ':' +
      pad(date.getMinutes())
    );
  }

  function updateNotesCount() {
    if (!el.notesInput || !el.notesCount) {
      return;
    }

    var length = el.notesInput.value.length;
    el.notesCount.textContent = length + ' / 500';
    el.notesCount.className =
      length > 450
        ? 'text-[11px] font-medium text-amber-300'
        : 'text-[11px] font-medium text-slate-500';
  }

  function updateSummary() {
    var doctor = selectedDoctor();

    if (doctor) {
      text(el.summaryDoctor, (doctor.user && doctor.user.name) || 'Médecin #' + doctor.id);
      text(el.summarySpecialty, doctor.specialty || '');
    } else {
      text(el.summaryDoctor, '—');
      text(el.summarySpecialty, '');
    }

    var raw = el.datetimeInput ? el.datetimeInput.value : '';
    var date = parseDate(raw);
    text(el.summaryDatetime, date ? formatFullDate(date) : '—');

    text(el.summaryDuration, durationLabel(el.durationSelect ? el.durationSelect.value : '30'));

    var notes = el.notesInput ? el.notesInput.value.trim() : '';
    text(el.summaryNotes, notes || 'Aucune note');
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (!allowed || submitting) {
      return;
    }

    hideFormAlert();
    clearAllFieldErrors();

    var payload = readPayload();
    var localError = validate(payload);

    if (localError) {
      showFormAlert(localError.message, 'warning');
      if (localError.field) {
        showFieldError(localError.field, localError.message);
      }
      return;
    }

    submit(payload);
  }

  function readPayload() {
    var datetime = el.datetimeInput ? el.datetimeInput.value : '';
    var date = parseDate(datetime);
    var notes = el.notesInput ? el.notesInput.value.trim() : '';

    return {
      doctor_id: el.doctorSelect && el.doctorSelect.value ? Number(el.doctorSelect.value) : null,
      scheduled_at: date ? date.toISOString() : null,
      duration_minutes: el.durationSelect ? Number(el.durationSelect.value) : 30,
      notes: notes ? notes : null,
      local: {
        doctorName: (selectedDoctor() && selectedDoctor().user && selectedDoctor().user.name) || null,
        specialty: (selectedDoctor() && selectedDoctor().specialty) || null,
        date: date,
      },
    };
  }

  function validate(payload) {
    if (!payload.doctor_id) {
      return { field: 'doctor_id', message: 'Choisis un médecin pour continuer.' };
    }

    if (doctorsFailed) {
      return { field: 'doctor_id', message: 'La liste des médecins n’a pas pu être chargée.' };
    }

    if (!payload.scheduled_at) {
      return { field: 'scheduled_at', message: 'Choisis une date et une heure valides.' };
    }

    if (payload.local.date.getTime() <= Date.now()) {
      return { field: 'scheduled_at', message: 'Le créneau doit être situé dans le futur.' };
    }

    if (
      payload.duration_minutes < 15 ||
      payload.duration_minutes > 120 ||
      isNaN(payload.duration_minutes)
    ) {
      return { field: 'duration_minutes', message: 'La durée doit être comprise entre 15 et 120 minutes.' };
    }

    if (payload.notes && payload.notes.length > 500) {
      return { field: 'notes', message: 'Les notes ne peuvent pas dépasser 500 caractères.' };
    }

    return null;
  }

  function submit(payload) {
    submitting = true;
    setSubmitting(true);

    var body = {
      doctor_id: payload.doctor_id,
      scheduled_at: payload.scheduled_at,
      duration_minutes: payload.duration_minutes,
    };

    if (payload.notes) {
      body.notes = payload.notes;
    }

    API.request('/appointments', { method: 'POST', body: body })
      .then(function (response) {
        var created = unwrapItem(response) || {};

        var doctorName =
          (created.doctor && created.doctor.user && created.doctor.user.name) ||
          payload.local.doctorName ||
          'Médecin';
        var specialty = (created.doctor && created.doctor.specialty) || payload.local.specialty || '';
        var date = parseDate(created.scheduled_at) || payload.local.date;
        var duration = created.duration_minutes || payload.duration_minutes;
        var notes = created.notes != null ? created.notes : payload.notes;

        showSuccess({
          doctor: doctorName,
          specialty: specialty,
          date: date,
          duration: duration,
          notes: notes,
        });
      })
      .catch(function (error) {
        if (error.status === 401) {
          return;
        }

        handleCreateError(error);
      })
      .finally(function () {
        submitting = false;
        setSubmitting(false);
      });
  }

  function handleCreateError(error) {
    if (error.status === 409 || (error.code && String(error.code).indexOf('DOCTOR_UNAVAILABLE') !== -1)) {
      showFormAlert(
        'Ce créneau est déjà réservé pour ce médecin. Choisis une autre date ou une autre heure.',
        'error'
      );
      showFieldError('scheduled_at', 'Créneau indisponible.');
      return;
    }

    if (error.status === 403) {
      var message = 'Ton rôle ne permet pas de créer un rendez-vous.';
      showFormAlert(message, 'error');
      return;
    }

    if (error.status === 422) {
      applyValidationErrors(error);
      return;
    }

    showFormAlert(errorMessage(error), 'error');
  }

  function applyValidationErrors(error) {
    var hasField = false;

    Object.keys(FIELD_MAP).forEach(function (field) {
      var message = error.fieldError(field);

      if (message) {
        hasField = true;
        showFieldError(field, message);
      }
    });

    if (!hasField) {
      showFormAlert(errorMessage(error), 'error');
      return;
    }

    var first = Object.keys(FIELD_MAP).filter(function (field) {
      return Boolean(error.fieldError(field));
    })[0];

    showFormAlert('Certains champs doivent être corrigés avant l’envoi.', 'warning');

    var node = byId(FIELD_MAP[first].input);
    if (node && typeof node.focus === 'function') {
      node.focus();
    }
  }

  function showSuccess(detail) {
    text(el.successDoctor, detail.specialty ? detail.doctor + ' · ' + detail.specialty : detail.doctor);
    text(el.successDatetime, detail.date ? formatFullDate(detail.date) : '—');
    text(el.successDuration, durationLabel(detail.duration));
    text(el.successNotes, detail.notes || 'Aucune note');

    if (el.formLayout) {
      el.formLayout.classList.add('hidden');
    }

    if (el.successView) {
      el.successView.classList.remove('hidden');
    }

    hideBanner();
    hideFormAlert();

    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (el.successHeading && typeof el.successHeading.focus === 'function') {
      el.successHeading.focus({ preventScroll: true });
    }
  }

  function resetForm() {
    if (el.form) {
      el.form.reset();
    }

    clearAllFieldErrors();
    hideFormAlert();

    if (el.durationSelect) {
      el.durationSelect.value = '30';
    }

    prepareDatetime();
    updateNotesCount();
    updateSummary();

    if (el.successView) {
      el.successView.classList.add('hidden');
    }

    if (el.formLayout) {
      el.formLayout.classList.remove('hidden');
    }

    if (el.doctorSelect && !doctorsFailed) {
      el.doctorSelect.value = '';
    }

    if (el.doctorSelect && typeof el.doctorSelect.focus === 'function') {
      el.doctorSelect.focus();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setSubmitting(state) {
    if (el.submitButton) {
      el.submitButton.disabled = state;
    }

    if (el.submitSpinner) {
      el.submitSpinner.classList.toggle('hidden', !state);
    }

    if (el.submitLabel) {
      el.submitLabel.textContent = state ? 'Envoi…' : 'Confirmer la demande';
    }
  }

  /* ----------------------------------------------------------------------- */
  /* Erreurs de champ                                                        */
  /* ----------------------------------------------------------------------- */

  function showFieldError(field, message) {
    var entry = FIELD_MAP[field];
    if (!entry) {
      return;
    }

    var errorNode = byId(entry.error);
    var inputNode = byId(entry.input);

    if (errorNode) {
      errorNode.textContent = message;
      errorNode.classList.remove('hidden');
    }

    if (inputNode) {
      inputNode.classList.add('input-invalid');
      inputNode.setAttribute('aria-invalid', 'true');
    }
  }

  function clearFieldError(field) {
    var entry = FIELD_MAP[field];
    if (!entry) {
      return;
    }

    var errorNode = byId(entry.error);
    var inputNode = byId(entry.input);

    if (errorNode) {
      errorNode.textContent = '';
      errorNode.classList.add('hidden');
    }

    if (inputNode) {
      inputNode.classList.remove('input-invalid');
      inputNode.removeAttribute('aria-invalid');
    }
  }

  function clearAllFieldErrors() {
    Object.keys(FIELD_MAP).forEach(clearFieldError);
  }

  function showFormAlert(message, type) {
    if (!el.formAlert) {
      return;
    }

    el.formAlert.className = ALERT_STYLES[type] || ALERT_STYLES.error;
    text(el.formAlertText, message);
  }

  function hideFormAlert() {
    if (el.formAlert) {
      el.formAlert.classList.add('hidden');
    }
  }

  /* ----------------------------------------------------------------------- */
  /* Bannière / toast                                                        */
  /* ----------------------------------------------------------------------- */

  function showBanner(type, message) {
    if (!el.banner) {
      return;
    }

    el.banner.className = BANNER_STYLES[type] || BANNER_STYLES.info;
    text(el.bannerText, message);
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

  function parseDate(value) {
    if (!value) {
      return null;
    }

    var date = new Date(value);

    return isNaN(date.getTime()) ? null : date;
  }

  function formatFullDate(date) {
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

  function durationLabel(minutes) {
    var value = Number(minutes);

    if (isNaN(value) || value <= 0) {
      return '—';
    }

    if (value < 60) {
      return value + ' minutes';
    }

    var hours = Math.floor(value / 60);
    var rest = value % 60;
    var label = hours === 1 ? '1 heure' : hours + ' heures';

    return rest ? label + ' ' + rest + ' min' : label;
  }

  function errorMessage(error) {
    if (error && error.status === 0) {
      return 'Impossible de joindre l’API. Vérifie que le serveur Laravel est démarré.';
    }

    return (error && error.message) || 'Une erreur est survenue.';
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
