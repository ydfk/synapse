# Go Fiber Starter

[![Go](https://img.shields.io/badge/Go-1.26-00ADD8?logo=go&logoColor=white)](https://go.dev/)
[![Fiber](https://img.shields.io/badge/Fiber-v3-00ACD7)](https://docs.gofiber.io/)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-3.1-6BA539?logo=openapiinitiative&logoColor=white)](https://spec.openapis.org/oas/v3.1.0)
[![GORM](https://img.shields.io/badge/GORM-1.31-1B9AAA)](https://gorm.io/)

<!-- README-I18N:START -->

[English](./README.md) | **汉语**

<!-- README-I18N:END -->

一个基于 Fiber、Huma、GORM、JWT 认证和分层 YAML 配置的 code-first Go Web API 脚手架。

> [!NOTE]
> 本仓库是四个可互操作脚手架之一。它可以通过共同的 [`CONTRACT.md`](./CONTRACT.md) 搭配 [React Starter](https://github.com/ydfk/react-starter) 或 [Vue Starter](https://github.com/ydfk/vue-starter)。

## 项目简介

Go Fiber Starter 为 Web 应用提供紧凑的后端基础。强类型 Huma Operation 会在运行时生成 OpenAPI 3.1；两个前端只依赖共同 HTTP 契约，不依赖 Go 专用实现。

## 功能特性

- Fiber v3 HTTP 服务与 Huma v2 code-first Operation。
- 运行时 API 文档和 OpenAPI JSON/YAML 输出。
- 用户注册、登录、Bearer JWT 认证和用户资料查询。
- GORM SQLite、PostgreSQL 和 MySQL 支持。
- 分层 YAML 配置和已忽略的本机覆盖文件。
- Zap 日志、数据库迁移和结构化 Problem 错误。
- macOS/Linux Shell 脚本和 Windows Batch 脚本。
- 开发与生产 Docker 定义。

## 技术栈

| 领域 | 技术 |
| --- | --- |
| HTTP | Go 1.26、Fiber v3 |
| API 规范 | Huma v2、OpenAPI 3.1 |
| 持久化 | GORM、SQLite、PostgreSQL、MySQL |
| 认证 | JWT HS256、bcrypt |
| 配置 | Viper、YAML |
| 可观测性 | Zap、Fiber 请求日志 |

## 快速开始

### 前置条件

- 使用 [mise](https://mise.jdx.dev/) 安装锁定的 Go 工具链。
- GORM 官方 SQLite 驱动使用 CGO，因此需要 C 编译器。
- macOS 安装 Xcode Command Line Tools；Windows 安装 MinGW-w64。

安装工具链：

```bash
mise install
```

在 macOS 或 Linux 运行：

```bash
./scripts/run.sh
```

在 Windows 运行：

```bat
scripts\run.bat
```

默认服务地址为 `http://127.0.0.1:21000`。

| 资源 | 地址 |
| --- | --- |
| 健康检查 | `http://127.0.0.1:21000/api/health` |
| API 文档 | `http://127.0.0.1:21000/docs` |
| OpenAPI 3.1 JSON | `http://127.0.0.1:21000/openapi.json` |
| OpenAPI 3.1 YAML | `http://127.0.0.1:21000/openapi.yaml` |

OpenAPI 3.0 兼容文档还可通过 `/openapi-3.0.json` 和 `/openapi-3.0.yaml` 获取。

## API 契约

| 方法 | 路径 | 认证 | 成功结果 |
| --- | --- | --- | --- |
| `GET` | `/api/health` | 否 | 服务健康状态和标识 |
| `POST` | `/api/auth/register` | 否 | 已创建用户 |
| `POST` | `/api/auth/login` | 否 | JWT 访问令牌 |
| `GET` | `/api/auth/profile` | Bearer JWT | 当前用户 |

精确载荷、状态码、时间格式和错误结构定义在 [`CONTRACT.md`](./CONTRACT.md) 中，并由 Go 和 [Rust Axum Starter](https://github.com/ydfk/rust-axum-starter) 共同实现。

## 配置说明

配置按具体程度从低到高依次加载：

1. `config/config.yaml`
2. `config/config.<env>.yaml`
3. `config/config.local.yaml`
4. `config/config.<env>.local.yaml`

根据仓库示例创建本机私有覆盖：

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
> 仓库中的 JWT 值只用于本地开发。部署服务前，必须通过已忽略的本机配置文件替换它。

数据库驱动名支持 `sqlite`、`postgres`、`postgresql` 和 `mysql`。

## 前端组合

两个前端都使用 Alova，无需修改应用代码即可连接此后端。在选定前端中创建已忽略的 `.env.development.local`：

```dotenv
VITE_USE_MOCK=false
VITE_PROXY_HOST=http://127.0.0.1:21000
```

默认本机组合是运行在 `http://127.0.0.1:20000` 的 React 和运行在 `http://127.0.0.1:21000` 的 Go。Vue 只需修改 `VITE_PROXY_HOST` 也可使用同一后端。

## 跨平台脚本

| 任务 | macOS/Linux | Windows |
| --- | --- | --- |
| 运行 | `./scripts/run.sh` | `scripts\run.bat` |
| 测试与 vet | `./scripts/test.sh` | `scripts\test.bat` |
| 编译 | `./scripts/build.sh` | `scripts\build.bat` |
| 构建 Docker 镜像 | `./scripts/docker-build.sh` | `scripts\docker-build.bat` |

编译产物在 macOS/Linux 为 `bin/go-fiber-starter`，在 Windows 为 `bin\go-fiber-starter.exe`。

Windows 还提供用于 Air 热更新的 `scripts\dev.bat`，以及用于 Docker 开发的 `scripts\dev-docker.bat`。

## Docker

使用带环境检查的辅助脚本构建：

```bash
./scripts/docker-build.sh go-fiber-starter:local
```

按照当前提交配置所使用的端口运行镜像：

```bash
docker run --rm -p 21000:21000 go-fiber-starter:local
```

> [!IMPORTANT]
> 当前 Dockerfile 和 Compose 元数据暴露 `25610`，而 `config/config.yaml` 监听 `21000`。端口发布不依赖 `EXPOSE`，所以上面的直接命令可以工作。使用任一 Compose 文件时，请统一端口映射，或提供监听 `25610` 的本机配置。

需要不同镜像源时，可以覆盖 Docker 构建参数 `GOPROXY` 和 `APK_MIRROR`。

## 项目结构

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

## 开发检查

```bash
./scripts/test.sh
./scripts/build.sh
```

测试覆盖配置加载、数据库初始化、认证、健康检查、HTTP 状态行为和生成的 OpenAPI 3.1 路由。

## 常见问题

### CGO 或编译器错误

在 macOS/Linux 运行 `./scripts/check-cgo.sh`，在 Windows 运行 `scripts\check-cgo.bat`。执行原生 SQLite 编译前需要安装受支持的 C 编译器。

### 端口已被占用

启动另一个后端前检查当前监听进程：

```bash
lsof -nP -iTCP:21000 -sTCP:LISTEN
```

如果其他进程已占用端口，请在 `config/config.local.yaml` 中修改 `app.port`。
