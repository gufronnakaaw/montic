# Changelog

All notable changes to montic are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
While montic is on `0.x`, minor releases may include breaking changes; they are always listed under **Changed** or **Removed** with upgrade steps.

## [Unreleased]

## [0.4.0] - 2026-12-16

### Added

- Edit and remove servers on the Servers page. Servers added through montic get a **⋯** menu on the card, the table and the mobile row. They also show their display name. After a removal or an address change, the old entry shows as Removing… or Updating… until Prometheus drops it.

### Fixed

- Servers that Prometheus no longer scrapes now disappear from the Servers page within about two minutes and from the server dropdown on the overview page, where they used to stay for up to a day.

## [0.3.1] - 2026-12-14

### Fixed

- **Add server** no longer requires a port, so a server behind a reverse proxy on a domain can be added. Pick http or https; without a port Prometheus uses 80 or 443.

### Changed

- Docker images are now built only for version tags; `latest` points to the newest release. The `main` and `sha-*` tags are no longer updated.

## [0.3.0] - 2026-12-03

### Added

- Explore page (`/explore`) for running PromQL against the selected data source. The editor highlights syntax and autocompletes functions and metric names. Results show as a graph, a table or raw JSON, in range or instant mode, and follow the time range and refresh interval. The query lives in the URL, so it can be shared, and recent queries are kept in the browser.
- Metrics browser in Explore. Search metrics, filter them by type, pick label values, and insert the selector into the query, wrapped in `rate()` for counters.
- **Open in Explore** in the panel menu on the overview page.
- Show and hide toggle for the password on the sign-in page.

### Fixed

- The **Sign out?** dialog no longer opens again after signing back in.

## [0.2.0] - 2026-12-02

### Added

- Sign-in. A first-run setup wizard at `/setup` creates the admin account and connects the first data source, either your own Prometheus or the public demo. Every page and API now requires a session, except `/mcp` and `/api/sd/*`, which use bearer tokens. Signing out asks for confirmation.
- API tokens page (**Settings → API tokens**) with separate tabs for service discovery and MCP tokens. Tokens can expire after 7, 30 or 90 days, a year, or never, and show when they were last used. They can be renamed and revoked, and revoked or expired tokens can be removed.
- MCP server at `/mcp` (Streamable HTTP) for Claude Code, Cursor, VS Code and other MCP clients, with tools to query metrics, list servers and targets, and manage managed targets and data sources. Each token sees only the tools it allows.
- The setup snippet for `prometheus.yml` (`http_sd_configs`) now lives on the service discovery tab of the API tokens page.
- Docker support. A `Dockerfile` and a `docker-compose.yml` that runs montic with its own PostgreSQL. Migrations run automatically when the container starts.
- Prebuilt images for `linux/amd64` and `linux/arm64` on `ghcr.io/gufronnakaaw/montic`, built by GitHub Actions on every push to `main` (tag `latest`) and on version tags (for example `1.2.3` and `1.2`).

### Changed

- A database is now required. montic stops at startup with a clear error when `DATABASE_URL` is not set. `PROMETHEUS_URL` still works, as an extra read-only data source.
- Database migrations run automatically: `bun run start` and the Vercel build apply pending migrations before montic starts. Running `bun run db:deploy` by hand is no longer needed.
- montic now works with any PostgreSQL 14+ database, not only Neon. The Neon serverless driver was replaced with the standard PostgreSQL driver; existing Neon connection strings keep working.
- The database client is now reused across requests in production instead of being created on every call.
- **Nodes is now Servers.** The page moved from `/nodes` to `/servers` (old links redirect), the API from `/api/nodes` to `/api/servers` (the list field is now `servers`), the MCP tool `list_nodes` is now `list_servers`, and the API token permission `nodes` is now `servers`. Existing tokens are migrated automatically. Prometheus jobs and `/api/sd/node` are unchanged.
- MCP tokens now list the exact tools they may call, picked one by one with checkboxes (grouped by area, with a group checkbox to pick all), instead of read or write access per area. Existing tokens keep the same tools. The `/api/tokens` field `grants` is replaced by `tools`.
- Targets is now called Scrape targets and sits with Settings in a new System group in the sidebar. Servers moved up, right under Overview.
- The Overview filters are replaced by one server picker: every server from every job in one searchable list, with up/down status, previous/next buttons and the `/`, `[` and `]` shortcuts. The data source is picked only in the sidebar now.
- Server cards and the server table list the other exporters scraped on the same host, and link to them in Scrape targets. Scrape targets has a new Server column that links back.
- Adding a server now warns when the port belongs to a different exporter, and after the first scrape it checks for node_exporter metrics. If they are missing, it offers to keep the endpoint as a scrape target or remove it.
- Servers and Overview explain what is going on when Prometheus is connected but no target runs node_exporter.
- Settings is split into two pages, **Data sources** (`/settings/data-sources`) and **API tokens** (`/settings/tokens`), shown as a submenu in the sidebar. `/settings` redirects to Data sources.
- `MONTIC_SECRET_KEY` now also signs sign-in sessions, and setup won't continue until it is set. Changing it signs everyone out.

### Database

- New migrations `20261201090000_users`, `20261201120000_api_token_grants`, `20261201150000_servers_resource` and `20261201170000_api_token_tools`. They are applied automatically on start, and existing tokens keep their access.

## [0.1.0] - 2026-11-30

First public release.

### Added

- Overview dashboard for Prometheus and node_exporter metrics, with `job`, `instance` and data source filters, time range picker and auto refresh.
- Targets view: scrape targets grouped by job, up/slow/down summary, last scrape error and duration, search and filters.
- Nodes view with a guided "Add node" flow: details, node_exporter install snippet, and a live check that the target is being scraped.
- Managed targets served to Prometheus through `http_sd_configs` (`/api/sd`), protected by `montic_sd_` bearer tokens. Managed targets carry the `montic_managed` and `montic_name` labels.
- Multiple data sources (Prometheus and Alertmanager) with per-source health, a default source and encrypted credentials at rest.
- Running without a database: a single Prometheus can be configured with `PROMETHEUS_URL`.
- Demo mode (`MONTIC_DEMO=true`) that serves built-in mock data.
- Command palette, keyboard shortcuts, collapsible sidebar with an animated active-item rail, and a mobile navigation drawer.
- Placeholder pages for Dashboards, Explore and Alerts.

### Database

- Initial migration `20261129090711_init`. Run `bun run db:deploy` when setting up a database.
