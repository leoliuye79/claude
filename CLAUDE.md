# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**LangBuddy** (`lang-buddy-react`) is a React 19 + TypeScript + Vite SPA for chatting with AI language-learning agents. It is wrapped with Capacitor for Android/iOS builds and deployed as a static site to GitHub Pages under the `/claude/` base path.

A legacy Flutter implementation lives in `lang_buddy/` and is **not** the active codebase — all new work goes in `src/`.

## Commands

```bash
npm run dev          # Vite dev server
npm run build        # tsc -b && vite build (CI runs tsc --noEmit separately)
npm run lint         # eslint .
npm test             # vitest run (one-shot)
npm run test:watch   # vitest in watch mode
npm run preview      # preview the production build
```

Run a single test file or pattern:

```bash
npx vitest run src/store/index.test.ts
npx vitest run -t "createConversation"
```

Install with `npm ci --legacy-peer-deps` (required — matches CI). Node 20.

## Architecture

### State: single Zustand store with persistence (`src/store/index.ts`)
All app data (agents, conversations, messages, AI config, onboarding, dark mode) lives in one `useStore` created via `zustand` + `persist` middleware under localStorage key `lang-buddy-storage`. Key points:

- `persist.merge` is customized so that when new agents are added to `defaultAgents`, they appear for returning users without clobbering their custom agents (merge by `id`).
- `sendMessage` is the central action: appends a user `Message`, calls `services/aiClient.sendMessage`, then appends the agent's reply. If no `apiKey` is set, it injects a bilingual "configure API key" notice instead of calling the network. Network errors are stored as a `systemNotice` message with `status: 'failed'`.
- Only the last 20 text messages of a conversation are sent as history context.

When adding new persisted fields, extend `partialize` **and** consider the `merge` function — forgetting either breaks upgrades for existing users.

### AI client: provider-agnostic with inline corrections (`src/services/aiClient.ts`)
`sendMessage(config, systemPrompt, messages)` dispatches to `sendToClaude` (Anthropic Messages API, uses `anthropic-dangerous-direct-browser-access: true`) or `sendToOpenAI` (OpenAI-compatible, `baseUrl` configurable for custom providers). Both responses are run through `parseCorrectionBlock`, which extracts a fenced ```` ```correction ```` JSON block embedded in the model reply, lifts it into a typed `Correction`, and `cleanContent` strips the block from the displayed text. The schema for that block is defined in `src/config/systemPrompts.ts` — **keep the parser and the prompt schema in sync**.

### System prompt builder (`src/config/systemPrompts.ts`)
`buildSystemPrompt(agent)` assembles the per-request system prompt from the agent's `style` (teaching style) and `correctionMode` via lookup tables, plus personality/level/topics, and appends the correction-block schema as a JSON example. Changing the correction JSON shape here requires matching updates in `aiClient.parseCorrectionBlock` and the `Correction`/`CorrectionDetail` types.

### Types (`src/types/index.ts`)
Domain types (`Agent`, `Conversation`, `Message`, `Correction`, `AIModelConfig`) and string-literal unions (`AgentRole`, `TeachingStyle`, `CorrectionMode`, `MessageType`, `MessageStatus`, `AIProvider`) are centralized here. Adding a new role/style/mode means updating: the union, `ROLE_LABELS` (if applicable), the instruction tables in `systemPrompts.ts`, and any UI selectors.

### Routing (`src/App.tsx`)
`BrowserRouter` uses `basename="/claude"` to match the GitHub Pages sub-path. Onboarding is gated by `onboardingDone`: before completion, only `OnboardingPage` renders. `MainLayout` hosts the bottom-nav routes (`/`, `/contacts`, `/discover`, `/settings`); full-screen routes (`/chat/:conversationId`, `/agent/:agentId`, etc.) render outside the layout.

### GitHub Pages deep-link workaround
`index.html` contains a redirect-decoding script and `public/404.html` is the SPA fallback — both are required for deep links to work on Pages. Don't remove them.

### Styling
Tailwind CSS v4 via the `@tailwindcss/vite` plugin. Theme tokens (custom colors, dark palette) are declared in `src/index.css` with `@theme { ... }` and a `@custom-variant dark (&:where(.dark, .dark *))`. Dark mode is toggled by adding `.dark` to `<html>` in `App.tsx` based on `darkMode` store state — do not switch to `prefers-color-scheme`-only logic without updating that effect.

### Mobile shell
`capacitor.config.ts` points `webDir` at `dist`, so `npm run build` must run before `npx cap sync`. `appId` is `com.langbuddy.app`.

## Conventions

- Path alias `@/*` → `src/*` (configured in both `tsconfig.app.json` and `vite.config.ts`). Use it for all cross-directory imports.
- `verbatimModuleSyntax` is on: import types with `import type { ... }`.
- Tests are colocated next to the source (`foo.ts` + `foo.test.ts`). Vitest globals are enabled (`globals: true`, `environment: 'jsdom'`, setup in `src/test/setup.ts` which loads `@testing-library/jest-dom/vitest`) — no explicit `import { describe, it, expect }` needed.
- ESLint config lives in `eslint.config.js` (flat config). `noUnusedLocals` and `noUnusedParameters` are enabled in tsconfig — prefix intentionally unused params with `_`.
- UI copy is intentionally bilingual (Chinese + English); match the surrounding style when editing user-facing strings.

## CI / Deploy

- `.github/workflows/ci.yml`: on push/PR to `main` — `npm ci --legacy-peer-deps`, `tsc --noEmit`, `npm test`, `npm run build`. Keep all four green.
- `.github/workflows/deploy.yml`: builds and publishes `dist/` to GitHub Pages on push to `main` (and a legacy `claude/language-learning-ai-app-m5nVp` branch). Because `vite.config.ts` sets `base: '/claude/'`, the site lives at `<user>.github.io/claude/` — don't change `base` without updating the router `basename` and the Pages configuration together.
