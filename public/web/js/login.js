/**
 * Clinic API — page de connexion (Phase 1).
 * Dépend de `js/api.js` (window.ClinicAPI) chargé avant ce fichier.
 */
(function () {
  'use strict';

  var API = window.ClinicAPI;

  if (!API) {
    // Le script api.js doit être chargé avant login.js (attribut defer conservé).
    console.error('ClinicAPI introuvable : vérifie l’ordre de chargement de js/api.js et js/login.js.');
    return;
  }

  var ROLE_STYLES = {
    admin: 'bg-rose-500/10 text-rose-300 ring-rose-500/25',
    doctor: 'bg-sky-500/10 text-sky-300 ring-sky-500/25',
    receptionist: 'bg-amber-500/10 text-amber-300 ring-amber-500/25',
    patient: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/25',
    default: 'bg-slate-500/10 text-slate-300 ring-slate-500/25',
  };

  var ALERT_STYLES = {
    error: 'mt-5 flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-rose-200',
    warning: 'mt-5 flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-amber-200',
    success: 'mt-5 flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-emerald-200',
    info: 'mt-5 flex items-start gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sky-200',
  };

  var SUCCESS_NOTICE_STYLES = {
    warning: 'mt-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-200',
    info: 'mt-4 flex items-start gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-sky-200',
  };

  var el = {};
  var submitting = false;

  document.addEventListener('DOMContentLoaded', init);

  /* ----------------------------------------------------------------------- */
  /* Initialisation                                                          */
  /* ----------------------------------------------------------------------- */

  function init() {
    cacheElements();

    if (!el.form) {
      return;
    }

    bindEvents();

    if (el.apiBase) {
      el.apiBase.textContent = API.getApiBase();
    }

    if (el.year) {
      el.year.textContent = String(new Date().getFullYear());
    }

    var cachedUser = API.getUser();

    if (!API.isAuthenticated()) {
      renderLogin();
      return;
    }

    if (cachedUser) {
      renderSuccess(cachedUser, { pending: true, focus: false });
    }

    API.me()
      .then(function (user) {
        // Session valide : accès direct au tableau de bord.
        try { API.updateUser(user && user.data ? user.data : user); } catch (e) {}
        window.location.replace('dashboard.html');
      })
      .catch(function (error) {
        if (error.status === 401) {
          API.logout();
          renderLogin();
          showAlert('Ta session a expiré. Merci de te reconnecter.', 'warning');
          return;
        }

        if (cachedUser) {
          // Hors ligne mais session locale présente : on laisse le dashboard gérer.
          window.location.replace('dashboard.html');
          return;
        }

        renderLogin();
        showAlert(error.message || 'Impossible de vérifier la session.', 'error');
      });
  }

  function cacheElements() {
    el.loginView = document.getElementById('login-view');
    el.successView = document.getElementById('success-view');
    el.form = document.getElementById('login-form');

    el.email = document.getElementById('email');
    el.emailError = document.getElementById('email-error');
    el.password = document.getElementById('password');
    el.passwordError = document.getElementById('password-error');
    el.togglePassword = document.getElementById('toggle-password');
    el.eyeOpen = document.getElementById('eye-open');
    el.eyeClosed = document.getElementById('eye-closed');

    el.submitButton = document.getElementById('submit-button');
    el.submitLabel = document.getElementById('submit-label');
    el.submitSpinner = document.getElementById('submit-spinner');
    el.submitArrow = document.getElementById('submit-arrow');

    el.alert = document.getElementById('form-alert');
    el.alertText = document.getElementById('form-alert-text');
    el.apiBase = document.getElementById('api-base');
    el.year = document.getElementById('year');

    el.successHeading = document.getElementById('success-heading');
    el.successName = document.getElementById('success-name');
    el.successInitials = document.getElementById('success-initials');
    el.successEmail = document.getElementById('success-email');
    el.successRoles = document.getElementById('success-roles');
    el.successToken = document.getElementById('success-token');
    el.successAlert = document.getElementById('success-alert');
    el.successAlertText = document.getElementById('success-alert-text');
    el.logoutButton = document.getElementById('logout-button');
  }

  /* ----------------------------------------------------------------------- */
  /* Écouteurs                                                               */
  /* ----------------------------------------------------------------------- */

  function bindEvents() {
    el.form.addEventListener('submit', handleSubmit);
    el.togglePassword.addEventListener('click', togglePassword);
    el.logoutButton.addEventListener('click', handleLogout);

    [el.email, el.password].forEach(function (input) {
      input.addEventListener('input', function () {
        clearFieldError(input === el.email ? 'email' : 'password');
        hideAlert();
      });
    });

    document.querySelectorAll('[data-demo-email]').forEach(function (button) {
      button.addEventListener('click', function () {
        el.email.value = button.getAttribute('data-demo-email') || '';
        el.password.value = 'password';
        clearFieldErrors();
        hideAlert();
        resetPasswordVisibility();
        el.password.focus();

        button.classList.add('ring-2', 'ring-emerald-400/50');
        window.setTimeout(function () {
          button.classList.remove('ring-2', 'ring-emerald-400/50');
        }, 650);
      });
    });
  }

  /* ----------------------------------------------------------------------- */
  /* Soumission du formulaire                                                */
  /* ----------------------------------------------------------------------- */

  function handleSubmit(event) {
    event.preventDefault();

    if (submitting) {
      return;
    }

    clearFieldErrors();
    hideAlert();

    var email = el.email.value.trim();
    var password = el.password.value;
    var valid = true;

    if (!email) {
      showFieldError('email', 'L’adresse e-mail est obligatoire.');
      valid = false;
    } else if (!isValidEmail(email)) {
      showFieldError('email', 'Saisis une adresse e-mail valide.');
      valid = false;
    }

    if (!password) {
      showFieldError('password', 'Le mot de passe est obligatoire.');
      valid = false;
    }

    if (!valid) {
      var firstInvalid = document.querySelector('.input-invalid');
      (firstInvalid || el.email).focus();
      return;
    }

    setSubmitting(true);

    API.login(email, password)
      .then(function (user) {
        el.form.reset();
        resetPasswordVisibility();
        hideAlert();
        // Redirection vers le tableau de bord (Phase 2/3).
        window.location.replace('dashboard.html');
      })
      .catch(function (error) {
        if (error.status === 422) {
          var message = 'Adresse e-mail ou mot de passe incorrect.';
          showFieldError('email', message);
          showAlert(message, 'error');
          el.password.value = '';
          el.password.focus();
        } else if (error.status === 429) {
          showAlert('Trop de tentatives. Réessaie dans un instant.', 'error');
        } else if (error.status === 0) {
          showAlert(
            error.message || 'Impossible de joindre l’API. Vérifie que le serveur est démarré.',
            'error'
          );
        } else {
          showAlert(error.message || 'Connexion impossible.', 'error');
        }
      })
      .finally(function () {
        setSubmitting(false);
      });
  }

  function setSubmitting(state) {
    submitting = state;

    if (!el.submitButton) {
      return;
    }

    el.submitButton.disabled = state;
    el.submitButton.setAttribute('aria-busy', state ? 'true' : 'false');

    if (state) {
      el.submitLabel.textContent = 'Connexion en cours…';
      el.submitSpinner.classList.remove('hidden');
      el.submitArrow.classList.add('hidden');
    } else {
      el.submitLabel.textContent = 'Se connecter';
      el.submitSpinner.classList.add('hidden');
      el.submitArrow.classList.remove('hidden');
    }
  }

  /* ----------------------------------------------------------------------- */
  /* Affichage / bascule des vues                                            */
  /* ----------------------------------------------------------------------- */

  function renderLogin(options) {
    var opts = options || {};

    resetPasswordVisibility();
    hideSuccessNotice();

    el.successView.classList.add('hidden');
    el.loginView.classList.remove('hidden');
    el.loginView.classList.remove('fade-in');
    void el.loginView.offsetWidth;
    el.loginView.classList.add('fade-in');

    if (opts.focus) {
      el.email.focus();
    }
  }

  function renderSuccess(user, options) {
    var opts = options || {};

    if (!user) {
      return;
    }

    el.loginView.classList.add('hidden');
    el.successView.classList.remove('hidden');
    el.successView.classList.remove('fade-in');
    void el.successView.offsetWidth;
    el.successView.classList.add('fade-in');

    if (el.successName) {
      el.successName.textContent = user.name || 'Utilisateur';
    }

    if (el.successEmail) {
      el.successEmail.textContent = user.email || '—';
    }

    if (el.successInitials) {
      el.successInitials.textContent = initials(user.name);
    }

    if (el.successRoles) {
      el.successRoles.replaceChildren();

      var roles = Array.isArray(user.roles) ? user.roles : [];

      if (!roles.length) {
        el.successRoles.appendChild(createRoleChip('Utilisateur', ROLE_STYLES.default));
      } else {
        roles.forEach(function (role) {
          el.successRoles.appendChild(
            createRoleChip(API.roleLabel(role), ROLE_STYLES[role] || ROLE_STYLES.default)
          );
        });
      }
    }

    if (el.successToken) {
      el.successToken.textContent = opts.pending
        ? 'Vérification de la session en cours…'
        : 'Token Sanctum enregistré localement.';
    }

    if (!opts.pending) {
      hideSuccessNotice();
    }

    if (opts.focus && el.successHeading) {
      try {
        el.successHeading.focus({ preventScroll: true });
      } catch (error) {
        el.successHeading.focus();
      }
    }
  }

  function createRoleChip(label, styles) {
    var chip = document.createElement('span');
    chip.className = 'role-chip ring-1 ring-inset ' + styles;
    chip.textContent = label;
    return chip;
  }

  function handleLogout() {
    API.logout();
    el.form.reset();
    clearFieldErrors();
    hideAlert();
    renderLogin({ focus: true });
    showAlert('Déconnexion effectuée. À bientôt !', 'success');
  }

  /* ----------------------------------------------------------------------- */
  /* Mot de passe                                                            */
  /* ----------------------------------------------------------------------- */

  function togglePassword() {
    var willShow = el.password.type === 'password';

    el.password.type = willShow ? 'text' : 'password';
    el.togglePassword.setAttribute(
      'aria-label',
      willShow ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
    );
    el.eyeOpen.classList.toggle('hidden', willShow);
    el.eyeClosed.classList.toggle('hidden', !willShow);
    el.password.focus();
  }

  function resetPasswordVisibility() {
    if (!el.password) {
      return;
    }

    el.password.type = 'password';
    el.togglePassword.setAttribute('aria-label', 'Afficher le mot de passe');
    el.eyeOpen.classList.remove('hidden');
    el.eyeClosed.classList.add('hidden');
  }

  /* ----------------------------------------------------------------------- */
  /* Alertes et erreurs de champ                                             */
  /* ----------------------------------------------------------------------- */

  function showAlert(message, type) {
    if (!el.alert || !el.alertText) {
      return;
    }

    el.alert.className = ALERT_STYLES[type] || ALERT_STYLES.error;
    el.alertText.textContent = message;
    el.alert.classList.remove('hidden');

    if (type !== 'success') {
      el.alert.classList.remove('shake');
      void el.alert.offsetWidth;
      el.alert.classList.add('shake');
    }
  }

  function hideAlert() {
    if (!el.alert) {
      return;
    }

    el.alert.classList.add('hidden');
    el.alert.classList.remove('shake');
  }

  function showSuccessNotice(message, type) {
    if (!el.successAlert || !el.successAlertText) {
      return;
    }

    el.successAlert.className = SUCCESS_NOTICE_STYLES[type] || SUCCESS_NOTICE_STYLES.warning;
    el.successAlertText.textContent = message;
  }

  function hideSuccessNotice() {
    if (!el.successAlert) {
      return;
    }

    el.successAlert.className = 'mt-4 hidden';
  }

  function showFieldError(field, message) {
    var input = field === 'email' ? el.email : el.password;
    var errorEl = field === 'email' ? el.emailError : el.passwordError;

    if (!input || !errorEl) {
      return;
    }

    errorEl.textContent = message;
    errorEl.classList.remove('hidden');
    input.classList.add('input-invalid');
    input.setAttribute('aria-invalid', 'true');
  }

  function clearFieldError(field) {
    var input = field === 'email' ? el.email : el.password;
    var errorEl = field === 'email' ? el.emailError : el.passwordError;

    if (!input || !errorEl) {
      return;
    }

    errorEl.textContent = '';
    errorEl.classList.add('hidden');
    input.classList.remove('input-invalid');
    input.removeAttribute('aria-invalid');
  }

  function clearFieldErrors() {
    clearFieldError('email');
    clearFieldError('password');
  }

  /* ----------------------------------------------------------------------- */
  /* Utilitaires                                                             */
  /* ----------------------------------------------------------------------- */

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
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
