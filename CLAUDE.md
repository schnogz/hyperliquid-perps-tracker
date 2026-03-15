# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Next.js 16 (App Router) fullstack starter using React 19, TypeScript 5.9 (strict), and Tailwind CSS.

## Commands

```bash
npm run dev          # Start dev server
npm run build        # Production build
npm run start        # Start production server
npm run lint         # ESLint check
npm run lint:fix     # ESLint auto-fix
npm run check:types  # TypeScript type check
npm run test         # Run Vitest tests
npm run clean        # Remove .next, out, coverage
```

## Code Style

- **ESLint**: Uses `@antfu/eslint-config` — 1tbs brace style, semicolons required, `type` over `interface`
- **Tailwind**: Utility class ordering is enforced via eslint-plugin-tailwindcss
- **TypeScript**: Strict mode with `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`
- **Path aliases**: `@/*` maps to project root, `@/public/*` maps to `public/`

## Git Conventions

- **Conventional Commits** enforced via commitlint (e.g., `feat:`, `fix:`, `chore:`)
- **Pre-commit hooks** (lefthook): ESLint auto-fix on staged files + TypeScript type check
- Node >= 22 required

## Architecture

- `app/` — Next.js App Router (server components by default)
- `styles/global.css` — Tailwind directives
- `vitest.config.mts` — Vitest with `@vitest/browser` and React plugin
