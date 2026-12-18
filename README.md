# GitPulse — Developer Analytics

GitPulse is a full-stack GitHub analytics dashboard built with the Next.js App Router. It reads a signed-in user's GitHub profile, accessible repositories, and contribution calendar; caches the results in PostgreSQL; and renders analytics from those persisted, real API responses.

## Features

- GitHub OAuth via Auth.js; access tokens remain in the server-side Prisma `Account` table.
- Responsive dashboard with dark/light themes, profile overview, repository search/filter/sort, language breakdown, activity chart, and contribution heatmap.
- Repository stars, forks, languages, visibility, archive/fork status, topics, and update times.
- Commit, pull request, and issue contribution totals for the last 12 months, plus the daily contribution calendar supplied by GitHub GraphQL.
- On-demand GitHub synchronization with rate-limit feedback and database-backed caching.
- Optional AI-generated activity reflection. It is off unless `OPENAI_API_KEY` is configured and the signed-in user clicks **Generate**. Only aggregate counts and language counts are sent; no source code, repository names, or GitHub token is sent to the AI provider.
- PostgreSQL schema and initial Prisma migration included.

GitHub's contribution calendar provides daily *total contributions*, not daily commit/PR/issue type breakdowns. GitPulse displays that data as-is and does not infer a per-day breakdown.

## Architecture

- `src/app/page.tsx` is a server-rendered entry point. It resolves the Auth.js session and reads the dashboard snapshot from PostgreSQL.
- `src/auth.ts` configures Auth.js and the Prisma adapter. Session objects contain the user ID, not provider tokens.
- `src/lib/github.ts` calls GitHub REST (`/user`, paginated `/user/repos`) and GraphQL (`contributionsCollection`) from the server and persists results in one database transaction.
- `src/app/api/sync/route.ts` requires an authenticated session and retrieves the GitHub token only on the server.
- `src/app/api/insights/route.ts` derives insights from the signed-in user's stored aggregate activity. OpenAI is an optional, explicit user-triggered integration.
- `prisma/schema.prisma` contains Auth.js adapter models and GitPulse profile, repository, activity, and sync-state models.

## Requirements

- Node.js 20.9 or later
- PostgreSQL 14 or later
- A GitHub OAuth App
- Optional OpenAI API key for AI-generated reflections

## Local setup

1. Install packages:

   ```bash
   npm install
   ```

2. Create a GitHub OAuth App in **GitHub → Settings → Developer settings → OAuth Apps**:
   - Homepage URL: `http://localhost:3000`
   - Authorization callback URL: `http://localhost:3000/api/auth/callback/github`

   GitPulse requests `read:user user:email repo`. The `repo` scope is used to include repositories the user can access, including private repositories. Do not expose the OAuth client secret or `AUTH_SECRET` in client-side environment variables.

3. Copy `.env.example` to `.env.local` and set:

   ```dotenv
   DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/gitpulse?schema=public"
   DIRECT_URL="postgresql://USER:PASSWORD@localhost:5432/gitpulse?schema=public"
   AUTH_SECRET="a-long-random-secret"
   AUTH_TRUST_HOST="true"
   AUTH_GITHUB_ID="your-oauth-app-client-id"
   AUTH_GITHUB_SECRET="your-oauth-app-client-secret"
   # Optional:
   OPENAI_API_KEY=""
   # OPENAI_MODEL="gpt-4o-mini"
   ```

   Generate `AUTH_SECRET` with `openssl rand -base64 32` or another secure random secret generator.

   Set `AUTH_TRUST_HOST=true` only when the app is behind a trusted proxy (for example local development or Vercel). Do not expose the app directly to untrusted host headers.
   Locally, `DATABASE_URL` and `DIRECT_URL` can be the same. In production, use a pooled connection URL for `DATABASE_URL` and the provider's direct connection URL for `DIRECT_URL` so migrations do not run through a transaction pooler.

4. Apply the checked-in migration and start the app:

   ```bash
   npm run db:deploy
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000), sign in with GitHub, and select **Sync GitHub** to load the first snapshot.

For schema changes during local development, update `prisma/schema.prisma` and run `npm run db:migrate -- --name describe_change`. Review and commit the generated migration. Generate the Prisma client with `npm run db:generate` if needed.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local Next.js development server |
| `npm run lint` | Run ESLint |
| `npm run build` | Create the production build |
| `npm run db:generate` | Generate the Prisma client |
| `npm run db:migrate` | Create/apply a development migration |
| `npm run db:deploy` | Apply committed migrations in a deployment |
| `npm run db:studio` | Open Prisma Studio |


