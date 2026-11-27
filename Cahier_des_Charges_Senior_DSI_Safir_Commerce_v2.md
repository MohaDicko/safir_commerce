# DSI EXECUTIVE ARCHITECTURE DOCUMENT — SAFIR CONNECT FRAMEWORK
## SPÉCIFICATIONS SPÉCIFIQUES : SAFIR COMMERCE (Version 2.0 — Enrichie Terrain Mali / UEMOA)

**Plateforme B2B d'Orchestration Industrielle, Vente en Gros et Automatisation des Guérites Usines**

| Champ | Valeur |
|---|---|
| **Référent Technique** | Mohamed DICKO |
| **Cadre Méthodologique** | SAP Activate — Phase 2 (Explore / Realize) |
| **Architecture Cible** | SAP BTP Kyma / SAP S/4HANA (OData v4) / SAP Business One (Service Layer v2) |
| **Charte UI/UX** | Tandem (`tandem.safirconsulting.net`) — `shadcn/ui` + Tailwind CSS + Lucide React |
| **Zone Monétaire & Sécurité** | UEMOA — Devise **FCFA (XOF)** · OAuth 2.0 / OIDC / SAP IAS / ISO 27001 |

---

## 1. ALIGNEMENT STRATÉGIQUE & GOUVERNANCE SI
Le projet **Safir Commerce** constitue le portail B2B unifié de distribution industrielle au Mali et dans la sous-région UEMOA. Il orchestre les transactions commerciales complexes entre les sites de production (**minoteries**, **cimenteries**, **dépôts pétroliers en gros**) et leurs réseaux de distributeurs agréés. L'architecture est conçue pour supporter une charge transactionnelle élevée sans dégrader le cœur de gestion ERP (**SAP S/4HANA** et **SAP Business One**).

---

## 2. ARCHITECTURE TECHNIQUE CIBLE (TOGAF / SABSA) & CHARTE TANDEM
- **Portail Web & Guérites PWA (Next.js 15 / React 19 / TypeScript — Charte Tandem)** :
  - Identité unifiée avec **Safir Transport** : palette Tandem (`#0A1F44`, `#1260EC`, `#F7931E`), typographie **`Plus Jakarta Sans`** (`tabular-nums`), bascule native **Light / Dark Mode**, sélecteur **FR / EN**, barre latérale repliable avec indicateur orange actif et barre supérieure verre dépoli (`Ctrl+K`).
  - **Mode déconnecté Guérites (PWA)** : Service Worker (`sw.js`) + file d'attente locale persistante **IndexedDB / LocalForage** pour les agents de piste et tablettes de pesée, avec synchronisation par lot dès le retour réseau.
- **Microservices Core (`apps/api` — NestJS / DDD)** :
  - APIs Node.js conteneurisées et déployables sur **SAP BTP Kyma Runtime** (`infra/kyma/deployment.yaml`) et **Docker Compose** (`infra/docker-compose.yml`).
  - Isolation stricte par domaine métier : `Auth`, `Catalog & Quotas DAE`, `Orders & PickupPass`, `Gate Operations`, `SAP Integration`, `Event Mesh`.
- **Couche d'Intégration & Broker Événementiel** :
  - **SAP BTP Integration Suite** pour les flux synchrones/webhooks ERP (**OData v4** sur S/4HANA et **Service Layer v2** sur SAP B1) et **SAP Event Mesh** pour le découplage asynchrone (architecture EDA).
- **Socle de Données & Verrouillage Concurrentiel** :
  - **PostgreSQL** (multi-AZ en production, **SQLite** Prisma en développement local) pour les données web, catalogues, commandes et journaux d'audit SAP.
  - **Redis Enterprise** (avec fallback automatique sur **Mutex atomique en mémoire** en environnement local) pour le verrouillage concurrentiel du moteur de quotas **DAE**.

---

## 3. MATRICE DE RÔLES, HABILITATIONS & CONTRÔLE D'ACCÈS (RBAC/ABAC)
Chaque profil dispose d'écrans dédiés et d'un cloisonnement strict côté API (`JwtAuthGuard` + `@Roles(...)`) :

| Rôle Utilisateur | Scope d'Accès (Contextuel) | Capacités Opérationnelles & Périmètre Fonctionnel |
|---|---|---|
| **`ADMIN_USINE`** *(Direction Usine / Dépôt)* | Multi-Tenant (Site industriel de rattachement ou bascule multi-sites DSI) | Pilotage analytique (`Recharts`), configuration des catalogues/tarifs, habilitations distributeurs, allocation et révision des quotas DAE, paramétrage ERP SAP (`S/4HANA` / `SAP_B1`) et seuil de tolérance guérite, arbitrage des dérogations financières |
| **`DISTRIBUTEUR`** *(Client Agréé B2B)* | Accès restreint à son entité juridique (`distributorId`) | Consultation du catalogue filtré par couple `(Site, Distributeur)` avec tarifs contractuels, contrôle de solvabilité temps réel SAP, saisie de commandes B2B (idempotentes), option *Logistique déléguée / Transit Safir*, téléchargement/impression PDF des Bons d'Enlèvement QR |
| **`AGENT_GUERITE`** *(Contrôleur Site / Tablette Piste)* | Application PWA Mobile / Tablette rattachée au site (`siteId`) | Scan caméra QR Code natif (`html5-qrcode`) ou saisie code Bon d'Enlèvement, vérification cryptographique **HMAC-SHA256**, contrôle camion/chauffeur, acquisition Pont-Bascule ou Volucompteur 15 °C, gestion dérogation superviseur et mode hors-ligne **IndexedDB** |

