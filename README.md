# NOVA AI

A minimalist, production-grade AI chatbot built with React, TypeScript, Vite, plain CSS, Google Gemini (`@google/genai`), and Supabase.

## Features

- **Minimalist Dark-First Interface**: Default `#0B0D10` dark theme with subtle 1px hairline borders, responsive desktop/tablet/mobile layout, and a dark/light theme switcher.
- **Multi-Turn Streaming Chat**: Real-time Server-Sent Events (SSE) streaming powered by the official `@google/genai` Interactions API (`gemini-3.1-flash-lite`) on the server.
- **Rich Markdown & Syntax Highlighting**: GitHub-flavored Markdown rendering (`react-markdown` + `remark-gfm`) and syntax-highlighted code blocks (`highlight.js`) with one-click copy buttons.
- **Conversation Management**: Collapsible sidebar, New Chat creation, persistent history, regenerate response, copy response, clear conversation, and delete confirmation dialogs.
- **Supabase Auth & Database + Guest Mode**: Full user authentication and PostgreSQL persistence with Row Level Security (RLS), plus instant Guest chat mode stored locally in the browser when signing in is optional.
- **Vercel-Ready Serverless Backend**: `api/chat.ts` serverless endpoint for Vercel and `server.ts` Express server for local development.

## Project Structure

```text
api/
  chat.ts               # Vercel Serverless Function for /api/chat
src/
  components/           # Modular UI components (Sidebar, MessageList, ChatInput, etc.)
  hooks/                # Custom hooks (useAuth, useChat, useTheme)
  lib/                  # Gemini server helper, Supabase client, SSE API client, pure utilities + tests
  pages/                # ChatPage and AuthPage
  styles/               # Plain CSS modules (tokens, layout, components, markdown)
  types/                # TypeScript definitions
  App.tsx
  main.tsx
  index.css
supabase/
  schema.sql            # PostgreSQL tables, indexes, triggers, and RLS policies
server.ts               # Local Express + Vite dev/production server
vercel.json             # Vercel SPA + API routing configuration
```

## Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

### Variable Security Classification

| Variable | Exposure | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | **Safe for browser** (bundled into Vite client) | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | **Safe for browser** (protected by Supabase RLS policies) | Your Supabase public anon/publishable key |
| `GEMINI_API_KEY` | **Server-only secret** (NEVER expose or prefix with `VITE_`) | Google Gemini API key used strictly by `/api/chat` |

## Setup & Installation

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure Supabase (for authenticated accounts & cloud persistence)**

   - Create a project in [Supabase](https://supabase.com/).
   - Open the **SQL Editor** in your Supabase dashboard and run the contents of `supabase/schema.sql`.
   - This creates the `conversations` and `messages` tables along with Row Level Security (RLS) policies ensuring users can only access their own records.
   - Copy your Project URL and Anon Key into `.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
   - *(Optional)* NOVA AI also works immediately in **Guest mode** without Supabase credentials.

3. **Configure Gemini API Key**

   - Obtain an API key from Google AI Studio and set `GEMINI_API_KEY` in `.env` (for local development) or in your hosting environment secrets.

4. **Run locally**

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`.

5. **Run unit tests and typecheck**

   ```bash
   npx tsx --test src/lib/chatUtils.test.ts
   npm run lint
   ```

6. **Build for production**

   ```bash
   npm run build
   ```

## Deploying to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket and import it into [Vercel](https://vercel.com/).
2. Vercel automatically detects `vercel.json` (`npm run build`, `dist/` output, and `/api/chat` serverless function).
3. In **Project Settings -> Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`
4. Deploy. `GEMINI_API_KEY` remains strictly on the Vercel serverless backend and is never sent to the browser.
