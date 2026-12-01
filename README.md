<p align="center">
  <img src=".github/assets/montic-banner.png" alt="montic: self-hosted monitoring for Prometheus" width="100%">
</p>

<p align="center">
  A fast, focused UI for Prometheus and node_exporter.<br>
  See your servers at a glance, add new ones without editing <code>prometheus.yml</code>, and let AI assistants read your metrics over MCP.
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#features">Features</a> ·
  <a href="#service-discovery">Service discovery</a> ·
  <a href="#mcp-for-ai-assistants">MCP</a> ·
  <a href="#configuration">Configuration</a>
</p>

![montic Overview](.github/assets/screenshots/overview.png)

## Why montic

I run a few personal servers and wanted to keep an eye on them without paying for another machine just to host a dashboard. The usual monitoring UIs expect a long-running server of their own, which is one more VPS to rent, patch and keep alive, often costing more than the servers being watched.

montic is the dashboard I wanted instead: a Next.js app that deploys to Vercel and similar serverless platforms on their free tier, with a free PostgreSQL database such as Neon. Prometheus keeps doing what it's good at, collecting and storing metrics. montic only reads them and keeps a small amount of its own state. There's nothing else to host.

It deliberately does less than a full observability suite. It covers what one person running a handful of servers needs day to day: how each server is doing, what Prometheus is scraping, and an easy way to add the next server.

## Features

- **Overview**: CPU, memory, disk and network for one server, with a searchable server picker and `/`, `[` and `]` shortcuts.
- **Servers**: every machine running node_exporter, with live usage, uptime and the other exporters on the same host.
- **Add a server in a few clicks**: a guided flow from the install command to a live scrape check. Prometheus picks the new server up through HTTP service discovery.
- **Scrape targets**: everything Prometheus scrapes, grouped by job, with up, slow and down states, the last error, scrape duration and the server each target runs on.
- **Multiple data sources**: Prometheus and Alertmanager connections with health checks. Credentials are encrypted at rest.
- **API tokens**: bearer tokens for Prometheus service discovery and for MCP clients, with expiry, last-used time and revocation.
- **MCP server**: Claude Code, Cursor, VS Code and other MCP clients can query metrics and manage targets, limited to the tools you allow for each token.
- **Sign-in**: a first-run setup wizard creates the admin account. Every page and API requires a session.

Dashboards, Explore (PromQL) and Alerts are on the roadmap.

<table>
  <tr>
    <td width="50%"><img src=".github/assets/screenshots/servers.png" alt="Servers"></td>
    <td width="50%"><img src=".github/assets/screenshots/scrape-targets.png" alt="Scrape targets"></td>
  </tr>
  <tr>
    <td align="center"><sub>Servers, with the exporters running on each host</sub></td>
    <td align="center"><sub>Scrape targets, grouped by job with the last 20 scrapes</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/assets/screenshots/add-server.png" alt="Add server"></td>
    <td width="50%"><img src=".github/assets/screenshots/mcp-token-tools.png" alt="MCP token tools"></td>
  </tr>
  <tr>
    <td align="center"><sub>Add a server: details, install, verify</sub></td>
    <td align="center"><sub>Pick exactly which MCP tools a token can call</sub></td>
  </tr>
</table>

## How it works

montic does not collect metrics itself. It reads them from your Prometheus and stores only its own settings (account, data sources, managed targets and tokens) in PostgreSQL.

```
 node_exporter, nginx, …  ◀── scrape ──  Prometheus  ◀── PromQL ──  montic  ──▶  PostgreSQL
                                             │                         ▲
                                             └── http_sd: "which targets?" ─┘
```

Servers are the hosts that expose node_exporter's `node_uname_info`. Scrape targets are every endpoint Prometheus scrapes, including other exporters on those hosts.

## Quick start

### Requirements

