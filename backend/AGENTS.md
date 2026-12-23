# Agent Guide

## Repository summary

- Go 1.26 API starter using Fiber v3, Huma code-first OpenAPI 3.1, GORM, and JWT.
- The public compatibility contract is documented in `CONTRACT.md`.
- Configuration is YAML-first and loaded from `config/config.yaml` plus optional local overrides.

## Required workflow

- Run `git pull --ff-only` before modifying this repository.
- Preserve the paths, payloads, status codes, and error semantics in `CONTRACT.md`.
- Use Simplified Chinese comments only for non-obvious project-owned logic.
- Do not commit `config/config.local.yaml`, databases, logs, or secrets.

## Commands

- Install toolchain: `mise install`
- Format: `gofmt -w <changed-files>`
- Test: `go test ./...`
- Vet: `go vet ./...`
- Build: `go build ./cmd`
- Run: `go run ./cmd`

CGO and a C compiler are required by the official GORM SQLite driver. Docker development is available through `docker-compose.dev.yml` when native CGO is unavailable.

## Code structure

- `cmd/`: process startup and Huma/Fiber wiring.
- `internal/api/`: typed API operations and middleware.
- `internal/service/`: reusable business logic.
- `internal/model/`: database models.
- `pkg/`: configuration, database, logging, and utilities.

Keep handlers typed and small. Add or update HTTP and OpenAPI tests whenever a contract operation changes.

