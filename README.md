# LocalMind

> Un clone fonctionnel de l'expérience **Claude.ai**, tournant **100 % en local** via **Ollama**.
> Streaming token par token, artifacts (Word / PDF / code), rendu Markdown live, historique persisté.
> **Zéro cloud. Zéro Python. 100 % TypeScript / Next.js.**

![stack](https://img.shields.io/badge/Next.js-14-black) ![ts](https://img.shields.io/badge/TypeScript-strict-blue) ![ollama](https://img.shields.io/badge/LLM-Ollama-orange) ![docker](https://img.shields.io/badge/Docker-Compose-2496ED)

---

## ✨ Fonctionnalités

- **Streaming SSE** — le texte apparaît progressivement, exactement comme Claude.
- **Artifacts inline** — génération de documents **Word (.docx)**, **PDF** et **blocs de code** affichés dans un panneau latéral dédié, avec téléchargement.
- **Détection d'intention** — heuristiques regex (zéro appel LLM) pour router vers `chat` / `code` / `docx` / `pdf` et injecter le bon system prompt.
- **Loading states contextuels** — messages rotatifs selon la tâche détectée.
- **Rendu Markdown live** — titres, listes, tableaux, blocs de code avec coloration syntaxique (`one-dark`).
- **Sidebar conversationnelle** — historique persisté en PostgreSQL, groupé (Aujourd'hui / Hier / 7 jours / Plus ancien), avec recherche.
- **Model switching** — choix du modèle Ollama depuis l'UI, sans redémarrage.
- **Dark mode** — via `next-themes` (classe `dark` sur `<html>`).
- **100 % offline** après le premier `docker compose up`.

---

## 🏗️ Architecture

```
┌───────────────────────────── Docker Compose ─────────────────────────────┐
│                                                                           │
│   ┌────────────────────┐      ┌──────────────┐      ┌──────────────────┐  │
│   │  app (Next.js 14)  │─────▶│  ollama      │      │  db (PostgreSQL) │  │
│   │  UI + API Routes   │      │  LLM runtime │      │  conversations   │  │
│   │  SSE streaming     │◀─────│  /api/chat   │      │  + messages      │  │
│   └─────────┬──────────┘      └──────────────┘      └────────▲─────────┘  │
│             └──────────────── Prisma ORM ────────────────────┘            │
└───────────────────────────────────────────────────────────────────────────┘
```

Le **client ne parle jamais directement à Ollama** : tout passe par les Route Handlers Next.js (`src/app/api/*`).

| Couche            | Techno                              |
| ----------------- | ----------------------------------- |
| Framework         | Next.js 14 (App Router)             |
| Langage           | TypeScript strict                   |
| Styling           | Tailwind CSS + CSS Variables        |
| Composants        | shadcn/ui (Radix)                   |
| LLM Runtime       | Ollama                              |
| Base de données   | PostgreSQL 15 + Prisma 5            |
| Génération Word   | `docx` (npm)                        |
| Génération PDF    | `jsPDF`                             |
| State client      | Zustand                             |
| Orchestration     | Docker Compose v2                   |

---

## 🚀 Démarrage rapide (Docker)

**Prérequis** : Docker + Docker Compose v2.

```bash
# 1. Copier les variables d'environnement
cp .env.example .env.local

# 2. Tout démarrer (app + Ollama + PostgreSQL)
docker compose up -d --build

# 3. Télécharger au moins un modèle dans Ollama
docker exec -it localmind_ollama ollama pull mistral
# (optionnel) d'autres modèles :
docker exec -it localmind_ollama ollama pull qwen2.5-coder:7b
docker exec -it localmind_ollama ollama pull llama2
```

> Docker Compose lit automatiquement le fichier `.env` (et non `.env.local`).
> Le plus simple : `cp .env.example .env`. Les deux fichiers contiennent les mêmes valeurs par défaut.

Ouvrez ensuite **http://localhost:3000**.

La migration Prisma (`prisma migrate deploy`) s'exécute automatiquement au démarrage du conteneur `app`.

---

## 🧑‍💻 Développement local (hors Docker)

```bash
npm install

# Démarrer uniquement les dépendances (DB + Ollama)
docker compose up -d db ollama

# Pointer la base sur localhost
# .env.local → DATABASE_URL=postgresql://localmind:localmind_secret@localhost:5432/localmind
#              OLLAMA_BASE_URL=http://localhost:11434

npm run db:migrate     # crée/applique les migrations
npm run dev            # http://localhost:3000
```

Scripts disponibles :

| Script               | Rôle                              |
| -------------------- | --------------------------------- |
| `npm run dev`        | Serveur de développement          |
| `npm run build`      | Build production (+ prisma generate) |
| `npm run start`      | Serveur production                |
| `npm run db:migrate` | `prisma migrate dev`              |
| `npm run db:generate`| `prisma generate`                 |

---

## 🔌 API (Next.js Route Handlers)

| Méthode | Route                                   | Rôle                              |
| ------- | --------------------------------------- | --------------------------------- |
| `POST`  | `/api/chat/stream`                      | Chat en **SSE streaming**         |
| `GET`   | `/api/conversations`                    | Liste des conversations           |
| `POST`  | `/api/conversations`                    | Créer une conversation            |
| `GET`   | `/api/conversations/[id]`               | Conversation + messages           |
| `DELETE`| `/api/conversations/[id]`               | Supprimer (cascade)               |
| `GET`   | `/api/conversations/[id]/messages`      | Messages d'une conversation       |
| `GET`   | `/api/models`                           | Modèles Ollama installés          |
| `POST`  | `/api/artifacts/docx`                   | Générer un `.docx`                |
| `POST`  | `/api/artifacts/pdf`                    | Générer un `.pdf`                 |

### Format des évènements SSE

```
data: {"type":"artifact_start","artifactType":"docx","conversationId":"..."}

data: {"type":"token","content":"Bonjour","conversationId":"..."}

data: {"type":"done","fullContent":"...","artifactUrl":"/artifacts/x.docx","artifactType":"docx","conversationId":"..."}

data: {"type":"error","message":"..."}
```

---

## 🗂️ Variables d'environnement

| Variable                 | Exemple                                                    |
| ------------------------ | ---------------------------------------------------------- |
| `DATABASE_URL`           | `postgresql://localmind:localmind_secret@db:5432/localmind`|
| `OLLAMA_BASE_URL`        | `http://ollama:11434`                                      |
| `NEXT_PUBLIC_OLLAMA_URL` | `http://ollama:11434`                                      |
| `DB_USER`                | `localmind`                                                |
| `DB_PASSWORD`            | `localmind_secret`                                         |
| `DEFAULT_MODEL`          | `mistral`                                                  |

---

## 🧩 Structure du projet

```
src/
├── app/
│   ├── api/                # Route Handlers (chat/stream, conversations, models, artifacts)
│   ├── chat/               # /chat et /chat/[id]
│   ├── layout.tsx
│   └── page.tsx            # redirect → /chat
├── components/             # layout / chat / artifacts / models / ui (shadcn)
├── hooks/                  # useChat, useConversations, useModels
├── lib/                    # prisma, ollama, intent, docx, pdf, sse, utils
├── stores/                 # chatStore (Zustand + persist)
├── types/                  # types partagés
└── styles/globals.css      # CSS Variables + thème
```

---

## 📄 Génération de documents

Lorsqu'une intention `docx` ou `pdf` est détectée, le contenu Markdown généré par le LLM est
parsé en sections (`# Titre`, `## Section`) puis transformé en fichier via `docx` ou `jsPDF`.
Les fichiers sont écrits dans `public/artifacts/` (monté comme volume Docker `artifacts_storage`)
et servis statiquement sous `/artifacts/{uuid}.{docx|pdf}`.

---

## 🛠️ Dépannage

- **Aucun modèle dans le sélecteur** → lancez `docker exec -it localmind_ollama ollama pull mistral`.
- **`Ollama est injoignable`** → vérifiez que le conteneur `localmind_ollama` tourne (`docker ps`).
- **Erreur de migration** → `docker compose logs app` ; la base doit être `healthy` avant l'app.
- **Le streaming est bufferisé derrière un proxy** → l'en-tête `X-Accel-Buffering: no` est déjà
  envoyé ; désactivez tout buffering de proxy intermédiaire.

---

## 📜 Licence

MIT — projet de démonstration open-source.
