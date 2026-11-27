---
name: Safir Commerce — Tandem Design System
description: Charte Tandem industrielle unifiée pour le portail B2B et les guérites usines (écosystème Safir Connect)
colors:
  tandem-navy: "#0a1f44"
  tandem-blue: "#1260ec"
  tandem-blue-deep: "#0a4bd0"
  tandem-orange: "#f7931e"
  surface-canvas: "#f4f7fc"
  surface-card: "#ffffff"
  surface-border: "#dce4f0"
  text-primary: "#0f1b33"
  text-muted: "#4f607a"
  dark-canvas: "#07142b"
  dark-surface: "#0d1f3d"
  dark-text: "#f1f5f9"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Plus Jakarta Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Plus Jakarta Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: "Plus Jakarta Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: "Plus Jakarta Sans, Segoe UI, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 700
    letterSpacing: "0.06em"
rounded:
  sm: "8px"
  md: "10px"
  lg: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.tandem-blue}"
    textColor: "{colors.surface-card}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.tandem-blue-deep}"
  card-surface:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.lg}"
    padding: "20px"
  input-field:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
    height: "40px"
---

# Design System: Safir Commerce — Tandem

## Overview

**Creative North Star: "La Tour de Contrôle Industrielle"**

Safir Commerce adopte intégralement la **Charte Tandem** (`tandem.safirconsulting.net`), partagée avec son application sœur **Safir Transport**. L'esthétique privilégie la lisibilité immédiate en environnement industriel exigeant (directions d'usines, distributeurs B2B et agents de guérite sur tablette de piste), la hiérarchie stricte des données chiffrées (tonnages, litrages à 15 °C, encours FCFA, pièces SAP) et le cloisonnement clair des rôles.

**Key Characteristics:**
- Contraste assumé entre la navigation latérale bleu saphir profond et les surfaces de travail claires aérées.
- Signature géométrique reconnaissable : ruban d'angle orange sur les cartes maîtresses et barre active verticale sur la navigation.
- Prise en charge native du mode clair, du mode sombre et du basculement bilingue FR/EN.

## Colors

La palette associe autorité institutionnelle (bleu saphir), précision transactionnelle (bleu électrique) et signalétique terrain haute visibilité (orange sécurité).

### Primary
- **Tandem Navy** (`#0a1f44`): Barre latérale de navigation, en-têtes de tableaux, fond du panneau gauche d'authentification et afficheurs numériques guérite.
- **Tandem Blue** (`#1260ec`) / **Deep Blue** (`#0a4bd0`): Actions principales, états sélectionnés, anneaux de focus et barre d'occupation des quotas.

### Secondary
- **Safety Orange** (`#f7931e`): Ruban d'angle signature, barre indicatrice du lien actif dans le menu latéral, alertes financières et actions caméra/sync piste.

### Neutral
- **Cool Canvas** (`#f4f7fc`): Arrière-plan général de l'espace de travail en mode clair.
- **Pure Surface** (`#ffffff`): Cartes, dialogues et champs de saisie.
- **Slate Hairline** (`#dce4f0`): Bordures de cartes, séparateurs et grilles de tableaux.
- **Ink Navy** (`#0f1b33`) & **Muted Slate** (`#4f607a`): Texte principal et libellés secondaires calibrés pour respecter WCAG AA (>= 4.5:1) sur fond blanc et teinté.
- **Dark Mode Surface** (`#07142b` / `#0d1f3d` / `#a8bad6`): Surfaces nocturnes pour l'exploitation en guérite de nuit.

### Named Rules
**The Tabular Integrity Rule.** Tous les montants en FCFA, quantités industrielles, tolérances (%) et références SAP utilisent `font-variant-numeric: tabular-nums` pour garantir l'alignement vertical parfait en tableau.

## Typography

**Display Font:** Plus Jakarta Sans (fallback: Segoe UI, system-ui, sans-serif)
**Body Font:** Plus Jakarta Sans (fallback: Segoe UI, system-ui, sans-serif)

**Character:** Une linéale géométrique moderne et lisible à faible taille, offrant une excellente distinction des chiffres et des libellés techniques ERP.

### Hierarchy
- **Display** (800, 2.25rem, 1.15): Titres d'accueil et accroches institutionnelles.
- **Headline** (800, 1.5rem, 1.25): En-têtes de portail (Direction Usine, Distributeur, Guérite).
- **Title** (700, 0.875rem, 1.2): Titres de cartes et de panneaux analytiques.
- **Body** (500, 0.875rem, 1.5): Texte courant, descriptions et cellules de tableaux.
- **Label** (700, 0.6875rem, tracking 0.06em, uppercase): Étiquettes de formulaires, en-têtes KPI et catégories de menu.

## Layout

Architecture à barre latérale fixe repliable (`252px` ouverte / `72px` repliée) couplée à une barre supérieure en verre dépoli (`64px`) intégrant recherche `Ctrl+K`, sélecteur rapide de profil, thème clair/sombre et langue. Le contenu principal est centré dans un conteneur fluide (`max-width: 1360px`) avec grilles responsives `1 -> 2 -> 4` colonnes pour les indicateurs et `12` colonnes pour les vues mixtes catalogue/commande ou contrôle/pesée.

## Elevation & Depth

Les surfaces reposent sur une bordure fine (`1px`) et une ombre portée douce orientée vers le bas (`0 6px 22px rgba(10, 31, 68, 0.055)` en clair, `0 10px 28px rgba(0, 0, 0, 0.34)` en sombre). La hiérarchie provient du contraste entre le fond de toile et la carte plutôt que d'empilements d'ombres lourds.

## Shapes

- **Cartes & Modales:** Rayon généreux (`16px`), optionnellement dotées du coin supérieur droit coupé orange sur les cartes primaires.
- **Champs & Boutons:** Rayon fonctionnel (`10px`), hauteur standardisée (`40px` pour les saisies, `36px`–`44px` pour les boutons).
- **Pilules & Badges:** Rayon complet (`9999px`) pour les contrôles d'en-tête flottants et filtres rapides.

## Components

### Buttons
- **Primary:** Fond bleu Tandem, texte blanc gras, ombre discrète, hauteur minimale `36px` (`44px` sur actions critiques de validation).
- **Orange Action:** Réservé aux actions piste prioritaires (scan caméra QR, synchronisation hors-ligne).
- **Outline / Secondary:** Bordure fine sur surface neutre ou teinte bleu pâle (`#eef4fc`).

### Cards / Containers
- **Corner Style:** `16px` de rayon, bordure `1px`, padding interne `20px`.

### Inputs / Fields
- **Style:** Hauteur minimale `40px`, rayon `10px`, focus avec bordure bleu Tandem et anneau doux `3px`.

### Navigation
- **Style:** Dégradé vertical saphir, liens à rayon `10px`, barre indicatrice verticale orange de `4px` sur l'élément actif.

## Do's and Don'ts

### Do:
- **Do** utiliser `tabular-nums` sur toutes les colonnes chiffrées et compteurs KPI.
- **Do** préserver les contrastes >= 4.5:1 dans les deux thèmes (clair et sombre).
- **Do** fournir des états `Skeleton` et des messages d'erreur actionnables sur chaque appel SAP/API.

### Don't:
- **Don't** afficher d'emojis à la place des icônes vectorielles `Lucide React`.
- **Don't** exposer d'informations techniques sensibles sur les écrans d'erreur ou d'authentification sans besoin métier.
- **Don't** imbriquer plusieurs cartes à ombre portée les unes dans les autres.
