# Security

## Reporting a problem

Please report security problems privately, not in a public issue: open the repository's **Security** tab and
choose **Report a vulnerability** (GitHub's private vulnerability reporting). Include what you found, how to
reproduce it, and which version and operating system you used.

You can expect a first answer within a week. Fixes go into the next release, and the advisory is published once a
fixed version is out. Only the latest release gets security fixes.

## What WorkLogger protects

WorkLogger holds API tokens for Jira, Tempo and Google, and reads your git history, calendars, chats and HR
records. Everything stays on your machine; tokens are kept in the OS keyring, never in the database. The app's
trust boundaries, including why pages shown in its Google and HRmaster windows can't reach the app, are described
in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#trust-boundaries).

Things that are in scope: anything that lets a web page, another program, or a crafted file (calendar feed, chat
export, git repository) read your data or tokens, or act through the app (send worklogs, change settings).

## Dependency audits

The CI runs `govulncheck` on every push. Release builds use the Go toolchain pinned in `go.mod` (`toolchain`),
which carries the standard library's security fixes.

Audit of 2026-12-12:

- **Go (`govulncheck`):** no vulnerabilities with Go 1.27.5, which `go.mod` requires.
- **npm, what ships in the app (`npm audit --omit=dev`):** 0 vulnerabilities.
- **npm, development tools only (`npm audit`):** 17 entries (6 low, 7 moderate, 4 high), none in the app bundle. They
  come from five packages:
  - `minimatch` (moderate, denial of service by crafted glob patterns), through Nx and ts-morph. These tools only match
    globs from this repository's own configuration.
  - `zod` (high, memory exhaustion validating oversized input) and `css-what` (moderate), through `@spartan-ng/cli`, the
    component generator. No fixed version is available for its dependency range. It only reads its own options and this
    repository's templates.
  - `http-proxy-middleware` (high, a remote crash of a proxying dev server) and `terser` (moderate, source maps), through
    `@angular-devkit/build-angular`. The project builds and serves with `@angular/build`, so neither runs.

  Recorded rather than forced: overriding them would put the tools on major versions they don't support. To be
  revisited when Nx and `@spartan-ng/cli` move to fixed versions.
