# NoteNest — AI-Powered Study Workspace

🌐 **Live Demo:** [NoteNest](https://note-nest-ten-cyan.vercel.app/)


> Turn dense lecture PDFs into structured study notes, real PowerPoint (.pptx) decks, flashcards, quizzes, and grounded AI answers with clickable page citations — built on a **₹0 free-tier stack**.

---

## Why NoteNest?

Students waste hours skimming long PDFs before exams. **NoteNest** unifies document reading, structured synthesis, active recall, and cited Q&A in one clean, distraction-free workspace.

### Dual-AI Architecture (Why Two Providers?)
- **Google Gemini (`@google/genai`, default `gemini-2.5-flash-lite`)**: Handles multimodal scanned PDF OCR, structured JSON study notes, presentation slide outlines, flashcards, and MCQ quizzes.
- **NVIDIA NIM (`integrate.api.nvidia.com`, default `nvidia/nemotron-3.5-lightning-30b-a3b`)**: Dedicated document-grounded RAG chat assistant with fallback to `qwen/qwen4-35b-a3b`. Separating generation and chat distributes load across two free developer quotas and lets each provider fail gracefully without taking down the other.

---

## Key Features

- **Dashboard**: Personalized greeting, hero upload banner, pastel KPI tiles, Quick Actions, recent docs/notes/chats, 7-day study activity bar chart, and subject breakdown donut chart.
- **Document Library & Reader**: Drag-and-drop upload for `.pdf`, `.txt`, and `.md` (up to 12 MB), subject folders with custom colors, rename/delete with confirmation, page-by-page extraction (`unpdf`), scanned-PDF detection + Gemini OCR fallback, and clickable page reader.
- **Study Notes Generator**: 6 output styles (*Quick Revision*, *Detailed Notes*, *Exam Prep*, *Key Concepts*, *Definitions*, *Chapter Summary*), length/difficulty controls, cached in Neon PostgreSQL, Markdown editor, copy, `.md` download, and print-friendly stylesheet.
- **Presentation Generator (.PPTX)**: Generate structured slide outlines with Gemini, choose from 5 themes (*Violet*, *Navy*, *Emerald*, *Minimal*, *Amber*), edit titles/bullets/speaker notes, reorder slides, preview live in 16:9, and export **genuine OpenXML `.pptx` files** powered by `pptxgenjs`.
- **AI Chat with Real Citations (RAG)**: Multi-turn conversation history, suggested questions, Markdown rendering, copy answer, and a dedicated **Source Citations** panel linking directly to the cited page in the Document Reader.
- **Flashcards**: Generate Q&A decks, smooth 3D flip revision mode (click or Spacebar), mark *Hard / Medium / Easy* with simple spaced-review scheduling persisted to Neon.
- **Quizzes**: Multiple-choice quizzes with difficulty selector, instant scoring saved to Neon, detailed answer explanations with page references, and retry mode.
- **Study Analytics**: 14-day activity area chart, quiz score progression bar chart, flashcard mastery donut chart, and recent session timeline.
- **Public Demo Mode**: Instant one-click demo workspace (`demo@notenest.app`) with pre-seeded DBMS & ML study materials kept strictly separated from real user records.
- **Settings & AI Quota Tracker**: Light/Dark theme switcher, display name editor, live daily Gemini & NVIDIA usage progress bars, and storage/auth transparency.

---

## Architecture Diagram

```mermaid
flowchart LR
  U["Student Browser (Next.js App Router)"] --> API["Next.js Route Handlers"]
  API --> DB[("Neon PostgreSQL + pgvector")]
  API --> PDF["unpdf Text Extractor & Chunker"]
  PDF --> DB
  API --> GEM["Google Gemini API (Notes, Decks, Flashcards, Quizzes, OCR)"]
  API --> RAG["RAG Retriever (Page Hint + Keyword + Cosine Fallback)"]
  DB --> RAG
  RAG --> NV["NVIDIA NIM API (Grounded Chat + Citations)"]
  API --> PPTX["PPTXGenJS (.pptx Binary Export)"]
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS v4, custom Light/Dark tokens, Lucide icons |
| Database | Neon PostgreSQL (Free tier) + `pgvector` extension |
| Auth | HTTP-only DB Sessions + `bcryptjs` hashing + Isolated Demo Mode |
| AI Generation | Google Gemini (`@google/genai`, configurable `GEMINI_MODEL`) |
| AI Chat (RAG) | NVIDIA NIM OpenAI-compatible API (`NVIDIA_MODEL`) |
| PDF & PPTX | `unpdf` (serverless-safe extraction) & `pptxgenjs` |
| Charts & Markdown | Recharts, `react-markdown`, `remark-gfm` |
| Testing | Vitest |

---

## Storage Transparency

On the ₹0 free tier, NoteNest processes uploaded PDFs **in memory** and persists **extracted page text, metadata, and indexed passages** permanently in Neon PostgreSQL. Original binary PDF files are not stored on paid object storage.

---

## Local Installation

```bash
cd notenest
npm install
cp .env.example .env.local
# Fill in DATABASE_URL, GEMINI_API_KEY, and NVIDIA_API_KEY in .env.local
node scripts/init-db.js
node scripts/seed-demo.js
npm run dev
```

Open `http://localhost:3000`.

### Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string (`sslmode=require`) |
| `GEMINI_API_KEY` | Yes (for AI gen) | Free key from [Google AI Studio](https://aistudio.google.com/) |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-2.5-flash-lite` |
| `NVIDIA_API_KEY` | Yes (for chat) | Free developer key from [NVIDIA Build](https://build.nvidia.com/) |
| `NVIDIA_MODEL` | Optional | Defaults to `nvidia/nemotron-3.5-lightning-30b-a3b` |
| `NVIDIA_FALLBACK_MODEL` | Optional | Defaults to `qwen/qwen4-35b-a3b` |
| `AUTH_SECRET` | Yes | Random 32+ character string |
| `NEXT_PUBLIC_APP_URL` | Yes | `http://localhost:3000` locally or your Vercel URL |

---

## Database & Neon Auth Setup

1. Run `node scripts/init-db.js` to create all 14 tables (`users`, `sessions`, `subjects`, `documents`, `document_passages`, `study_notes`, `presentations`, `flashcard_decks`, `quizzes`, `quiz_attempts`, `chat_conversations`, `chat_messages`, `study_activity`, `ai_usage`) and enable `pgvector`.
2. Run `node scripts/seed-demo.js` to populate the isolated public demo account (`usr_demo_notenest`).
3. **Optional Managed Neon Auth (Better Auth)**: To switch from the built-in `sessions` table to Neon Managed Auth:
   - Open your Neon Console → **Branch → Auth** and enable Neon Auth.
   - Copy the issued Auth URL and Client Key into `.env.local` (never invent placeholder credentials).
   - Register your Vercel production domain under **Trusted Origins**.

---

## Testing & Verification

```bash
# Unit tests (Vitest)
npx vitest run

# TypeScript check
npx tsc --noEmit

# Production build
npm run build
```

---

## Vercel Hobby Deployment Checklist

1. Push the repository to GitHub (`.env.local` is gitignored).
2. Import the repository into Vercel Hobby.
3. Configure `DATABASE_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `NVIDIA_API_KEY`, `NVIDIA_MODEL`, `AUTH_SECRET`, and `NEXT_PUBLIC_APP_URL` in **Project Settings → Environment Variables**.
4. Ensure `node scripts/init-db.js` and `node scripts/seed-demo.js` have been executed against your Neon database.
5. Note serverless limits: PDFs are capped at **12 MB** (and inline OCR at **8 MB**) to stay comfortably within Vercel Hobby request size and execution timeouts.

---

## AI Quota & Known Limitations

- Free-tier quotas for Gemini and NVIDIA NIM are subject to provider rate limits. NoteNest tracks daily usage per user in the `ai_usage` table and shows progress bars in **Settings**.
- NVIDIA's free developer endpoint (`integrate.api.nvidia.com`) is intended for prototyping and limited usage; public Demo Mode uses pre-grounded excerpts so visitors can explore without draining live keys.
- Password reset email delivery is not configured on the ₹0 stack (no paid SMTP provider).
- Embeddings gracefully fall back to hybrid keyword + page-hint scoring when free embedding quota is unavailable.

---

## Interview Talking Points

1. **Why two AI providers?** Separates structured generation (Gemini Flash-Lite JSON mode) from conversational RAG (NVIDIA NIM), distributing free-tier load and avoiding a single point of failure.
2. **How are PDFs processed safely on serverless?** `unpdf` parses page-by-page text without native Cairo/Canvas binaries, detects low-text scanned PDFs, chunks into overlapping 900-char passages preserving `page_number`, and stores them in Neon.
3. **How do citations stay trustworthy?** Only retrieved passages from `document_passages` are injected inside clearly delimited untrusted-data blocks. The UI displays verbatim excerpts and links directly to `/library/[id]?page=N`.
4. **How are real PowerPoint files generated?** `pptxgenjs` builds genuine OpenXML `.pptx` archives server-side in memory with custom palettes, two-column layouts, source footers, and speaker notes.
5. **Key challenge & solution:** Handling free-tier quota exhaustion and empty/scanned PDFs gracefully without faking success—solved with strict status flags (`ready` vs `failed`), cached study materials, per-user usage tracking, and explicit fallback UX.
