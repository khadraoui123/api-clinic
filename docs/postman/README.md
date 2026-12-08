# Collection Postman — API Clinic

Fichier à importer : [`api-clinic.postman_collection.json`](./api-clinic.postman_collection.json)

Collection **Postman v2.1** couvrant les 9 endpoints de l'API, avec authentification par rôle, assertions de statut et scénario de bout en bout (création → conflit → confirmation → ordonnance → historique → suppression).

---

## 1. Prérequis

```bash
cd api-clinic
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate:fresh --seed
php artisan serve
```

L'API doit répondre sur `http://127.0.0.1:8000/api` (variable `baseUrl`).

Comptes seedés (mot de passe `password`) :

| Rôle | Email |
| --- | --- |
| admin | `admin@clinic.test` |
| doctor | `doctor@clinic.test` |
| receptionist | `receptionist@clinic.test` |
| patient | `patient@clinic.test` |

---

## 2. Import

1. Ouvrir Postman.
2. **Import** → **File** → sélectionner `api-clinic.postman_collection.json`.
3. Vérifier les variables de collection (onglet **Variables**) :

| Variable | Valeur par défaut | Rôle |
| --- | --- | --- |
| `baseUrl` | `http://127.0.0.1:8000/api` | URL de l'API |
| `doctorId` | `1` | ID du médecin seedé |
| `patientId` | `1` | ID du patient seedé |
| `specialty` | `Cardiology` | Filtre de l'annuaire |
| `token` | vide | Token actif (rempli par les logins) |
| `adminToken`, `doctorToken`, `receptionistToken`, `patientToken` | vides | Tokens par rôle |
| `appointmentId`, `receptionistAppointmentId`, `prescriptionId` | vides | IDs créés par le scénario |
| `scheduledAt`, `conflictScheduledAt`, `receptionistScheduledAt` | vides | Dates calculées dynamiquement |

> Si vous avez lancé `migrate:fresh --seed` sur une base neuve, les IDs `1` sont corrects. Sinon, ajustez `doctorId` et `patientId`.

---

## 3. Ordre d'exécution

Exécuter les dossiers **de haut en bas** (ou utiliser le Runner sur toute la collection) :

| Ordre | Dossier | Contenu | Résultat attendu |
| --- | --- | --- | --- |
| 1 | **01 — Auth** | 4 logins + `GET /me` | `200`, tokens enregistrés |
| 2 | **02 — Doctors** | liste + filtre spécialité | `200`, au moins 1 médecin |
| 3 | **03 — Appointments** | création patient, conflit, liste, création secrétariat, confirmation | `201`, `409`, `200`, `201`, `200` |
| 4 | **04 — Prescriptions** | ordonnance sur RDV confirmé puis sur RDV en attente | `201`, puis `403 APPOINTMENT_NOT_CONFIRMED` |
| 5 | **05 — Patients** | historique | `200` |
| 6 | **06 — Admin** | suppression logique | `204` |
| 7 | **07 — Security checks** | sans token, patient interdit | `401`, `403`, `403` |

### Dépendances entre requêtes

- `Create — Patient` génère une date future et enregistre `appointmentId`.
- `Check conflict — Patient` réutilise `scheduledAt` + 15 minutes : elle **doit** être lancée après la création.
- `Create — Receptionist` enregistre `receptionistAppointmentId`, utilisé par le test 403 et la suppression admin.
- `Confirm — Doctor` puis `Create — Doctor (confirmed)` utilisent `appointmentId`.
- Les logins remplissent `token` avec le dernier rôle connecté. Les requêtes sensibles utilisent leur token dédié (`doctorToken`, `adminToken`, etc.).

---

## 4. Scénario de démonstration

1. **Login — Patient** → token patient.
2. **Create — Patient** → rendez-vous `pending`, `appointmentId` enregistré.
3. **Check conflict — Patient** → `409` avec `{"code":"DOCTOR_UNAVAILABLE"}`.
4. **Login — Doctor** → token médecin.
5. **Confirm — Doctor** → rendez-vous `confirmed`.
6. **Create — Doctor (confirmed)** → ordonnance `201`.
7. **List — Scoped by role** (token médecin) → uniquement les rendez-vous du médecin.
8. **Login — Admin** → token admin.
9. **Delete — Admin** → `204` sur le rendez-vous du secrétariat.

---

## 5. Variables dynamiques

- Les dates de rendez-vous sont calculées à l'exécution (10 à 23 jours dans le futur), ce qui évite l'erreur de validation `after:now` et les collisions avec les données seedées.
- Le créneau de conflit est dérivé du créneau principal (+15 min) pour garantir le chevauchement.
- Les IDs retournés sont stockés dans des variables de collection : le scénario est rejouable sans copier-coller.

---

## 6. Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| `401 Unauthenticated` | login non exécuté ou token vide | lancer le dossier **01 — Auth** |
| `403 User does not have the right roles` | mauvais token sur la requête | vérifier `doctorToken` / `adminToken` |
| `404` sur un ID | base réinitialisée ou IDs différents | relancer `migrate:fresh --seed`, vérifier `doctorId` / `patientId` |
| `422 after:now` | date passée (collection modifiée) | relancer la pré-requête de création |
| Conflit inattendu à la création | créneau déjà utilisé | relancer `migrate:fresh --seed` |
| `Connection refused` | `php artisan serve` arrêté | démarrer le serveur sur le port 8000 |
