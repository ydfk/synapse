# Go Fiber Starter

[![Go](https://img.shields.io/badge/Go-1.26-00ADD8?logo=go&logoColor=white)](https://go.dev/)
[![Fiber](https://img.shields.io/badge/Fiber-v3-00ACD7)](https://docs.gofiber.io/)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-3.1-6BA539?logo=openapiinitiative&logoColor=white)](https://spec.openapis.org/oas/v3.1.0)
[![GORM](https://img.shields.io/badge/GORM-1.31-1B9AAA)](https://gorm.io/)

<!-- README-I18N:START -->

**English** | [汉语](./README_zh.md)

<!-- README-I18N:END -->

A code-first Go web API starter built with Fiber, Huma, GORM, JWT authentication, and layered YAML configuration.

> [!NOTE]
> This repository is one of four interoperable starters. Pair it with [React Starter](https://github.com/ydfk/react-starter) or [Vue Starter](https://github.com/ydfk/vue-starter) through the shared [`CONTRACT.md`](./CONTRACT.md).

## Overview

Go Fiber Starter provides a compact backend foundation for web applications. Typed Huma operations generate OpenAPI 3.1 at runtime, while both frontends depend only on the shared HTTP contract rather than Go-specific implementation details.

## Highlights

- Fiber v3 HTTP server with Huma v2 code-first operations.
- Runtime Swagger-style documentation and OpenAPI JSON/YAML output.
- User registration, login, Bearer JWT authentication, and profile lookup.
- GORM support for SQLite, PostgreSQL, and MySQL.
- Layered YAML configuration with ignored local overrides.
- Zap logging, database migrations, and structured Problem responses.
- macOS/Linux shell scripts and Windows batch scripts.
- Development and production Docker definitions.

## Tech stack

| Area | Technology |
| --- | --- |
| HTTP | Go 1.26, Fiber v3 |
| API schema | Huma v2, OpenAPI 3.1 |
| Persistence | GORM, SQLite, PostgreSQL, MySQL |
| Authentication | JWT HS256, bcrypt |
| Configuration | Viper, YAML |
| Observability | Zap, Fiber request logging |

## Quick start

### Prerequisites

- [mise](https://mise.jdx.dev/) for the pinned Go toolchain.
- A C compiler because the official GORM SQLite driver uses CGO.
- Xcode Command Line Tools on macOS or MinGW-w64 on Windows.

Install the toolchain:

```bash
mise install
```

Run on macOS or Linux:

```bash
./scripts/run.sh
```

Run on Windows:

```bat
scripts\run.bat
```

The default server address is `http://127.0.0.1:21000`.

| Resource | URL |
| --- | --- |
| Health | `http://127.0.0.1:21000/api/health` |
| API documentation | `http://127.0.0.1:21000/docs` |
| OpenAPI 3.1 JSON | `http://127.0.0.1:21000/openapi.json` |
| OpenAPI 3.1 YAML | `http://127.0.0.1:21000/openapi.yaml` |

OpenAPI 3.0 compatibility documents are also available at `/openapi-3.0.json` and `/openapi-3.0.yaml`.

## API contract

| Method | Path | Authentication | Success |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Service health and identity |
| `POST` | `/api/auth/register` | No | Created user |
| `POST` | `/api/auth/login` | No | JWT access token |
| `GET` | `/api/auth/profile` | Bearer JWT | Current user |

The exact payloads, status codes, date formats, and error shape are defined in [`CONTRACT.md`](./CONTRACT.md) and implemented by both Go and [Rust Axum Starter](https://github.com/ydfk/rust-axum-starter).

## Configuration

Configuration is loaded from increasingly specific YAML files:

1. `config/config.yaml`
2. `config/config.<env>.yaml`
3. `config/config.local.yaml`
4. `config/config.<env>.local.yaml`

Create a private local override from the committed example:

```bash
cp config/config.local.yaml.example config/config.local.yaml
```

```yaml
app:
  port: "21000"
jwt:
  secret: "replace-with-a-long-random-secret"
database:
  driver: "sqlite"
  path: "data/db.local.sqlite"
  dsn: ""
```

> [!WARNING]
> The committed JWT value is for local development only. Always replace it through an ignored local configuration file before deploying the service.

Supported database driver names are `sqlite`, `postgres`, `postgresql`, and `mysql`.

## Frontend pairing

Both frontends use Alova and can target this backend without application code changes. In the selected frontend, create an ignored `.env.development.local` file:

```dotenv
VITE_USE_MOCK=false
VITE_PROXY_HOST=http://127.0.0.1:21000
```

The default local pair is React on `http://127.0.0.1:20000` and Go on `http://127.0.0.1:21000`. Vue can use the same backend by changing only `VITE_PROXY_HOST`.

## Cross-platform scripts

| Task | macOS/Linux | Windows |
| --- | --- | --- |
| Run | `./scripts/run.sh` | `scripts\run.bat` |
| Test and vet | `./scripts/test.sh` | `scripts\test.bat` |
| Build | `./scripts/build.sh` | `scripts\build.bat` |
| Build Docker image | `./scripts/docker-build.sh` | `scripts\docker-build.bat` |

Build outputs are written to `bin/go-fiber-starter` on macOS/Linux and `bin\go-fiber-starter.exe` on Windows.

Windows also includes `scripts\dev.bat` for Air hot reload and `scripts\dev-docker.bat` for Docker-based development.

## Docker

Build with the guarded helper:

```bash
./scripts/docker-build.sh go-fiber-starter:local
```

Run the image with the port used by the committed application configuration:

```bash
docker run --rm -p 21000:21000 go-fiber-starter:local
```

> [!IMPORTANT]
> The current Dockerfile and Compose metadata expose port `25610`, while `config/config.yaml` listens on `21000`. Port publishing does not depend on `EXPOSE`, so the direct command above works. If you use either Compose file, align its port mapping or provide a local configuration that listens on `25610`.

Docker build arguments `GOPROXY` and `APK_MIRROR` can be overridden when a different mirror is required.

## Project structure

```text
go-fiber-starter/
├── cmd/                    # Process startup and API wiring
├── config/                 # Defaults and local YAML examples
├── internal/api/           # Health and authentication operations
├── internal/model/         # GORM models
├── internal/service/       # Business services
├── pkg/                    # Config, database, logging, utilities
├── scripts/                # macOS/Linux and Windows entrypoints
├── Dockerfile              # Production image
├── Dockerfile.dev          # Air development image
└── docker-compose*.yml     # Development and production Compose files
```

## Development checks

```bash
./scripts/test.sh
./scripts/build.sh
```

The test suite covers configuration loading, database setup, authentication, health, HTTP status behavior, and generated OpenAPI 3.1 routes.

## Troubleshooting

### CGO or compiler errors

Run `./scripts/check-cgo.sh` on macOS/Linux or `scripts\check-cgo.bat` on Windows. Install a supported C compiler before running native SQLite builds.

### Port already in use

Check the current listener before starting another backend:

```bash
lsof -nP -iTCP:21000 -sTCP:LISTEN
```

Change `app.port` in `config/config.local.yaml` when another process already owns the port.