---

## 4. SPÉCIFICATIONS DES MODULES FONCTIONNELS CORE (V2.0)

### 4.1 Habilitations Usine-Distributeur & Catalogues Dynamiques
- **Cloisonnement Multi-Tenant** : définition explicite des couples autorisés via `SiteDistributorAuthorization`. Un distributeur ne voit que les sites et produits sur lesquels il est habilité.
- **Grilles Tarifaires Contractuelles** : application prioritaire du tarif contractuel (`ContractPrice`) par triplet `(Site, Distributeur, Produit)`, avec calcul automatique de la remise.
- **Multi-Conditionnement** : support natif des unités industrielles :
  - `VRAC_TONNES` : Vrac (Tonnes — Pont-Bascule)
  - `VRAC_LIQUIDE_15C` : Vrac Liquide (Litres normalisés à 15 °C — Volucompteur)
  - `SACS_PALETTES` : Sacs (Tonnes / Palettes — Pont-Bascule)
  - `CONTENEURS` : Conteneurs d'emballage (Pont-Bascule)

### 4.2 Orchestration des Commandes, Solvabilité SAP, Quotas DAE & Idempotence
- **Contrôle de Solvabilité Synchrone (`GetBusinessPartnerCreditLimit`)** : interrogation temps réel de l'encours client, de la limite de crédit et des acomptes validés dans **SAP S/4HANA** ou **SAP Business One** avant validation.
  - Si la limite est dépassée : **rejet automatisé** (si `rejectOnOverdue = true`) ou bascule immédiate en **workflow d'approbation financière** (`PENDING_FINANCIAL_APPROVAL`) arbitré par la Direction Usine (`POST /api/orders/:id/approve-financial` ou `reject`).
- **Moteur de Quotas Dynamic Allocation Engine (DAE)** : vérification automatique et réservation atomique du volume autorisé par distributeur sur la période (**`DAILY`**, **`WEEKLY`**, **`MONTHLY`**) sous verrou distribué **Redis Enterprise / Mutex** pour éliminer tout surbooking de stock usine.
- **Idempotence Stricte (`X-Idempotency-Key`)** : chaque soumission de commande (`POST /api/orders`) porte une clé d'idempotence unique stockée sur `Order.idempotencyKey`. Tout double-clic ou retry réseau restitue la commande existante (`idempotentHit: true`) sans double réservation de quota ni double création dans SAP.

### 4.3 Bons d'Enlèvement Sécurisés, Scan Caméra & Contrôle Anti-Fraude Guérite
- **Bon d'Enlèvement Sécurisé (PDF / QR Code HMAC-SHA256)** : dès validation de la commande et réservation financière, émission d'un bon unique (`BE-YYYY-XXXXXX`) embarquant un jeton JSON signé cryptographiquement (**HMAC-SHA256** avec contrôle à temps constant `crypto.timingSafeEqual` et expiration à 72 h).
- **Scan Caméra Natif & Vérification Guérite** : lecture directe du QR Code via la caméra de la tablette de piste (`QrCameraScannerModal` basé sur `html5-qrcode`) ou saisie manuelle du code, couplée à la vérification de l'immatriculation et de la pièce d'identité du chauffeur (`CNI` / `NINA`).
- **Interfaçage Pesée & Normalisation Thermique** :
  - **Pont-Bascule (`WEIGHBRIDGE`)** : acquisition Tare, Poids Brut et calcul du Poids Net (Tonnes).
  - **Volucompteur Hydrocarbures (`FLOWMETER`)** : acquisition Volume Brut (L) et Température (°C) avec calcul automatique du volume normalisé à **15 °C** (`VCF = 1 - (T - 15) × 0,00085`).
- **Contrôle Anti-Fraude par Seuil de Tolérance Configurable** :
  - Chaque site industriel dispose d'un seuil de tolérance d'écart (`IndustrialSite.weighingTolerancePct`) : **±3,0 %** pour les minoteries/cimenteries et **±2,0 %** pour les dépôts pétroliers.
  - Tout écart dépassant ce seuil bloque la validation (`HTTP 400`) à moins qu'une **dérogation superviseur** (`supervisorOverride: true`) accompagnée d'un **motif d'audit obligatoire** (min. 5 caractères) ne soit activée et tracée sur `GateValidation`.