- [Bun](https://bun.sh) 1.4 or later
- A Prometheus server. No Prometheus yet? The setup wizard can connect to the public demo at `prometheus.demo.prometheus.io`.
- PostgreSQL 14 or later: [Neon](https://neon.tech), Supabase, a managed database from your cloud provider, or your own server

### 1. Install

```bash
git clone https://github.com/gufronnakaaw/montic.git
cd montic
bun install
cp .env.example .env
```

### 2. Configure

Set two variables in `.env`:

```env
DATABASE_URL="postgresql://montic:password@db.example.com:5432/montic"
MONTIC_SECRET_KEY="<generated key>"
```

Generate the secret key once and keep it. It signs sessions and encrypts stored credentials:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

You don't need to create any tables. montic creates and updates them when it starts. See [Database](#database) for Neon, poolers and running PostgreSQL in Docker.

### 3. Run

```bash
bun run build
bun run start
```

`bun run start` applies pending migrations, then serves montic on [http://localhost:3000](http://localhost:3000).

### 4. Set up

On first visit montic opens the setup wizard:

1. Create the admin account.
2. Connect a data source: your own Prometheus or the public demo.

After that, sign in at `/login`.

## Service discovery

Targets you add in montic (with **Add server** or **Add target**) are stored in montic and served to Prometheus over [`http_sd_configs`](https://prometheus.io/docs/prometheus/latest/configuration/configuration/#http_sd_config). You edit `prometheus.yml` once per job. After that, new servers are added from montic.

1. Go to **Settings → API tokens → Service discovery** and create a token.
2. Add one block per job to `prometheus.yml` and reload Prometheus:

```yaml
scrape_configs:
  - job_name: node
    http_sd_configs:
      - url: https://montic.example.com/api/sd/node
        refresh_interval: 30s
        authorization:
          credentials: montic_sd_xxxxxxxx
```

The same page shows the snippet with your URL for every job. Prometheus must be able to reach montic, and the targets themselves.

Managed targets carry the labels `montic_managed="true"` and `montic_name`. Disabling or deleting a target in montic removes it from Prometheus on the next refresh.

## MCP for AI assistants

montic serves the [Model Context Protocol](https://modelcontextprotocol.io) at `/mcp` (Streamable HTTP).

1. Go to **Settings → API tokens → MCP**, create a token and tick the tools it may use.
2. Add montic to your client:

```bash
claude mcp add --transport http montic https://montic.example.com/mcp \
  --header "Authorization: Bearer montic_mcp_xxxxxxxx"
```

Or, for clients that use a JSON config:

```json
{
  "mcpServers": {
    "montic": {
      "url": "https://montic.example.com/mcp",
      "headers": { "Authorization": "Bearer montic_mcp_xxxxxxxx" }
    }
  }
}
```

| Area | Read tools | Write tools |
| --- | --- | --- |
| Metrics | `query`, `query_range`, `label_values` | |
| Servers | `list_servers` | |
| Scrape targets | `list_targets`, `list_managed_targets` | `add_targets`, `update_target`, `delete_target` |
| Data sources | `list_data_sources`, `test_data_source` | `add_data_source`, `update_data_source`, `delete_data_source` |

A client sees only the tools its token allows. Changes to a token apply on the next request. Clients that require OAuth can't connect yet.

## Configuration

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string used at runtime (the pooled one, if your provider offers it). |
| `DIRECT_URL` | With a pooler | Direct connection string for migrations. Falls back to `DATABASE_URL`. |
| `MONTIC_SECRET_KEY` | Yes | Signs sessions and encrypts stored credentials. Changing it signs everyone out and makes saved data source passwords unreadable. |
| `MONTIC_PUBLIC_URL` | No | The address Prometheus and MCP clients use to reach montic, shown in the snippets. Defaults to the request origin. |
| `PROMETHEUS_URL` | No | Adds a read-only Prometheus data source from the environment. |
| `PROMETHEUS_TOKEN` | No | Bearer token for `PROMETHEUS_URL`. |
| `PROMETHEUS_USERNAME` / `PROMETHEUS_PASSWORD` | No | Basic auth for `PROMETHEUS_URL`. |
| `MONTIC_DEMO` | No | Set to `true` to serve built-in sample data, for screenshots and demos. |

### Database

**Neon.** In the Neon console, open your project and click **Connect**. Copy the string with **Connection pooling** on (its host contains `-pooler`) as `DATABASE_URL`, and the string with pooling off as `DIRECT_URL`. Change `sslmode=require` to `sslmode=verify-full` to keep the same security and silence the driver's SSL warning.

**Other poolers.** If `DATABASE_URL` goes through PgBouncer, Supabase's pooler or similar, set `DIRECT_URL` to the direct connection so migrations can run.

**Docker.** To run PostgreSQL locally:

```bash
docker run -d --name montic-db -e POSTGRES_USER=montic -e POSTGRES_PASSWORD=montic -e POSTGRES_DB=montic -p 5432:5432 postgres:17
```

```env
DATABASE_URL="postgresql://montic:montic@localhost:5432/montic"
```

## Deployment

**Docker.** Images for `linux/amd64` and `linux/arm64` are published to `ghcr.io/gufronnakaaw/montic`. The bundled Compose file runs montic with its own PostgreSQL:

```bash
curl -O https://raw.githubusercontent.com/gufronnakaaw/montic/main/docker-compose.yml
echo "MONTIC_SECRET_KEY=$(openssl rand -base64 32)" > .env
docker compose up -d
```

montic is then on [http://localhost:3000](http://localhost:3000) and runs its migrations on every start. To use an existing database instead, run the image on its own:

```bash
docker run -d --name montic -p 3000:3000 \
  -e DATABASE_URL="postgresql://montic:password@db.example.com:5432/montic" \
  -e MONTIC_SECRET_KEY="<generated key>" \
  ghcr.io/gufronnakaaw/montic:latest
```

Set `POSTGRES_PASSWORD` in `.env` before the first start to change the bundled database password, and `MONTIC_PORT` to publish on another port. Run `docker compose up -d --build` to build the image from source instead of pulling it.

**Your own server.** Run `bun run build` and `bun run start` behind a reverse proxy that terminates HTTPS (Caddy, nginx, Traefik). Set `MONTIC_PUBLIC_URL` to the public address.

**Vercel.** Import the repository, add the variables under **Settings → Environment Variables** and deploy. The `vercel-build` script migrates the database before building. You can create the database from Vercel's **Storage** tab with the Neon integration, which fills in `DATABASE_URL`.

## Security

- Passwords are hashed with scrypt. Sessions are signed, HTTP-only cookies.
- Data source passwords and tokens are encrypted at rest with `MONTIC_SECRET_KEY`.
- API tokens are stored as SHA-256 hashes and shown in full only once. They can expire and can be revoked at any time.
- Sign-in is not rate limited yet. If montic is reachable from the internet, put it behind a VPN or an authenticating proxy (for example Cloudflare Access, Authelia or oauth2-proxy), or at least behind HTTPS with a strong password.

## Development

```bash
bun run dev
```

| Command | Purpose |
| --- | --- |
| `bun run lint` | ESLint |
| `bunx tsc --noEmit` | Type check |
| `bun run db:migrate` | Create and apply a migration in development |
| `bun run db:studio` | Browse the database |

Built with Next.js, React, Tailwind CSS, Prisma and TanStack Query.

## Upgrading

Read [CHANGELOG.md](CHANGELOG.md) before upgrading. Breaking changes, new environment variables and database migrations are listed for every release. Then:

```bash
git pull
bun install
bun run build
bun run start
```

Migrations run automatically on start. Back up your database before upgrading across a release that lists a migration.

## License

[MIT](LICENSE)
