# card-game-framework

Config-driven monorepo framework for building stat-comparison card games at scale. Powers two production mobile apps (Wrestling Cards, Football Cards — repos kept private to protect product IP) shipped solo to App Store and Google Play in under three months using AI-assisted development.

## What's here

A TypeScript npm-workspaces monorepo. Add a new game by writing one config file and picking the modules it needs; the rest stay dormant.

### Packages
- `core` — runtime, config validation, shared types
- `mobile` — React Native shared shell
- `server` — backend services
- `backoffice` — admin tooling

### Modules (17 today, mix and match per game)
`achievements` · `arcade` · `auth` · `collection` · `daily-rewards` · `fantasy` · `iap` · `marketplace` · `matchmaking` · `multiplayer` · `notifications` · `packs` · `progression` · `social` · `tournaments` · `ultimate-team` · `wagers`

## How a new game ships

1. Add `apps/<game-name>/game.config.ts` defining stats, rules, content sources
2. Pick which modules the game needs
3. Reuse the shared mobile shell, server, and backoffice
4. Generate content data and ship

The framework was extracted from a working production codebase, not designed in the abstract.

## Stack

TypeScript · npm workspaces · React Native · Node.js (NestJS) server · Postgres

## Status

Production framework in active use. Two apps built on it are live on App Store and Google Play. The `apps/` directory and product-specific data are kept private; this repo is the reusable architecture layer.
