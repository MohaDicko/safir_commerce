# Safir Commerce — Plateforme B2B d'Orchestration Industrielle & Guérites Usines

Implémentation complète du cahier des charges **Safir Connect Framework — Safir Commerce** ([Cahier_des_Charges_Senior_DSI_Safir_Commerce_v2.md](./Cahier_des_Charges_Senior_DSI_Safir_Commerce_v2.md)), intégrant nativement **SAP S/4HANA (OData v4)** et **SAP Business One (Service Layer v2)** avec la **Charte Tandem** (`shadcn/ui` + Tailwind CSS + Lucide React).

## Architecture du Monorepo

- `packages/shared` : Types TypeScript partagés, unités industrielles (`VRAC_TONNES`, `VRAC_LIQUIDE_15C`, `SACS_PALETTES`, `CONTENEURS`), contrats SAP & Event Mesh.
- `apps/api` : Backend **NestJS** modulaire (DDD) + **Prisma** (SQLite en dev local zéro-friction / PostgreSQL en prod) + **Redis Enterprise** (verrouillage concurrentiel DAE avec fallback Mutex mémoire) :
  - **SAP Integration Suite** : `SapS4HanaAdapter` (OData v4 + CSRF/OAuth2) & `SapB1Adapter` (Service Layer v2 `B1SESSION`) pour les 3 flux (`GetBusinessPartnerCreditLimit`, `CreateSalesOrder_In`, `PostGoodsIssue_Out`), avec **rejeu unitaire DSI** (`POST /api/sap/logs/:id/replay`).
  - **Idempotence Stricte (`X-Idempotency-Key`)** : sur la création de commandes B2B et les validations guérite (en ligne et hors-ligne).
  - **SAP Event Mesh (EDA)** : Publication `CreateSalesOrder_In` et `SafirCommerce.Order.TransportRequired` (passerelle Safir Transport).
  - **Bons d'Enlèvement** : Jeton QR Code signé cryptographiquement **HMAC-SHA256**.
  - **Guérites & Anti-Fraude** : Validation Pont-Bascule (Tare/Brut/Net) & Volucompteur (normalisation thermique à 15 °C), **seuil de tolérance configurable par site** (±3 % minoterie/cimenterie, ±2 % dépôt pétrolier) avec dérogation superviseur et motif obligatoire, plus synchronisation hors-ligne par lot.
  - **Analytique Direction Usine** : `GET /api/catalog/admin/analytics` (consommation quotas DAE, encours vs plafond crédit SAP, conformité guérites).
- `apps/web` : Application **Next.js 15 (React 19, TypeScript, Tailwind CSS, `shadcn/ui`, Lucide React)** alignée sur la **Charte Tandem** (Light/Dark Mode, FR/EN, `Plus Jakarta Sans`, `Recharts`, scan caméra QR natif `html5-qrcode`) configurée en **PWA** (`manifest.json`, Service Worker `sw.js`, stockage hors-ligne **IndexedDB / LocalForage**).
- `infra/` : `docker-compose.yml` (PostgreSQL 16 + Redis 7 + API + Web) et manifeste Kubernetes **SAP BTP Kyma Runtime** (`infra/kyma/deployment.yaml`).

## Démarrage Rapide (Local)

```bash
npm install
npm run setup
npm run dev
```

- **Frontend PWA** : `http://localhost:3000`
- **Backend API** : `http://localhost:4000/api/health`

## Comptes de Démonstration (Mot de passe : `Safir2026!`)

| Rôle | Email | Périmètre & ERP |
|---|---|---|
| Admin Usine | `admin.gmb@safir-commerce.ml` | Grands Moulins de Bamako (**SAP S/4HANA**, tolérance ±3 %) |
| Admin Dépôt | `admin.dpk@safir-commerce.ml` | Dépôt Pétrolier Koulikoro (**SAP Business One**, tolérance ±2 %) |
| Distributeur B2B | `distributeur@socim-mali.ml` | SOCIM Mali (habilité GMB, CIMAL, DPK) |
| Distributeur B2B | `distributeur@bnd-sa.ml` | Bamako Négoce (encours proche limite -> test Workflow Approbation) |
| Distributeur B2B | `distributeur@sahel-energie.ml` | Sahel Énergie (Dépôt Pétrolier **SAP B1**) |
| Agent Guérite | `guerite.gmb@safir-commerce.ml` | PWA Pont-Bascule GMB (**SAP S/4HANA**) |
| Agent Guérite | `guerite.dpk@safir-commerce.ml` | PWA Volucompteur DPK (**SAP B1**) |
