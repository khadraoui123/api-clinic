# API Clinic — Gestion de clinique médicale

API REST de gestion de rendez-vous médicaux construite avec **Laravel 13**, **Sanctum**, **spatie/laravel-permission** et **Pest**. Le projet couvre les trois phases du brief : socle technique et base de données, endpoints métier sécurisés, puis documentation et livraison.

**Stack :** Laravel 13.46 · PHP 8.3+ · SQLite · Sanctum 4.5 · spatie/laravel-permission 8.6 · Pest 4.7

[![Screenshots](https://img.shields.io/badge/screenshots-10-blueviolet)](docs/screenshots/)

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Aperçu](#aperçu)
- [Interface Web (Bonus)](#interface-web-bonus)
- [Stack technique](#stack-technique)
- [Architecture du projet](#architecture-du-projet)
- [Choix d'architecture](#choix-darchitecture)
- [Modèle de données](#modèle-de-données)
- [Rôles et permissions](#rôles-et-permissions)
- [Installation](#installation)
- [Configuration](#configuration)
- [Migrations et données de démonstration](#migrations-et-données-de-démonstration)
- [Endpoints de l'API](#endpoints-de-lapi)
- [Format des réponses et codes d'erreur](#format-des-réponses-et-codes-derreur)
- [Exemples cURL](#exemples-curl)
- [Tests](#tests)
- [Collection Postman](#collection-postman)
- [Git et version](#git-et-version)
- [Limites et perspectives](#limites-et-perspectives)

---

## Fonctionnalités

- Authentification par token personnel **Laravel Sanctum** (`POST /api/auth/login`).
- Quatre rôles métier : `admin`, `doctor`, `receptionist`, `patient`.
- Profil utilisateur courant avec son profil médecin ou patient (`GET /api/me`).
- Annuaire des médecins filtrable par spécialité (`GET /api/doctors?specialty=...`).
- Création de rendez-vous par un patient ou un secrétariat, avec **détection de conflit horaire**.
- Confirmation d'un rendez-vous par le médecin concerné ou le secrétariat.
- Liste des rendez-vous **automatiquement filtrée selon le rôle** de l'appelant.
- Création d'ordonnance par le médecin propriétaire, uniquement sur un rendez-vous confirmé.
- Historique médical complet d'un patient (rendez-vous + ordonnances).
- Suppression logique (`soft delete`) d'un rendez-vous par un administrateur.
- Réponses normalisées par des **API Resources** et validation par des **Form Requests**.
- Autorisation centralisée par **Policy** et middlewares de rôles.
- **11 tests Pest** (83 assertions) couvrant l'authentification, les rendez-vous, les conflits, le scoping et les ordonnances.

---

## 📸 Aperçu

### Authentification
<p align="center">
  <img src="docs/screenshots/01-login-success.png" alt="Login success" width="700">
  <br>
  <em>POST /api/auth/login → token Sanctum + profil utilisateur</em>
</p>

### Détection de conflit (business logic)
<p align="center">
  <img src="docs/screenshots/02-conflict-409.png" alt="Conflict 409" width="700">
  <br>
  <em>Deuxième réservation au même créneau → 409 DOCTOR_UNAVAILABLE</em>
</p>

### Autorisation fine-grained (Policies)
<p align="center">
  <img src="docs/screenshots/03-prescription-403.png" alt="Prescription forbidden" width="700">
  <br>
  <em>Prescription sur RDV non confirmé → 403 APPOINTMENT_NOT_CONFIRMED</em>
</p>

### Tests automatisés
<p align="center">
  <img src="docs/screenshots/04-pest-tests.png" alt="Pest tests 11 passed" width="700">
  <br>
  <em>./vendor/bin/pest → 11 tests verts</em>
</p>

### Structure de l'API
<p align="center">
  <img src="docs/screenshots/05-routes-list.png" alt="Routes list" width="700">
  <br>
  <em>php artisan route:list --path=api → 9 endpoints REST</em>
</p>

### Base de données (rôles)
<p align="center">
  <img src="docs/screenshots/06-database-roles.png" alt="Database roles" width="700">
  <br>
  <em>4 rôles seedés : admin, doctor, receptionist, patient</em>
</p>

---

## Interface Web (Bonus)

Une interface web statique (HTML + Tailwind CDN + JavaScript vanilla) est fournie dans `public/web/`. Elle consomme l'API réelle (`/api`) avec authentification Sanctum (token Bearer stocké en `localStorage`), gère les rôles (`patient`, `doctor`, `receptionist`, `admin`) et affiche les erreurs métier (401/403/409/422).

**Pages :**
- `index.html` — connexion (comptes de démo pré-remplis), redirection automatique vers le tableau de bord.
- `dashboard.html` — profil utilisateur (`GET /api/me`), statut API, raccourcis adaptés au rôle.
- `appointments.html` — liste des rendez-vous (`GET /api/appointments`), filtres/recherche, confirmation (médecin/secrétariat) et suppression (admin).
- `create-appointment.html` — création de rendez-vous patient (`GET /api/doctors` + `POST /api/appointments`), validation et gestion du conflit horaire 409.

**Lancer localement :**
```bash
php artisan serve
# puis ouvrir http://127.0.0.1:8000/web/index.html
```

Comptes de démonstration (mot de passe : `password`) : `patient@clinic.test`, `doctor@clinic.test`, `receptionist@clinic.test`, `admin@clinic.test`.

<p align="center">
  <img src="docs/screenshots/web-01-login.png" alt="Interface web - connexion" width="900">
  <br>
  <em>Connexion — comptes de démonstration et gestion des erreurs d'authentification.</em>
</p>

<p align="center">
  <img src="docs/screenshots/web-02-dashboard.png" alt="Interface web - tableau de bord" width="900">
  <br>
  <em>Tableau de bord — profil patient, session Sanctum et accès rapides selon le rôle.</em>
</p>

<p align="center">
  <img src="docs/screenshots/web-03-appointments.png" alt="Interface web - rendez-vous" width="900">
  <br>
  <em>Rendez-vous — liste filtrée par statut avec actions selon le rôle.</em>
</p>

<p align="center">
  <img src="docs/screenshots/web-04-create-appointment.png" alt="Interface web - nouveau rendez-vous" width="900">
  <br>
  <em>Nouveau rendez-vous — formulaire patient avec détection de conflit horaire (409).</em>
</p>

---

## Stack technique

| Composant | Choix | Version |
| --- | --- | --- |
| Framework | Laravel | 13.46 |
| Langage | PHP | ^8.3 (testé sur 8.4) |
| Base de données | SQLite | 3 |
| Authentification API | Laravel Sanctum (tokens Bearer) | 4.5 |
| Rôles et permissions | spatie/laravel-permission | 8.6 |
| Tests | Pest + pest-plugin-laravel | 4.7 |
| Gestionnaire de dépendances | Composer | 2.x |

> **Note :** Laravel 13 exige PHP 8.3 minimum. Le projet a été développé et testé avec PHP 8.4 dans un conteneur `php:8.4-cli`. Le README d'installation mentionne cette exigence.

---

## Architecture du projet

```text
api-clinic/
├── app/
│   ├── Enums/
│   │   └── AppointmentStatus.php       # pending | confirmed | completed | cancelled
│   ├── Exceptions/
│   │   ├── AppointmentNotConfirmedException.php
│   │   └── DoctorUnavailableException.php
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── AppointmentController.php
│   │   │   ├── AuthController.php
│   │   │   ├── DoctorController.php
│   │   │   ├── PatientController.php
│   │   │   └── PrescriptionController.php
│   │   ├── Requests/
│   │   │   ├── LoginRequest.php
│   │   │   ├── StoreAppointmentRequest.php
│   │   │   └── StorePrescriptionRequest.php
│   │   └── Resources/
│   │       ├── AppointmentResource.php
│   │       ├── DoctorResource.php
│   │       ├── PatientResource.php
│   │       ├── PrescriptionResource.php
│   │       └── UserResource.php
│   ├── Models/
│   │   ├── Appointment.php
│   │   ├── Doctor.php
│   │   ├── Patient.php
│   │   ├── Prescription.php
│   │   └── User.php
│   └── Policies/
│       └── AppointmentPolicy.php
├── bootstrap/app.php                   # routing API + alias des middlewares Spatie
├── config/permission.php               # configuration spatie/laravel-permission
├── database/
│   ├── factories/                      # 5 factories
│   ├── migrations/                     # schéma métier + Sanctum + permissions
│   └── seeders/
│       ├── DatabaseSeeder.php          # données de démonstration
│       └── RoleSeeder.php              # 4 rôles
├── docs/postman/
│   ├── api-clinic.postman_collection.json
│   └── README.md
├── routes/api.php                      # 9 routes REST
└── tests/
    ├── Pest.php                        # TestCase + RefreshDatabase + seed des rôles
    └── Feature/
        ├── AuthTest.php
        ├── AppointmentTest.php
        └── PrescriptionTest.php
```

---

## Choix d'architecture

Cette section détaille les décisions structurantes et les compromis retenus.

### 1. Laravel 13 et PHP 8.3+

Le brief demandait « Laravel 11 ou plus récent ». La dernière version stable au démarrage du projet était Laravel 13, qui impose PHP 8.3+. Ce choix garde le projet à jour (Laravel 11 ne recevra plus de correctifs de sécurité fin 2026) au prix d'une exigence de version plus élevée. Le code n'utilise aucune fonctionnalité propre à Laravel 13 : il reste compatible avec l'organisation introduite par Laravel 11 (`bootstrap/app.php`, pas de `Kernel.php`).

### 2. Authentification stateless par tokens Sanctum

L'API est consommée par des clients externes (Postman, futur front-end), pas par une application Blade. Le flux retenu est donc **token personnel** :

1. `POST /api/auth/login` vérifie les identifiants avec `Hash::check`.
2. Un token Sanctum est créé avec `createToken('api-token')`.
3. Le client envoie `Authorization: Bearer <token>` sur les routes protégées.

Ce choix évite la complexité CSRF/cookies des SPA et reste révocable côté serveur (les tokens sont stockés hachés dans `personal_access_tokens`).

### 3. Rôles Spatie avec le guard `web`

Les rôles sont créés par `RoleSeeder` avec le guard `web`, car les utilisateurs sont authentifiés via le modèle `User` et Sanctum s'appuie sur le même provider. Les middlewares `role`, `permission` et `role_or_permission` sont aliasés dans `bootstrap/app.php`, conformément à l'intégration Laravel 11+ (pas de `Http/Kernel.php`).

Les middlewares de rôle servent de **première barrière grossière** (`role:doctor|receptionist`), tandis que la **Policy** tranche les cas fins (propriétaire du rendez-vous, par exemple). Cette double couche évite d'exposer la logique métier dans les routes.

### 4. Contrôleurs fins, Form Requests, API Resources

Chaque responsabilité est isolée :

- **Form Requests** : validation et normalisation des entrées (`duration_minutes` par défaut à 30, `after:now` sur la date, `exists` sur les clés étrangères). Un contrôleur ne voit que des données déjà validées.
- **API Resources** : forme de sortie stable et explicite, indépendante du schéma interne. Les relations ne sont incluses que si elles sont chargées (`when(...relationLoaded...)`), ce qui évite les requêtes N+1 involontaires et les objets `null` sérialisés.
- **Contrôleurs** : orchestration uniquement (autorisation, règle métier, persistance, code HTTP).
- **Policy** : toutes les décisions d'autorisation liées à un rendez-vous.

### 5. Policy et scoping des listes : deux mécanismes complémentaires

`GET /api/appointments` est accessible à tout utilisateur authentifié (`viewAny` renvoie `true`), mais le résultat est **filtré en requête** selon le rôle :

| Rôle | Filtre appliqué |
| --- | --- |
| `admin`, `receptionist` | aucun (tous les rendez-vous) |
| `doctor` | `doctor.user_id = utilisateur connecté` |
| `patient` | `patient.user_id = utilisateur connecté` |
| autre | résultat vide |

Une Policy ne peut pas filtrer une collection ; le scoping est donc fait dans la requête, après autorisation. Les actions unitaires (`view`, `confirm`, `delete`, `prescribe`) passent, elles, par la Policy.

### 6. Détection de conflit horaire

Deux rendez-vous se chevauchent lorsque :

```text
nouveau_début < existant_début + existant_durée
ET
nouveau_début + nouvelle_durée > existant_début
```

Seuls les rendez-vous `pending` et `confirmed` bloquent un créneau ; les rendez-vous `completed`, `cancelled` et supprimés (soft delete) sont ignorés.

L'implémentation filtre d'abord en SQL (`scheduled_at < nouveau_fin`, médecin concerné, statuts actifs), puis effectue la comparaison exacte en PHP avec Carbon. Ce choix évite les fonctions de date spécifiques à un SGBD (`DATE_ADD` en MySQL, `datetime()` en SQLite) et garantit le même comportement sur les deux moteurs.

En cas de conflit, une exception dédiée retourne **409** avec un code métier stable :

```json
{
  "message": "Doctor is not available at this time",
  "code": "DOCTOR_UNAVAILABLE"
}
```

### 7. Exceptions métier avec `render()`

Deux erreurs ne sont pas de simples erreurs de validation :

- `DoctorUnavailableException` → **409** `DOCTOR_UNAVAILABLE` ;
- `AppointmentNotConfirmedException` → **403** `APPOINTMENT_NOT_CONFIRMED`.

Chacune implémente `render(Request $request)` et retourne directement le JSON attendu. Cela évite de dupliquer la construction de la réponse dans les contrôleurs et donne au client un **code exploitable** plutôt qu'un message à parser.

### 8. Règle « ordonnance sur rendez-vous confirmé »

La Policy `prescribe` vérifie uniquement que l'utilisateur est le médecin propriétaire du rendez-vous. Le contrôle du statut `confirmed` est volontairement placé dans `PrescriptionController`, **après** l'autorisation. Ce découpage permet de renvoyer le code métier `APPOINTMENT_NOT_CONFIRMED` exigé par le brief, au lieu d'un 403 générique sans code, tout en conservant une Policy simple et réutilisable.

### 9. Résolution du patient à la création

Le brief ne précisait pas comment un secrétariat choisit le patient. Deux cas sont gérés :

- **Patient connecté** : son `patient_id` est déduit de son profil (`auth()->user()->patient`), le champ est ignoré s'il est fourni.
- **Receptionist** : il doit fournir `patient_id` (optionnel dans le Form Request, mais obligatoire en pratique). En l'absence de patient, une erreur de validation **422** est renvoyée sur `patient_id`.

### 10. Confidentialité dans les réponses

`AppointmentResource` masque le nom du patient (`patient.user.name`) lorsque l'appelant a le rôle `patient`. Seuls `admin`, `doctor` et `receptionist` voient l'identité complète. Le patient conserve l'identifiant de son profil, utile au front-end, sans exposition superflue.

### 11. Soft delete des rendez-vous

`Appointment` utilise `SoftDeletes`. La suppression administrateur conserve l'historique médical et les ordonnances liées, tout en retirant le rendez-vous des listes et de la détection de conflit (le global scope d'Eloquent exclut les enregistrements supprimés).

### 12. Enum natif pour les statuts

`AppointmentStatus` est un `enum` PHP 8.1+ casté dans le modèle. Les valeurs autorisées sont centralisées, les comparaisons sont typées (`$appointment->status !== AppointmentStatus::Confirmed`) et la sérialisation renvoie bien la valeur texte (`pending`, `confirmed`, etc.).

### 13. Tests d'intégration Pest

Les tests utilisent `RefreshDatabase` et un `beforeEach` qui rejoue `RoleSeeder`. Chaque scénario crée ses propres utilisateurs, médecins, patients et rendez-vous via les factories : aucun test ne dépend de l'ordre d'exécution ni des données de démonstration. `Sanctum::actingAs($user)` simule l'authentification sans passer par un vrai token, ce qui garde les tests rapides et déterministes.

---

## Modèle de données

### Tables

| Table | Rôle | Colonnes principales |
| --- | --- | --- |
| `users` | Comptes | `name`, `email`, `password`, `phone` |
| `doctors` | Profil médecin | `user_id`, `specialty`, `license_number` (unique) |
| `patients` | Profil patient | `user_id`, `date_of_birth`, `blood_type` |
| `appointments` | Rendez-vous | `doctor_id`, `patient_id`, `scheduled_at`, `duration_minutes`, `status`, `notes`, `deleted_at` |
| `prescriptions` | Ordonnances | `appointment_id`, `doctor_id`, `medication`, `dosage`, `instructions` |
| `roles`, `permissions`, `model_has_roles`… | Spatie | Gestion des rôles |
| `personal_access_tokens` | Sanctum | Tokens API |

### Relations

```mermaid
erDiagram
    USERS ||--o| DOCTORS : "profil médecin"
    USERS ||--o| PATIENTS : "profil patient"
    DOCTORS ||--o{ APPOINTMENTS : "assure"
    PATIENTS ||--o{ APPOINTMENTS : "réserve"
    APPOINTMENTS ||--o| PRESCRIPTIONS : "donne lieu à"
```

- `User` hasOne `Doctor`, hasOne `Patient`
- `Doctor` belongsTo `User`, hasMany `Appointment`
- `Patient` belongsTo `User`, hasMany `Appointment`
- `Appointment` belongsTo `Doctor`, belongsTo `Patient`, hasOne `Prescription`, `SoftDeletes`
- `Prescription` belongsTo `Appointment`, belongsTo `Doctor`

### Statuts

`App\Enums\AppointmentStatus` : `pending`, `confirmed`, `completed`, `cancelled`.

---

## Rôles et permissions

| Action | admin | doctor | receptionist | patient |
| --- | :---: | :---: | :---: | :---: |
| Voir ses rendez-vous / tous | ✅ | ✅ (les siens) | ✅ (tous) | ✅ (les siens) |
| Créer un rendez-vous | ❌ | ❌ | ✅ | ✅ |
| Confirmer un rendez-vous | ❌ | ✅ (les siens) | ✅ | ❌ |
| Prescrire | ❌ | ✅ (les siens, confirmés) | ❌ | ❌ |
| Historique d'un patient | ✅ | ✅ | ❌ | ❌ |
| Supprimer un rendez-vous | ✅ | ❌ | ❌ | ❌ |

> La matrice reflète à la fois les middlewares de routes et les règles de la Policy.

---

## Installation

### Prérequis

- PHP **8.3+** avec les extensions `pdo_sqlite`, `mbstring`, `openssl`, `tokenizer`, `xml`, `ctype`, `json`.
- Composer 2.x.
- Git.

### Depuis le dépôt

```bash
git clone <repository-url> api-clinic
cd api-clinic

composer install
cp .env.example .env
php artisan key:generate

touch database/database.sqlite
php artisan migrate:fresh --seed

php artisan serve
```

L'API est alors disponible sur `http://localhost:8000/api`.

> `composer setup` existe dans le squelette Laravel, mais il lance aussi `npm install` et `npm run build`. Ces étapes sont inutiles pour une API sans front-end : préférez les commandes manuelles ci-dessus.

### Vérification rapide

```bash
php artisan route:list --path=api     # doit afficher 9 routes
php artisan test                      # ou ./vendor/bin/pest
```

---

## Configuration

Le fichier `.env.example` est prêt pour SQLite :

```dotenv
APP_NAME="Clinic API"
APP_URL=http://localhost:8000

DB_CONNECTION=sqlite
# DB_DATABASE est optionnel : database/database.sqlite est utilisé par défaut
```

Aucune variable supplémentaire n'est nécessaire : Sanctum et spatie/laravel-permission fonctionnent avec leur configuration publiée (`config/sanctum.php`, `config/permission.php`).

Le fichier `.env` et la base `database/database.sqlite` ne sont **pas versionnés** (bonne pratique). Après un clone, exécutez `migrate:fresh --seed`.

---

## Migrations et données de démonstration

```bash
php artisan migrate:fresh --seed
```

Le seeder crée les 4 rôles, 4 comptes et un jeu de données cohérent :

| Rôle | Email | Mot de passe |
| --- | --- | --- |
| admin | `admin@clinic.test` | `password` |
| doctor | `doctor@clinic.test` | `password` |
| receptionist | `receptionist@clinic.test` | `password` |
| patient | `patient@clinic.test` | `password` |

Données associées :

- 1 médecin : **Dr. Youssef Benali**, Cardiologie, licence `MED-2026-0001` ;
- 1 patient : **Fatima Patient**, née le 1990-05-14, groupe `O+` ;
- 3 rendez-vous : `pending` (J+2), `confirmed` (J+5), `completed` (J-7) ;
- 2 ordonnances : Amlodipine (5 mg) et Aspirin (100 mg).

---

## Endpoints de l'API

Toutes les routes sont préfixées par `/api`. Sauf `login`, elles exigent `Authorization: Bearer <token>`.

| # | Méthode | URI | Rôles | Succès | Description |
| --- | --- | --- | --- | --- | --- |
| 1 | `POST` | `/api/auth/login` | public | `200` | Authentifie et retourne un token + l'utilisateur |
| 2 | `GET` | `/api/me` | authentifié | `200` | Profil de l'utilisateur courant |
| 3 | `GET` | `/api/doctors` | authentifié | `200` | Liste des médecins (`?specialty=` optionnel) |
| 4 | `POST` | `/api/appointments` | patient, receptionist | `201` | Crée un rendez-vous (409 si conflit) |
| 5 | `PATCH` | `/api/appointments/{id}/confirm` | doctor propriétaire, receptionist | `200` | Confirme un rendez-vous |
| 6 | `GET` | `/api/appointments` | authentifié | `200` | Liste filtrée selon le rôle |
| 7 | `POST` | `/api/appointments/{id}/prescriptions` | doctor propriétaire | `201` | Crée une ordonnance (RDV confirmé requis) |
| 8 | `GET` | `/api/patients/{id}/history` | admin, doctor | `200` | Historique médical d'un patient |
| 9 | `DELETE` | `/api/appointments/{id}` | admin | `204` | Suppression logique |

### Paramètres de création d'un rendez-vous

```json
{
  "doctor_id": 1,
  "patient_id": 1,
  "scheduled_at": "2026-12-20 10:00:00",
  "duration_minutes": 30,
  "notes": "Consultation de suivi"
}
```

- `doctor_id` : requis, doit exister.
- `scheduled_at` : requis, date future (`after:now`).
- `duration_minutes` : optionnel, 15 à 120, **30 par défaut**.
- `patient_id` : requis pour un receptionist, ignoré pour un patient (déduit de son profil).
- `notes` : optionnel, 500 caractères max.

---

## Format des réponses et codes d'erreur

### Succès

- Ressource unique : enveloppe `data` (`{"data": {...}}`), sauf `POST /auth/login` qui retourne `{"token": "...", "user": {...}}`.
- Collection : `{"data": [...]}`.
- Suppression : `204 No Content`, corps vide.

### Erreurs

| Code | Cas | Corps (extrait) |
| --- | --- | --- |
| `401` | Token absent ou invalide | `{"message": "Unauthenticated."}` |
| `403` | Rôle insuffisant ou Policy refusée | `{"message": "This action is unauthorized."}` |
| `403` | Ordonnance sur RDV non confirmé | `{"message": "...", "code": "APPOINTMENT_NOT_CONFIRMED"}` |
| `404` | Ressource inexistante | `{"message": "No query results for model ..."}` |
| `409` | Conflit horaire | `{"message": "Doctor is not available at this time", "code": "DOCTOR_UNAVAILABLE"}` |
| `422` | Validation échouée (dont mauvais identifiants) | `{"message": "...", "errors": {...}}` |

> Les codes `DOCTOR_UNAVAILABLE` et `APPOINTMENT_NOT_CONFIRMED` sont **stables** et destinés au client. Les autres messages peuvent varier selon la configuration de debug.

---

## Exemples cURL

### Connexion

```bash
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"patient@clinic.test","password":"password"}'
```

Réponse :

```json
{
  "token": "1|xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
  "user": {
    "id": 4,
    "name": "Fatima Patient",
    "email": "patient@clinic.test",
    "phone": "+212600000004",
    "roles": ["patient"],
    "patient": { "id": 1, "date_of_birth": "1990-05-14", "blood_type": "O+" }
  }
}
```

### Créer un rendez-vous (patient)

```bash
TOKEN="<token>"

curl -X POST http://localhost:8000/api/appointments \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "doctor_id": 1,
    "scheduled_at": "2026-12-20 10:00:00",
    "duration_minutes": 30,
    "notes": "Consultation"
  }'
```

### Conflit horaire

Un second rendez-vous à `10:15` (durée 30) chevauche le précédent :

```bash
curl -X POST http://localhost:8000/api/appointments \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"doctor_id":1,"scheduled_at":"2026-12-20 10:15:00","duration_minutes":30}'
```

```json
{
  "message": "Doctor is not available at this time",
  "code": "DOCTOR_UNAVAILABLE"
}
```

### Confirmer puis prescrire (médecin)

```bash
DOCTOR_TOKEN="<token médecin>"

curl -X PATCH http://localhost:8000/api/appointments/4/confirm \
  -H "Authorization: Bearer $DOCTOR_TOKEN"

curl -X POST http://localhost:8000/api/appointments/4/prescriptions \
  -H "Authorization: Bearer $DOCTOR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "medication": "Ibuprofène",
    "dosage": "400 mg",
    "instructions": "Après les repas, 5 jours"
  }'
```

### Historique patient

```bash
curl http://localhost:8000/api/patients/1/history \
  -H "Authorization: Bearer $DOCTOR_TOKEN"
```

---

## Tests

```bash
./vendor/bin/pest
```

Résultat attendu :

```text
PASS  Tests\Feature\AppointmentTest
✓ it allows patient to create appointment with available doctor
✓ it rejects appointment when doctor has conflict
✓ it scopes appointments for doctor
✓ it scopes appointments for patient
✓ it forbids patient from confirming appointment

PASS  Tests\Feature\AuthTest
✓ it logs in with valid credentials
✓ it fails login with wrong password
✓ it returns profile for authenticated user

PASS  Tests\Feature\PrescriptionTest
✓ it allows doctor to prescribe for own confirmed appointment
✓ it forbids doctor from prescribing for pending appointment
✓ it forbids doctor from prescribing for another doctor appointment

Tests:    11 passed (83 assertions)
```

Configuration : `tests/Pest.php` applique `TestCase` + `RefreshDatabase` aux tests Feature et rejoue `RoleSeeder` avant chaque test. Pest 4 ne fournit plus `php artisan pest:install` ; la configuration équivalente est versionnée dans `tests/Pest.php`.

---

## Collection Postman

Fichier : [`docs/postman/api-clinic.postman_collection.json`](docs/postman/api-clinic.postman_collection.json)

1. Importer le fichier dans Postman (**Import → File**).
2. Vérifier la variable `baseUrl` (`http://127.0.0.1:8000/api`).
3. Lancer `php artisan migrate:fresh --seed` puis `php artisan serve`.
4. Exécuter les dossiers **dans l'ordre** : Auth → Doctors → Appointments → Prescriptions → Patients → Admin → Security.

La collection gère automatiquement :

- la récupération des tokens par rôle (chaque login remplit `token` et `<role>Token`) ;
- la génération de dates futures pour éviter les créneaux passés ;
- l'enregistrement des `appointmentId` créés pour les requêtes suivantes ;
- les assertions de statut et de code métier (`201`, `204`, `401`, `403`, `409`).

Détails complémentaires : [`docs/postman/README.md`](docs/postman/README.md).

---

## Git et version

Le dépôt contient un historique de **5 commits répartis sur 3 jours** (6, 7 et 8 décembre 2026), correspondant à une progression réaliste : socle → domaine → API → tests → documentation.

Un tag annoté `v1.0` marque la version livrée.

```bash
git log --oneline --decorate
git show v1.0
```

Pour publier sur GitHub :

```bash
git remote add origin git@github.com:<utilisateur>/api-clinic.git
git push -u origin main --tags
```

---

## Limites et perspectives

- **Pas de pagination** sur les listes : suffisant pour le jeu de données du brief, à ajouter pour un volume réel.
- **Pas d'endpoint de logout** : le brief impose exactement 9 routes. La révocation peut se faire via `php artisan`/tinker ou en ajoutant `POST /api/auth/logout`.
- **Pas de reprogrammation ni d'annulation** de rendez-vous (seule la suppression admin existe).
- **Une seule ordonnance par rendez-vous** au niveau applicatif (`hasOne`), conformément au modèle demandé ; l'unicité n'est pas encore renforcée par une contrainte `UNIQUE` en base.
- **Conflit non verrouillé en base** : deux créations strictement simultanées pourraient passer la vérification. Une contrainte d'exclusion ou un verrou transactionnel serait nécessaire à grande échelle.
- **Pas de rate limiting dédié** sur le login au-delà des middlewares Laravel par défaut.
- **Pas de notification** (email/SMS) lors de la confirmation.

---

## Auteur

Projet académique — API REST de gestion de clinique médicale.