- **Idempotence Guérite & Synchronisation Hors-Ligne** : la validation en ligne (`POST /api/gate/validate`) et la file locale IndexedDB (`POST /api/gate/sync-offline`) embarquent une `idempotencyKey` unique empêchant toute double comptabilisation `PostGoodsIssue_Out` dans SAP lors d'une reprise réseau.

### 4.4 Pilotage Exécutif & Analytique Direction Usine
- Endpoint dédié `GET /api/catalog/admin/analytics` et tableau de bord graphique **Recharts** (`AdminAnalyticsPanel`) présentant par site industriel :
  - **Consommation des Quotas DAE** (Alloué vs Réservé vs Consommé).
  - **Solvabilité & Encours Distributeurs** (Limite Crédit SAP vs Encours ERP en Millions FCFA).
  - **Indicateurs de Conformité Guérite** (taux de passages conformes au seuil anti-fraude, écart moyen absolu, nombre de dérogations superviseur et synchronisations hors-ligne).

---

## 5. SPÉCIFICATIONS DES FLUX D'INTÉGRATION SAP (BTP INTEGRATION SUITE)
Un adaptateur unifié (`SapIntegrationService`) route dynamiquement chaque opération vers **`SapS4HanaAdapter`** (OData v4 + Basic/OAuth2 + `X-CSRF-Token`) ou **`SapB1Adapter`** (Service Layer v2 + session `B1SESSION`) selon la configuration du site industriel (`sapErpType`), en mode **`MOCK`** (simulateur fidèle) ou **`LIVE`** (appels HTTP réels) :

| Flux & API SAP Target | Mode d'Échange | Règles Métier & Orchestration BTP |
|---|---|---|
| **`GetBusinessPartnerCreditLimit`** | Synchrone (`REST / OData v4 / B1 Service Layer`) | Interrogation temps réel de l'encours client, du plafond crédit et des acomptes dans SAP S/4HANA (`CreditManagementAccount`) ou SAP B1 (`BusinessPartners`) avant validation de commande. |
| **`CreateSalesOrder_In`** | Asynchrone (`SAP Event Mesh` + Création SAP) | Publication sur Event Mesh et création de l'ordre de vente dans S/4HANA (`API_SALES_ORDER_SRV/A_SalesOrder`) ou SAP B1 (`Orders`) dès l'émission du bon d'enlèvement. |
| **`PostGoodsIssue_Out`** | Synchrone / Webhook | Validation de la sortie de marchandise (`API_MATERIAL_DOCUMENT_SRV` ou `DeliveryNotes`) et déclenchement de la facturation SAP suite à la validation physique en guérite. |

- **Console DSI de Supervision & Rejeu Unitaire** : chaque appel est journalisé dans `SapIntegrationLog` (latence, endpoint, payloads JSON requête/réponse, `replayCount`). En cas d'incident réseau ou ERP, la DSI peut inspecter les charges utiles et **rejouer unitairement** n'importe quel flux via `POST /api/sap/logs/:id/replay`.

---

## 6. INTERFAÇAGE AUTOMATIQUE VERS SAFIR TRANSPORT (PASSERELLE EDA)
Lorsque le distributeur active l'option **« Logistique déléguée / Transit Safir »** lors de la soumission de commande, **Safir Commerce** émet immédiatement un événement **`SafirCommerce.Order.TransportRequired`** sur **SAP Event Mesh** (`EventMeshService`), transmettant :
- La référence de commande (`orderNumber`), le Bon d'Enlèvement (`pickupPassCode`) et le n° d'ordre SAP (`sapSalesOrderNumber`).
- Le volume / tonnage estimé (`estimatedTonnage`), l'article (`productSku`) et le conditionnement (`unit`).
- Le site industriel de chargement (`loadingSite`) et la destination finale (`deliveryDestination`) pour prise en charge directe par le webhook de **Safir Transport** (`POST /api/integrations/safir-commerce/webhook`).

---

## 7. SITES PILOTES & DÉPLOIEMENT INFRASTRUCTURE

| Code Site | Établissement Industriel | ERP Cible SAP | Seuil Tolérance Guérite |
|---|---|---|---|
| **`GMB-BKO`** | Grands Moulins de Bamako (Minoterie) | **SAP S/4HANA** (`OData v4`) | **±3,0 %** |
| **`CIMAL-DIA`** | Cimenterie du Mali — CIMAL (Diamou) | **SAP S/4HANA** (`OData v4`) | **±3,0 %** |
| **`DPK-KLK`** | Dépôt Pétrolier de Koulikoro (Gros) | **SAP Business One** (`Service Layer v2`) | **±2,0 %** |

- **Conteneurisation & Cloud** : pile complète définie dans `infra/docker-compose.yml` (PostgreSQL 16 + Redis 7 + API NestJS + Frontend Next.js) et manifeste Kubernetes **SAP BTP Kyma Runtime** dans `infra/kyma/deployment.yaml`.
