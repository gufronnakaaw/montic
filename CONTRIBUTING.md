# Contributing to montic

Thanks for your interest in montic. Bug reports, fixes, docs and feature ideas are all welcome.

## Before you start

- **Bugs**: open an issue with the bug report template.
- **Small fixes** (typos, docs, obvious bugs): open a pull request directly.
- **New features or bigger changes**: open a feature request first so we can agree on the approach before you spend time on it.
- **Security issues**: never open a public issue. Report them privately from the [Security tab](https://github.com/gufronnakaaw/montic/security/advisories/new).

## Local setup

You need [Bun](https://bun.sh) 1.4+, Node.js 22+ and a PostgreSQL 14+ database (a free [Neon](https://neon.tech) project, or Postgres in Docker).

```bash
git clone https://github.com/<your-username>/montic.git
cd montic
bun install
cp .env.example .env
```

Fill in `.env`:

- `DATABASE_URL`: your Postgres connection string. For a quick local database:
  ```bash
  docker run -d --name montic-db -e POSTGRES_PASSWORD=montic -p 5432:5432 postgres:17-alpine
  # DATABASE_URL="postgresql://postgres:montic@localhost:5432/postgres"
  ```
- `MONTIC_SECRET_KEY`: any random string, for example `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
- Set `MONTIC_DEMO="true"` if you don't have a Prometheus to point at. montic then serves mock metrics.

Then apply the migrations and start the dev server:

```bash
bun run db:deploy
bun run dev
```

Open http://localhost:3000 and create the admin account.

## Project layout

| Path | What lives there |
| --- | --- |
| `src/app` | Next.js routes: dashboard pages, `api/` route handlers, the `mcp` endpoint |
| `src/components` | UI, grouped by feature (`servers`, `tokens`, `overview`, ...) and shared `ui/` |
| `src/lib/server` | Server-only code: database access, auth, tokens, MCP tools |
| `src/lib/prometheus` | Prometheus client and queries |
| `prisma` | Schema and migrations |
| `site` | The landing page, a separate Next.js project with its own `package.json` |

This project uses a recent Next.js with breaking changes from older versions. When in doubt, check the docs in `node_modules/next/dist/docs/` rather than older tutorials.

## Making changes

1. Fork the repo and create a branch from `main`, for example `fix/target-status` or `feat/disk-panel`.
2. Keep each pull request focused on one thing.
3. Run the same checks as CI before pushing:
   ```bash
   bun run lint
   bunx next typegen && bunx tsc --noEmit
   bun run build
   ```
   For changes in `site/`, run the same commands inside `site/`.
4. Open a pull request against `main` and fill in the template.

### Code style

- Follow the existing patterns in the folder you're working in.
- Prefer clear names over comments. Only add a comment when the code can't explain *why* on its own.
- montic is dark-only. Please don't add a light theme.
- Don't commit secrets, real hostnames or IPs, including in screenshots and test data.

### Database changes

- Edit `prisma/schema.prisma`, then create a migration with `bun run db:migrate -- --name <short_name>`.
- Never edit a migration that's already on `main`. Add a new one instead.
- If existing data has to be moved, do it inside the migration SQL so upgrades work without manual steps.
- CI applies all migrations to an empty database and fails if they don't match the schema.

### Commit messages

We use [Conventional Commits](https://www.conventionalcommits.org) with a scope, in short and clear English:

```
feat(servers): add disk usage panel
fix(tokens): reject expired tokens on the MCP endpoint
docs(readme): explain the Docker setup
```

Common types are `feat`, `fix`, `refactor`, `perf`, `docs`, `style`, `test`, `build`, `ci` and `chore`.

### Changelog

If your change is visible to users, add a line under `## [Unreleased]` in [CHANGELOG.md](CHANGELOG.md). Mention new environment variables and migrations explicitly.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
