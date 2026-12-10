/**
 * Clinic API — client HTTP et gestion de session.
 *
 * Helpers communs réutilisés par les pages des phases suivantes.
 * Aucune dépendance externe : ce fichier expose `window.ClinicAPI`.
 *
 * Configuration de l'URL de l'API, par ordre de priorité :
 *   1. `window.CLINIC_API_BASE_URL = 'https://mon-api.test/api'` avant ce script ;
 *   2. la balise `<meta name="clinic-api-base" content="/api">` ;
 *   3. `/api` (même origine) ;
 *   4. `http://127.0.0.1:8000/api` si la page est ouverte en `file://`.
 */
(function (global) {
  'use strict';

  var TOKEN_KEY = 'clinic.token';
  var USER_KEY = 'clinic.user';
  var DEFAULT_TIMEOUT = 15000;

  var ROLE_LABELS = {
    admin: 'Administrateur',
    doctor: 'Médecin',
    receptionist: 'Secrétariat',
    patient: 'Patient',
  };

  /* ----------------------------------------------------------------------- */
  /* Configuration                                                           */
  /* ----------------------------------------------------------------------- */

  function normalizeBase(value) {
    return String(value || '').trim().replace(/\/+$/, '');
  }

  function resolveBaseUrl() {
    if (global.CLINIC_API_BASE_URL) {
      return normalizeBase(global.CLINIC_API_BASE_URL);
    }

    if (global.document && typeof global.document.querySelector === 'function') {
      var meta = global.document.querySelector('meta[name="clinic-api-base"]');
      if (meta && meta.getAttribute('content')) {
        return normalizeBase(meta.getAttribute('content'));
      }
    }

    if (global.location && global.location.protocol === 'file:') {
      return 'http://127.0.0.1:8000/api';
    }

    return '/api';
  }

  /* ----------------------------------------------------------------------- */
  /* Stockage local (tolérant aux navigateurs qui le désactivent)            */
  /* ----------------------------------------------------------------------- */

  function storageGet(key) {
    try {
      return global.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      global.localStorage.setItem(key, value);
    } catch (error) {
      /* stockage indisponible : la session restera en mémoire pour la page */
    }
  }

  function storageRemove(key) {
    try {
      global.localStorage.removeItem(key);
    } catch (error) {
      /* ignoré */
    }
  }

  /* ----------------------------------------------------------------------- */
  /* Erreurs API                                                             */
  /* ----------------------------------------------------------------------- */

  function ApiError(message, meta) {
    Error.call(this, message);
    this.name = 'ApiError';
    this.message = message || 'Une erreur est survenue.';

    var data = meta || {};
    this.status = data.status || 0;
    this.code = data.code || null;
    this.errors = data.errors || null;
    this.payload = data.payload || null;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ApiError);
    }
  }

  ApiError.prototype = Object.create(Error.prototype);
  ApiError.prototype.constructor = ApiError;

  ApiError.prototype.isNetworkError = function () {
    return this.status === 0;
  };

  ApiError.prototype.isValidationError = function () {
    return this.status === 422;
  };

  ApiError.prototype.isUnauthorized = function () {
    return this.status === 401;
  };

  ApiError.prototype.isForbidden = function () {
    return this.status === 403;
  };

  ApiError.prototype.isConflict = function () {
    return this.status === 409;
  };

  /**
   * Première erreur de validation pour un champ donné (format Laravel 422).
   * @param {string} field
   * @returns {string|null}
   */
  ApiError.prototype.fieldError = function (field) {
    if (!this.errors || !this.errors[field] || !this.errors[field].length) {
      return null;
    }
    return this.errors[field][0];
  };

  /* ----------------------------------------------------------------------- */
  /* Session                                                                 */
  /* ----------------------------------------------------------------------- */

  function getToken() {
    return storageGet(TOKEN_KEY);
  }

  function getUser() {
    var raw = storageGet(USER_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }

  function setSession(token, user) {
    storageSet(TOKEN_KEY, token);
    storageSet(USER_KEY, JSON.stringify(user || null));
  }

  function updateUser(user) {
    storageSet(USER_KEY, JSON.stringify(user || null));
  }

  function clearSession() {
    storageRemove(TOKEN_KEY);
    storageRemove(USER_KEY);
  }

  function isAuthenticated() {
    return Boolean(getToken());
  }

  function roleLabel(role) {
    return ROLE_LABELS[role] || role || 'Utilisateur';
  }

  function roleLabels(user) {
    var roles = user && Array.isArray(user.roles) ? user.roles : [];
    return roles.map(roleLabel);
  }

  function hasRole(user, role) {
    return Boolean(user && Array.isArray(user.roles) && user.roles.indexOf(role) !== -1);
  }

  /* ----------------------------------------------------------------------- */
  /* Événements applicatifs                                                  */
  /* ----------------------------------------------------------------------- */

  function emit(name, detail) {
    if (typeof global.CustomEvent !== 'function' || typeof global.dispatchEvent !== 'function') {
      return;
    }
    global.dispatchEvent(new global.CustomEvent(name, { detail: detail }));
  }

  /* ----------------------------------------------------------------------- */
  /* Requête HTTP                                                            */
  /* ----------------------------------------------------------------------- */

  /**
   * Exécute une requête JSON vers l'API.
   *
   * @param {string} path Chemin relatif (`/auth/login`) ou URL absolue.
   * @param {object} [options]
   * @param {string} [options.method=GET]
   * @param {object|FormData|null} [options.body]
   * @param {boolean} [options.auth=true] Ajoute le token Bearer.
   * @param {object} [options.headers]
   * @param {number} [options.timeout=15000]
   * @param {AbortSignal} [options.signal]
   * @returns {Promise<*>} Corps JSON décodé (ou null pour un 204).
   */
  async function request(path, options) {
    var opts = options || {};
    var method = (opts.method || 'GET').toUpperCase();
    var authenticated = opts.auth !== false;
    var base = resolveBaseUrl();
    var url = /^https?:\/\//i.test(path)
      ? path
      : base + (path.charAt(0) === '/' ? path : '/' + path);

    var headers = Object.assign({ Accept: 'application/json' }, opts.headers || {});
    var body = opts.body;

    if (
      body !== undefined &&
      body !== null &&
      !(typeof FormData !== 'undefined' && body instanceof FormData)
    ) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }

    var token = getToken();
    if (authenticated && token) {
      headers.Authorization = 'Bearer ' + token;
    }

    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, opts.timeout || DEFAULT_TIMEOUT);

    if (opts.signal) {
      if (opts.signal.aborted) {
        controller.abort();
      } else {
        opts.signal.addEventListener(
          'abort',
          function () {
            controller.abort();
          },
          { once: true }
        );
      }
    }

    var response;
    try {
      response = await fetch(url, {
        method: method,
        headers: headers,
        body: body,
        mode: 'cors',
        credentials: 'omit',
        signal: controller.signal,
      });
    } catch (error) {
      clearTimeout(timer);
      if (error && error.name === 'AbortError') {
        throw new ApiError('Le serveur met trop de temps à répondre.', {
          status: 0,
          payload: error,
        });
      }
      throw new ApiError(
        'Impossible de joindre l’API. Vérifie que le serveur Laravel est démarré.',
        { status: 0, payload: error }
      );
    }

    clearTimeout(timer);

    var text = await response.text();
    var data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (error) {
        data = text;
      }
    }

    if (!response.ok) {
      var payload = data && typeof data === 'object' ? data : {};
      var error = new ApiError(
        payload.message || 'Erreur HTTP ' + response.status + '.',
        {
          status: response.status,
          code: payload.code || null,
          errors: payload.errors || null,
          payload: data,
        }
      );

      if (response.status === 401) {
        clearSession();
        emit('clinic:unauthorized', error);
      }

      throw error;
    }

    return data;
  }

  /* ----------------------------------------------------------------------- */
  /* Endpoints d'authentification                                            */
  /* ----------------------------------------------------------------------- */

  async function login(email, password) {
    var data = await request('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email: email, password: password },
    });

    if (!data || !data.token || !data.user) {
      throw new ApiError('La réponse de connexion est invalide.', {
        status: 0,
        payload: data,
      });
    }

    setSession(data.token, data.user);
    emit('clinic:login', data.user);

    return data.user;
  }

  async function me() {
    var user = await request('/me');
    if (user) {
      updateUser(user);
    }
    return user;
  }

  function logout() {
    clearSession();
    emit('clinic:logout');
  }

  /* ----------------------------------------------------------------------- */
  /* Export                                                                  */
  /* ----------------------------------------------------------------------- */

  global.ClinicAPI = {
    ApiError: ApiError,
    request: request,
    login: login,
    me: me,
    logout: logout,
    getToken: getToken,
    getUser: getUser,
    setSession: setSession,
    updateUser: updateUser,
    clearSession: clearSession,
    isAuthenticated: isAuthenticated,
    roleLabel: roleLabel,
    roleLabels: roleLabels,
    hasRole: hasRole,
    getApiBase: resolveBaseUrl,
  };
})(window);
