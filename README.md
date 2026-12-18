# EduBridge Playwright Automation

## CI/CD Execution Strategy

### Workflow order and triggers

`.github/workflows/playwright-ci.yml` runs for pull requests targeting `main`, pushes to `main`, manual dispatches, and nightly at **02:17 UTC** (`17 2 * * *`). The nightly schedule is 17 minutes past the hour to stay clear of Moodle's hourly sandbox reset boundary.

The workflow first installs dependencies and runs ESLint, TypeScript checking, and the Newman API smoke collection. The UI jobs depend on that validation job, so they cannot start until validation succeeds. Three UI shard jobs then run in parallel in the official Playwright Docker image matching the locked Playwright version. A merge job downloads their blob reports and creates one consolidated HTML report.

### Workers and shards

- **Workers** are parallel Playwright worker processes inside one test execution. They execute tests concurrently within a shard.
- **Shards** divide the test suite into independent groups. GitHub Actions runs each shard in a separate job/container.
- Three shards were selected to reduce wall-clock time while bounding concurrency to three jobs and one worker per job.
- Each shard uses one Playwright worker (`workers: process.env.CI ? 1 : undefined`). The three shards therefore run concurrently, but each shard runs tests serially.
- UI tests are selected from `tests/ui` (lowercase, matching the repository path) and Playwright's `--shard` option prevents a test from being run by multiple shards.
- The configured browser project is part of Playwright's test identity. The same spec intentionally runs once for Chromium, Firefox, and WebKit; each browser/test pair is assigned to one shard.

Shards do **not** isolate shared Moodle data. To reduce collisions:

- Generate unique test data from Run IDs, including usernames, course short names, and activity names.
- Avoid shared mutable test records and use independent browser contexts.
- Clean up records created by tests where practical.
- Keep worker counts low when tests depend on shared Moodle courses or other shared resources.
- Review tests that select or mutate common sandbox records before increasing workers or shard count.

The current UI suite uses UUID-based names for some created courses and activities, but some tests still select the first course or most recent matching assignment. One worker per shard limits concurrency within a job; it does not prevent the three parallel jobs from touching the same Moodle records. Full cross-shard data isolation is therefore a remaining test-suite limitation, not something provided by Playwright sharding.

Playwright retains traces, failure screenshots, and videos for failed tests. Shard blob reports, Allure results, and test-result files are uploaded even when a test job fails. The merge job publishes the consolidated HTML report.

### AI execution

The workflow assigns mock mode to pull requests and normal pushes, and live mode only to scheduled runs. The repository currently has no AI test suite or AI configuration to execute; the workflow detects this and reports that the suite was skipped rather than introducing a new AI framework. A nightly run checks that `OPENAI_API_KEY` is configured before attempting live-mode execution. The key is passed through the environment and is never printed.

### Moodle environment and local service

CI uses the existing configured Moodle sandbox URL and account settings. A local Moodle service container is not configured: no Docker runtime or verified Moodle/database service definition is available in this workspace, and adding an unverified stack would make CI unreliable. Configure the sandbox values below as GitHub repository secrets; the same environment can be used as a fallback if a local Moodle deployment is added later.

### Required GitHub repository secrets

Configure these secrets for the Moodle sandbox:

- `MOODLE_BASE_URL`
- `MOODLE_API_URL`
- `MOODLE_TOKEN_URL`
- `MOODLE_ADMIN_TOKEN`
- `MOODLE_ADMIN_USERNAME`
- `MOODLE_MANAGER_USERNAME`
- `MOODLE_TEACHER_USERNAME`
- `MOODLE_STUDENT_USERNAME`
- `MOODLE_PASSWORD`

Also configure `OPENAI_API_KEY` for scheduled live-mode runs. It is not required for pull requests, pushes, or manual runs.

### Local validation

Run the same validation commands from the repository root:

```sh
npm ci
npm run lint
npm run type-check
npx newman run tests/newman/moodle-api.collection.json --environment path/to/local-environment.json
npx playwright test tests/ui --project=chromium --workers=1
```

The Newman environment file must define the collection's `API_URL`, `TOKEN_URL`, `ADMIN_TOKEN`, `STUDENT_USERNAME`, and `MOODLE_PASSWORD` variables. Keep that file untracked; CI builds a temporary environment file from repository secrets and removes it after the run. Playwright reads the existing `config/.env.qa` values or the equivalent process environment. Do not print credentials or tokens.
