# Synapse 技术方案与分步开发计划

> 2026-12-17 · Phase 1–5 已在本地实现。第 1 节保留模板基线，第 5 节记录逐项进度，[最终验收记录](#verified)列出实测结果和环境限制。

个人学习的主路径是「按领域建目录 → 记录 Markdown → 默认阅读 → 标记与提问 → 确认后沉淀 → 按期复习 → 建立关联」。用“前端 / Vue / 响应式原理”贯穿各阶段，同时用 Java、C# 和非编程笔记检查通用性。

| 按需读取 | 需要解决的问题 |
| --- | --- |
| [1 仓库与依赖](#repo) | 从哪开始、装什么、怎么连通 |
| [2 数据设计](#schema) | 模型、表、索引、事务和时间语义 |
| [3 接口契约](#api) | 对照操作编号查输入、响应、错误和流协议 |
| [4 前端实现约定](#ui) | 路由、组件、数据归属、状态转换和视觉边界 |
| [5 执行清单](#phases) | [P1 工程](#p1) · [P2 阅读](#p2) · [P3 编辑](#p3) · [P4 伴学](#p4) · [P5 复习与关联](#p5) |

**给执行模型**　先读 §1.1、§3.1、§5.0，再只取本任务引用的小节及上一任务产物。按编号顺序一次做一项，先检查标为“新增”的文件是否已存在。已存在就增量修改，禁止整目录重写。完成时报告任务号、实际文件、测试命令和结果、剩余风险。未通过不得勾选。阶段门通过后才能开始下一阶段。遇到与本基线不符的源代码先报告具体差异，保持原契约，不能自行换库、换路径或跳过测试。

<a id="repo"></a>

## 1. 仓库结构与依赖清单

### 1.1 已有模板与扩展边界

根目录 `synapse/` 已初始化为单一 Git 仓库，主分支 `main`，前后端均无嵌套 `.git`。下表的已有证据描述扩展前的 Starter。`B/` 精确展开为 `backend/`，`F/` 为 `frontend/`，`S/` 为 `frontend/src/`。后文所有文件路径都相对工作区根目录。每次修改对应仓库先检查 `git status --short --branch`，工作区干净且有上游时执行 `git pull --ff-only`。有未提交改动或离线先说明，不覆盖、不重置。分别遵守 [后端规则](../backend/AGENTS.md) 和 [前端规则](../frontend/AGENTS.md)。

| 已有证据 | 实际情况 | 扩展决定 |
| --- | --- | --- |
| [Go Starter](https://github.com/ydfk/go-fiber-starter) `main@4a18b0c`，`B/go.mod`、`B/mise.toml` | module `go-fiber-starter`，Go 1.26.5，Fiber v3.4.0，Huma v2.39.0，GORM v1.31.2，SQLite 驱动 v1.6.0，UUID、JWT、Zap、Viper 已有 | 保留 module、CGO、C 编译器和原驱动。默认本地 SQLite，无需额外数据库服务 |
| `B/cmd/main.go`、`B/cmd/api.go`、`B/internal/api/auth/{router,handler,middleware,types}.go` | logger → config → db → api，Fiber 中间件 → humafiber → Huma 认证 → health/auth。只有声明 `bearerAuth` 的操作触发鉴权 | 使用 `huma.Register`、typed Input/Output、`RegisterRoutes`。不另起 HTTP 服务或第二套鉴权 |
| `B/pkg/config/config.go`、`B/config/config.yaml`、`B/pkg/db/{db,migrate}.go` | YAML 按基础、环境、local、环境 local 合并。默认 `21000`、`data/db.sqlite`。当前仅迁移 User | 相对路径以 `backend/` 为工作目录。保留配置名、SQLite/Postgres/MySQL 入口，新增业务以 SQLite 为验收目标 |
| [React Starter](https://github.com/ydfk/react-starter) `main@0f8a4c5`，`F/package.json`、`F/pnpm-lock.yaml`、`F/mise.toml` | Node 26.5.0、pnpm 11.17.0，React 19.2、Vite 8.1、TS 7 strict、Tailwind 4、React Router、shadcn/Radix、Zustand、Alova、RHF、Zod、Sonner、Vitest | 沿用 pnpm 和 `@/`。不换成 Next、Axios、Redux 或另一个 UI 框架，不升级 Recharts 兼容锁定版本 |
| `S/main.tsx`、`S/App.tsx`、`S/components/layout/` | `createBrowserRouter`、懒加载、ThemeProvider、Toaster、Layout/Outlet。`/` 当前是 DashboardDemo，`/auth/login` 是演示页 | 业务复用布局和 Provider。保留示例路由，原首页移到 `/examples/dashboard`，演示登录不用于真实鉴权 |
| `S/lib/api/{index,types,methods/user,mock/index,mock/user,contract.test}.ts` | `apiBaseURL()` 自动加 `/api`，`getAccessToken()`、`clearAccessToken()`、`ApiError` 已有。成功路径除 204 外统一读 JSON。Mock 可回退真实网络且开启请求日志 | 普通 JSON 用 Alova。SSE 和二进制用共享基址、令牌、错误处理的专用传输层。敏感 Mock 禁日志和真实兜底 |
| [后端契约](../backend/CONTRACT.md)、[前端契约](../frontend/CONTRACT.md) | 两份 v1.0.0 内容相同，HTTP 测试在 `B/internal/api/auth/handler_http_test.go` | 保留四条路由、状态码、响应及发现地址。新增业务按第 3 节单独扩展，不给旧响应套壳 |

**产品取舍**　单人使用，仍按登录账户隔离，首次通过原注册接口建号。无匿名知识库、多人实时协同、后台主动推送、向量服务、文件系统双向同步或整库导入。数据库中的 Markdown 是正本。每篇可下载原文 `.md`，另提供含本地图片的离线包。一个文档属于一个目录，可另有一个来源父文档和任意双链。AI 只在用户主动操作时发请求。默认按上海自然日复习，可由部署配置改变时区。

### 1.2 目标目录

以下树只列相关位置。保留未列出的原文件。`{a,b}` 表示同一目录下两个确定文件，禁止按花括号字面创建。业务 handler 只做输入、身份、调用、输出与错误转换，事务和查询放 service，模型不依赖 service。

```text
backend/
  cmd/                   main.go、api.go、api_test.go
  config/                config.yaml、config.local.yaml.example
  pkg/config/            config.go、config_test.go
  pkg/db/                db.go、migrate.go、synapse_migrate_test.go
  internal/model/
    base/  user/         原 BaseModel、User
    knowledge/           folder.go、document.go、tag.go、asset.go、link.go
    study/               review.go
    assistant/           setting.go、message.go
  internal/api/
    auth/  health/       原操作，auth 增加导出的身份读取函数
    common/              identity.go、problem.go
    library/  media/  assistant/  study/
                         各含 router.go、types.go、handler.go、handler_http_test.go
  internal/service/      保留 user.go，按领域新增同包小文件，见 §5
  data/                  db.sqlite、uploads/<ownerId>/<storageKey>，仅运行时
frontend/
  vite.config.ts         本地代理
  nginx/default.conf.template
  src/
    main.tsx             路由、懒加载、Provider
    pages/               login.tsx、home.tsx、document.tsx、search.tsx
    components/          layout/、library/、markdown/、assistant/、review/、ui/
    hooks/               编辑、滚动、快捷键、流生命周期
    store/               会话、目录、工作区、助手、复习
    lib/api/             methods/、mock/、类型与特殊响应传输
    lib/markdown/        纯解析、重点、双链、插入算法
    test/                沿用 setup.ts，新增测试与源码同目录
```

### 1.3 依赖与安装顺序

仅在对应阶段实施时安装。基线工具按各自目录的 `mise.toml` 准备，在对应目录分别核对 `go version`、`node -v`、`pnpm -v`，若当前 shell 未加载 mise 则先选择 §1.1 的版本，后端需可用 CGO/C 工具链。初始在 `frontend/` 执行 `pnpm install --frozen-lockfile`。下列版本用于分阶段引入依赖，实际解析结果以 go.mod、package.json 和锁文件为准。依赖变更仅让包管理器生成必要的锁文件差异。遇到 pnpm 发布冷却期、peer 冲突或安全通告先核实并记录，保留现有安全设置。

| 阶段 | 包与用途 | 已有能力复用 |
| --- | --- | --- |
| P1 | 无新增第三方 Go 包 | GORM、`github.com/google/uuid`、`time/tzdata` 与标准库 |
| P2 | [react-markdown](https://github.com/remarkjs/react-markdown) 与 remark-gfm，统一阅读、编辑、整理预览的 GFM 语法 | 表单、交互、路由走原模板。原文导出使用标准库 |
| P3 | unified、remark-parse、unist-util-visit、mdast-util-to-string、@types/mdast 用于 AST 和速览。[Shiki](https://shiki.style/guide/install) 负责含 Vue 的高亮，[Mermaid](https://mermaid.js.org/config/usage.html) 负责图表 | 使用原 Textarea 和浏览器剪贴板。图片验证用 Go `image`、`image/png`、`image/jpeg` |
| P4 | [eventsource-parser](https://github.com/rexxars/eventsource-parser) 解析分块 SSE | Go `net/http`、`bufio`、`encoding/json`、`crypto/aes`、`crypto/cipher`，无厂商 SDK |
| P3 / P5 | [goldmark](https://github.com/yuin/goldmark) 在 P3 定位导出图片，P5 从 Markdown AST 建双链索引，避免正则误扫代码。P5 的 Liquid Glass 只装一份 | P3 离线包使用 Go `archive/zip`，P5 复习使用 Go `time` 和现有日期工具 |

在 `frontend/` 分阶段执行以下命令。每组仅执行一次，下一阶段继承此前已安装依赖。

```bash
# P2
pnpm add -E react-markdown@10.1.0 remark-gfm@4.0.1
# P3
pnpm add -E unified@11.0.5 remark-parse@11.0.0 unist-util-visit@5.2.0 mdast-util-to-string@4.0.0 shiki@4.6.1 mermaid@11.17.2
pnpm add -D -E @types/mdast@4.0.4 fflate@0.8.2
# P4
pnpm add -E eventsource-parser@4.1.3
# P5
pnpm add -E liquid-glass-react@1.1.1
```

在 `backend/` 的 P3 引入解析器，写完引用后再整理。

```bash
go get github.com/yuin/goldmark@v1.8.8
go mod tidy
```

**Liquid Glass 最小用法**　已核对 [上游用法](https://github.com/rdev/liquid-glass-react)、[实现](https://github.com/rdev/liquid-glass-react/blob/master/src/index.tsx) 和发布包 `1.1.1` 的 `dist/index.d.ts`。使用默认导入、React 子元素、字符串 padding 和数值 cornerRadius。npm 包 peer 为 React 与 ReactDOM ≥19。下例仅示意 P5 容器 API，`style` 使自带居中变换落在父框中心。

```tsx
import LiquidGlass from "liquid-glass-react";

export function ReviewGlassExample() {
  return (
    <div className="relative h-14 w-56">
      <LiquidGlass
        mode="standard"
        displacementScale={24}
        blurAmount={0.08}
        saturation={112}
        aberrationIntensity={0.5}
        elasticity={0}
        cornerRadius={18}
        padding="10px 16px"
        style={{ position: "absolute", top: "50%", left: "50%" }}
      >
        <span>今日待复习</span>
      </LiquidGlass>
    </div>
  );
}
```

实际在 `S/components/layout/glass-surface.tsx` 单点封装。可用 mode 仅 `standard`、`polar`、`prominent`、`shader`。不要假设有 `intensity`、`radius`、`blur`、命名导出或必须导入的 CSS 文件。Safari 与 Firefox 上游注明位移可能不可见，验收看可读性与功能。具体层级见 §4.5。

### 1.4 本地联调、CORS 和代理

1. 在 `backend/` 用已忽略的 `config/config.local.yaml` 单独设置随机 `jwt.secret`，不得复用模板示例。保持 `database.driver: sqlite`、`database.path: data/db.sqlite` 和 `app.port: "21000"`。启动 `go run ./cmd`。本地仅在受信开发环境使用，现有 Listen 监听所有接口，勿直接对公网开放。
2. 在 `frontend/.env.development.local` 使用下列覆盖。`.env.development` 当前 Mock 开启，`.env.test` 保持开启。`.env` 提供端口 20000，`vite.config.ts` 无环境时回退 5173 和后端 25610，不能根据回退值猜实际端口。修改后重启 `pnpm dev`。

```dotenv
VITE_PORT=20000
VITE_USE_MOCK=false
VITE_PROXY_HOST=http://127.0.0.1:21000
VITE_API_BASE_URL=
```

3. 浏览器访问 `http://127.0.0.1:20000`。保留 [Vite server.proxy](https://vite.dev/config/server-options#server-proxy) 的 `/api` 和 `changeOrigin: true`，不 rewrite、不自读响应体、不装缓冲插件。SSE、图片和下载也走它。绝对直连仅填 `VITE_API_BASE_URL=http://127.0.0.1:21000`，禁止再拼一层 `/api`。两个地址的 `GET /api/health` 都要返回同一个真实服务标识。
4. 在 `B/cmd/api.go` 用 Fiber v3 `cors.Config` 显式配置 `AllowOrigins` 为配置数组，开发仅放行 `http://127.0.0.1:20000` 和 `http://localhost:20000`，生产为实际前端源，空数组时不挂 CORS 中间件。`AllowMethods` 为 GET、POST、PUT、DELETE、OPTIONS，`AllowHeaders` 为 Authorization、Content-Type、Accept，`ExposeHeaders` 为 Content-Disposition。禁用凭据 Cookie。预检先于 Bearer 中间件。直连模式验证允许源、未授权源和带 Authorization 的 POST。
5. 可选容器联调注意 `B/Dockerfile`、`B/docker-compose.yml`、`B/docker-compose.dev.yml` 和 `F/Dockerfile` 使用 25610。沿用映射时通过挂载的后端本地配置将服务端口设为 25610，`BACKEND_URL` 指向该服务在容器网络的实际源，无结尾斜线。新图片和 SQLite 共用 `/app/data` 持久卷。不要只改 EXPOSE。
6. `F/nginx/default.conf.template` 中在现有 `location /api/` 保留 `proxy_pass ${BACKEND_URL}`、转发头和 HTTP/1.1，在同一块加下列指令。小型个人应用统一对 API 关闭响应缓冲。保留原 SPA 回退。参见 [Nginx 代理模块](https://nginx.org/en/docs/http/ngx_http_proxy_module.html)。

```nginx
client_max_body_size 8m;
proxy_set_header Connection "";
proxy_set_header Accept-Encoding "";
proxy_buffering off;
proxy_cache off;
gzip off;
proxy_read_timeout 180s;
```

7. SSE 响应头和心跳按 §3.5。用同一慢速测试上游分别经过 Fiber 直连、Vite 和已启动的 Nginx 记录首帧、次帧、终帧时间。上游在第一段后等 1 秒再发第二段，第一段必须在第二段产生前到达。收到整包才显示判失败。没有容器环境应单列“未验证 Nginx”，不能用 jsdom 结果代替。

<a id="schema"></a>

## 2. 数据库 Schema 与 Go Model

### 2.1 映射规则和迁移顺序

- 采用 GORM 默认复数蛇形表名。以下声明是字段规格，按注释中的路径拆分，分别使用目录同名 package。导入 `time`、`github.com/google/uuid`、`go-fiber-starter/internal/model/base` 和 §2.3 所列关联包。沿用现有 `base.BaseModel` 的 `Id` 拼写及 `BeforeCreate` 生成 UUID 的行为，不能先给 Id 赋值并假定会保留。插入父行后再读 Id 建子行。API 层统一映射到 `ID` / `id`。同一文件中不要再嵌入 `gorm.Model`。
- 除 `document_tags` 外，每个下述表均包含 `id CHAR(36) PRIMARY KEY`、`created_at DATETIME`、`updated_at DATETIME`，后两列由原钩子自动写，应用不允许空时间。不增加软删除字段。已有 `users` 另含 `username VARCHAR(64) UNIQUE`、`password TEXT`（密码哈希），原模型不改。SQLite 中以实际列亲和性和服务端验证为准。
- `uuid.UUID` → CHAR(36)，`time.Time` → DATETIME，`int/int64` → INTEGER，`string` → TEXT 或标注长度的字符串。指针列允许 NULL，其余新业务列全部 NOT NULL。字符串长度按 Unicode 码点，正文、文件与流限额按字节。统一 UTC 写入、读出并序列化 RFC 3339。无时间时用 null。不得把 GORM 对象直接序列化为响应。
- 扩展 `B/pkg/db/migrate.go` 中现有 `DB.AutoMigrate`，从 P1 一次性按 User → Folder → Tag → Document → DocumentTag → Asset → DocumentLink → ReviewLog → AppSetting → ChatMessage 注册。P5 仅回填链接数据。下列结构体已包含 §2.3 的外键关联字段。先在空库和仅含原 users 的副本各迁移两遍。升级前停写并备份库和上传目录，失败停止启动。回退恢复备份，不在原库 Drop。
- 在 `B/pkg/db/db.go` 只给 SQLite 的连接 DSN 追加 `_foreign_keys=on&_busy_timeout=5000`，已有查询串时正确合并，在原文件路径上先调用 EnsureDir。首版单进程 SQLite 设置最大打开和空闲连接各 1。事务内部只用 tx，禁止事务里再取全局 db.DB、发网络、等 SSE 或执行慢文件操作。其他驱动保留原行为。核验 `PRAGMA foreign_keys` 为 1，`foreign_key_check` 为空。

### 2.2 字段定义

以下 9 个业务模型完整列出持久化字段。`gorm` 复合索引中的字段按声明顺序排列。关联字段只生成约束，不新增列。

```go
// B/internal/model/knowledge/folder.go
type Folder struct {
    base.BaseModel
    OwnerID   uuid.UUID  `gorm:"type:char(36);not null;uniqueIndex:uq_folder_name;index:ix_folder_parent"`
    ParentID  *uuid.UUID `gorm:"type:char(36);index:ix_folder_parent"`
    ParentKey string     `gorm:"size:36;not null;uniqueIndex:uq_folder_name"`
    Name      string     `gorm:"size:80;not null"`
    NameKey   string     `gorm:"size:160;not null;uniqueIndex:uq_folder_name"`
    Position  int        `gorm:"not null;default:0"`
    Version   int64      `gorm:"not null;default:1"`
    Owner     user.User  `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
    Parent    *Folder    `gorm:"foreignKey:ParentID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
}

// B/internal/model/knowledge/document.go
type Document struct {
    base.BaseModel
    OwnerID       uuid.UUID  `gorm:"type:char(36);not null;index:ix_doc_folder;index:ix_doc_parent;index:ix_doc_title;index:ix_doc_due"`
    FolderID      *uuid.UUID `gorm:"type:char(36);index:ix_doc_folder"`
    ParentID      *uuid.UUID `gorm:"type:char(36);index:ix_doc_parent"`
    Title         string     `gorm:"size:160;not null"`
    TitleKey      string     `gorm:"size:320;not null;index:ix_doc_title"`
    Content       string     `gorm:"type:text;not null"`
    Version       int64      `gorm:"not null;default:1"`
    Mastery       string     `gorm:"size:12;not null;default:unlearned"`
    ReviewStep    int        `gorm:"not null;default:0"`
    LastReviewAt  *time.Time
    NextReviewAt  time.Time `gorm:"not null;index:ix_doc_due"`
    ReviewVersion int64     `gorm:"not null;default:1"`
    Owner         user.User `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
    Folder        *Folder   `gorm:"foreignKey:FolderID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
    Parent        *Document `gorm:"foreignKey:ParentID;references:Id;constraint:OnDelete:SET NULL" json:"-"`
}

// B/internal/model/knowledge/tag.go
type Tag struct {
    base.BaseModel
    OwnerID uuid.UUID `gorm:"type:char(36);not null;uniqueIndex:uq_tag"`
    Name    string    `gorm:"size:32;not null"`
    NameKey string    `gorm:"size:64;not null;uniqueIndex:uq_tag"`
    Owner   user.User `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
}

type DocumentTag struct {
    DocumentID uuid.UUID `gorm:"type:char(36);primaryKey"`
    TagID      uuid.UUID `gorm:"type:char(36);primaryKey;index:ix_tag_docs"`
    Document   Document  `gorm:"foreignKey:DocumentID;references:Id;constraint:OnDelete:CASCADE" json:"-"`
    Tag        Tag       `gorm:"foreignKey:TagID;references:Id;constraint:OnDelete:CASCADE" json:"-"`
}

// B/internal/model/knowledge/asset.go
type Asset struct {
    base.BaseModel
    OwnerID    uuid.UUID `gorm:"type:char(36);not null;index:ix_asset_doc"`
    DocumentID uuid.UUID `gorm:"type:char(36);not null;index:ix_asset_doc"`
    StorageKey string    `gorm:"size:48;not null;uniqueIndex"`
    MimeType   string    `gorm:"size:32;not null"`
    SizeBytes  int64     `gorm:"not null"`
    Width      int       `gorm:"not null"`
    Height     int       `gorm:"not null"`
    Owner      user.User `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
    Document   Document  `gorm:"foreignKey:DocumentID;references:Id;constraint:OnDelete:CASCADE" json:"-"`
}

// B/internal/model/knowledge/link.go
type DocumentLink struct {
    base.BaseModel
    OwnerID   uuid.UUID `gorm:"type:char(36);not null;index:ix_link_lookup"`
    SourceID  uuid.UUID `gorm:"type:char(36);not null;uniqueIndex:uq_link"`
    Kind      string    `gorm:"size:8;not null;uniqueIndex:uq_link;index:ix_link_lookup"`
    TargetKey string    `gorm:"size:320;not null;uniqueIndex:uq_link;index:ix_link_lookup"`
    Label     string    `gorm:"size:160;not null"`
    Owner     user.User `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
    Source    Document  `gorm:"foreignKey:SourceID;references:Id;constraint:OnDelete:CASCADE" json:"-"`
}
```

```go
// B/internal/model/study/review.go
type ReviewLog struct {
    base.BaseModel
    OwnerID      uuid.UUID          `gorm:"type:char(36);not null;index:ix_review_history"`
    DocumentID   uuid.UUID          `gorm:"type:char(36);not null;index:ix_review_history;uniqueIndex:uq_review_day"`
    ReviewDay    string             `gorm:"size:10;not null;uniqueIndex:uq_review_day"`
    ReviewedAt   time.Time          `gorm:"not null;index:ix_review_history"`
    Mastery      string             `gorm:"size:12;not null"`
    IntervalDays int                `gorm:"not null"`
    StepAfter    int                `gorm:"not null"`
    NextReviewAt time.Time          `gorm:"not null"`
    Owner        user.User          `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
    Document     knowledge.Document `gorm:"foreignKey:DocumentID;references:Id;constraint:OnDelete:CASCADE" json:"-"`
}

// B/internal/model/assistant/setting.go
type AppSetting struct {
    base.BaseModel
    OwnerID   uuid.UUID `gorm:"type:char(36);not null;uniqueIndex"`
    BaseURL   string    `gorm:"column:base_url;size:512;not null"`
    ModelName string    `gorm:"size:128;not null"`
    KeyCipher string    `gorm:"type:text;not null" json:"-"`
    Version   int64     `gorm:"not null;default:1"`
    Owner     user.User `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
}

// B/internal/model/assistant/message.go
type ChatMessage struct {
    base.BaseModel
    OwnerID         uuid.UUID          `gorm:"type:char(36);not null;index:ix_chat_doc;uniqueIndex:uq_turn_role"`
    DocumentID      uuid.UUID          `gorm:"type:char(36);not null;index:ix_chat_doc"`
    TurnID          uuid.UUID          `gorm:"type:char(36);not null;uniqueIndex:uq_turn_role"`
    Role            string             `gorm:"size:12;not null;uniqueIndex:uq_turn_role"`
    Content         string             `gorm:"type:text;not null"`
    ContextMode     string             `gorm:"size:12;not null"`
    DocumentVersion int64              `gorm:"not null"`
    ModelName       string             `gorm:"size:128;not null"`
    Owner           user.User          `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
    Document        knowledge.Document `gorm:"foreignKey:DocumentID;references:Id;constraint:OnDelete:CASCADE" json:"-"`
}
```

### 2.3 表关系与写入约束

每个含 OwnerID 的结构体均包含 `Owner user.User`，标签 `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`，user 包来自 `go-fiber-starter/internal/model/user`。下表核对其余关联字段的外键与动作，无需重复添加。跨包引用 `go-fiber-starter/internal/model/knowledge`。关联仅供迁移和有意加载，写入只传 ID、不自动保存关联对象。跨账户安全必须在服务端查询校验，单列外键只能保证存在。

| 表 | Go 关联字段 → 外键列 | 删除动作与业务规则 |
| --- | --- | --- |
| folders | `Parent *Folder` → ParentID | RESTRICT，非空目录 409。根 parent_id NULL，parent_key 固定 `root`，其余为父 UUID 字符串，规避 NULL 唯一性问题 |
| documents | `Folder *Folder` → FolderID，`Parent *Document` → ParentID | Folder RESTRICT，Parent SET NULL。父文档与目录独立，删除源文档前先将直接子文档 parent_id 置空并 version+1。移动目录不移动关联子文档 |
| tags | 仅 Owner | 同账户同 name_key 唯一。文档保存时按名字查找或创建，解绑最后一处后在事务内清理空标签 |
| document_tags | `Document Document` → DocumentID，`Tag Tag` → TagID | 均 CASCADE。复合主键防重。两端都必须属于当前账户，查询从已鉴权文档联接 |
| assets | `Document Document` → DocumentID | CASCADE。storage_key 为独立随机 UUID 加 `.png` 或 `.jpg`，原始文件名不落盘。删除流程见 §3.4 |
| document_links | `Source Document` → SourceID | CASCADE。目标是文本或 UUID 线索，允许未解析，无目标外键。唯一键为 source_id、kind、target_key |
| review_logs | `Document knowledge.Document` → DocumentID | CASCADE。每篇每自然日最多一条，记录完成后的快照。只追加，不修改历史 |
| app_settings | 仅 Owner | 每用户 0 或 1 行。首次写入前版本 0，行存在后从 1 递增。无 Key 使用空字符串，无明文列 |
| chat_messages | `Document knowledge.Document` → DocumentID | CASCADE。每轮两行，角色 user、assistant。相同 owner_id、turn_id、role 唯一，只持久化完整成功轮次 |

**不变量与事务顺序**

1. 所有读写从已验证的用户 UUID 开始，按 `owner_id + id` 限定。未知与其他用户资源统一 404。关联查询、搜索计数、媒体、导出、历史、推荐均同样处理。不得信任请求中的 ownerId、磁盘路径、模型端点或任意 SQL 排序。返回数组一律初始化为 `[]`。
2. 名称保存为 TrimSpace 后原文，Key 用 Go `strings.ToLower` 处理去首尾空格的字符串，不折叠内部空白。名称、标签、标题不允许控制符和换行。目录同层大小写不敏感唯一。根层深度 1，最大 32，移动检查祖先集合与整棵子树高度，拒绝自己、后代或超深。按 position、name_key、id 升序。文档允许同名，标题含 `[` 或 `]` 时通过 ID 引用。
3. 文档创建先校验目录、可选来源，写文档 → 读取生成的 Id → 绑定标签 → P5 刷新出链 → 同事务提交。更新用 `WHERE owner_id=? AND id=? AND version=?`，显式更新指定列、updated_at 及 version+1，写入空正文、NULL 目录和空标签集合均有效。未命中再区分 404/409。仅在成功时重建标签、出链。所有失败回滚，禁止用整行 Save 覆盖 review 字段。父文档仅创建时赋值，来源必须已存在，天然无环。
4. 首版全文检索对标题和 Markdown 源文做参数化子串搜索。SQLite 使用 `instr(lower(title),lower(?)) > 0 OR instr(lower(content),lower(?)) > 0` 并整体加括号，再与用户、目录、标签条件 AND。支持中文、C#、单字符、字面 % 和 _，仅保证 ASCII 大小写不敏感。按标题命中优先、updated_at 降序、id 升序。返回匹配处前后各至多 48 码点纯文本，标题独命中取正文前 96 码点。未搜索时不算片段。计数去重。过滤多标签要求全部匹配。首版允许扫描，记录千篇基准，无需 FTS5 编译标记。
5. 双链只索引普通段落、标题中同一文本片段的 `[[名称]]` 和 `[[id:UUID]]`，忽略转义开头、代码、HTML、链接、图片和跨行。以源码范围判断反斜线，奇数个表示转义。去空、去重保留首次 label。kind 为 `title` 或 `id`，target_key 分别为 TitleKey 或规范小写 UUID。保存时仅替换当前来源索引。按当前账户实时解析，0 个 missing、1 个 resolved、多个 ambiguous。只将唯一解析到自己的其他来源计入反链。标题改名后旧文字按现状重新解析，ID 链稳定。删除目标保留其他文档原文，变为 missing。P5 首次上线在开放 HTTP 前按 id 分批回填旧文档，逐篇事务可重跑，启动失败不得留下可访问的半成品。
6. 学习标记是 Markdown 的派生视图，不建额外表。AI 生成物先保存在前端内存，只有用户确认后才使用现有创建或更新事务。无隐藏插入任务。

### 2.4 复习时间与并发

- 新文档含 AI 草稿从 `mastery=unlearned`、`review_step=0`、`last_review_at=NULL`、`next_review_at=创建时间`、`review_version=1` 开始，当日即列入。状态枚举唯一映射为 `unlearned=未学习`、`fuzzy=模糊`、`mastered=已掌握`。单改状态只改 mastery 和 review_version，不推迟日期、不写日志、不改变内容版本。
- `B/pkg/config/config.go` 新增 `study.timezone` 默认 `Asia/Shanghai`，启动 LoadLocation，失败报配置错误。服务端注入时钟。取本地今日零点及其 AddDate(0,0,1) 得明日零点，转 UTC 作查询上界。`next_review_at < 明日零点` 为今日待复习，含逾期。小于今日零点才算逾期。按 next_review_at、id 升序。禁止用浏览器日期或固定 24 小时替代自然日。
- 点击完成时以当前 review_step 下标取 `[1,3,7,15]` 天，按实际完成日零点 AddDate 后转 UTC，step 变 `min(step+1,3)`。之后每 15 天循环，掌握度只作自评，不更改间隔。事务重读文档、校验到期与 reviewVersion、条件更新复习列并递增 review_version、插入 ReviewLog。正文与 updated_at 不变。R02/R03 使用显式列更新并跳过 GORM 自动更新时间，测试对比前后时间戳。唯一键冲突、未到期或旧版本返回 409，事务回滚并刷新。日志 review_day 为当地 `YYYY-MM-DD`。
- 固定验收时钟为上海 2026-12-17 10:00。按期连续完成后，下次当地零点依次为 12-18、12-21、12-28、2027-01-12、01-27。首次 nextReviewAt 的 UTC 值为 `2026-12-17T16:00:00Z`。若第二次延迟到 12-20 完成，则下次为 12-23。

<a id="api"></a>

## 3. 前后端 API 接口契约

### 3.1 通用规则与已有端点

路径使用 Huma/OpenAPI 的 `{id}` 记法，路由表给全路径，Alova 方法传去掉开头 `/api` 的部分。除特别说明外，UTF-8 JSON、camelCase、UTC RFC 3339。没有额外 `data`、`code` 成功包装。所有新增端点均声明 `Security: []map[string][]string{{auth.BearerAuthScheme: {}}}`，使用 `Authorization: Bearer <token>`。Huma OperationID 用表中编号后的小写短横线名。OpenAPI 保留 3.1，标明成功媒体类型、状态、必填、可空、上下限、错误、Bearer。Mock 采用同一份约定。

| 已有 Method 与路径 | 请求 | 成功 | 失败 |
| --- | --- | --- | --- |
| GET /api/health | 无 | 200 `{"status":"ok","service":"go-fiber-starter","version":"1.0.0"}` | 原健康检查 |
| POST /api/auth/register | `{"username":"learner","password":"<用户输入>"}` | 201 User | 409、422、500 |
| POST /api/auth/login | 同注册 | 200 `{"token":"<jwt>"}` | 401、422、500 |
| GET /api/auth/profile | Bearer，无体 | 200 User | 401、404、500 |
| GET /docs | 无 | 200 交互文档 HTML | 依原适配器 |
| GET /openapi.json | 无 | 200 OpenAPI JSON | 依原适配器 |
| GET /openapi.yaml | 无 | 200 OpenAPI YAML（本模板已有 YAML 测试） | 依原适配器 |

User 仅含 `id,username,createdAt,updatedAt`。原 username 1–64 字符、password 6–72 字符。沿用 token 键和原注册登录语义，不新增 refresh API。新操作身份从现有中间件上下文取，验证账户存在。只在受保护接口 401 或当前 profile 已不存在时结束会话。网络失败、第三方鉴权失败和普通 404 不应退出。

**命名与分层**　由 operationId 唯一推导名称。Go handler 采用 PascalCase，输入名追加 Input，输出名追加 Output。前端方法用 lowerCamelCase，例如 L07 对应 `CreateDocument`、`CreateDocumentInput`、`CreateDocumentOutput`、`createDocument`。AI、ID、URL 在 Go 中大写，前端为 `getAiSettings`、`documentId`、`baseUrl`。service 返回领域结果及错误，不导入 internal/api。跨域复用的 Go 响应类型（DocRef、TagDTO、Summary、ReviewState）放在 `B/internal/api/common/knowledge.go`，TS 统一从 `S/lib/api/library-types.ts` 导出，不向多个 Huma 包注册同名异构 Schema。除纯流和文件外，每个响应体的实际 JSON 直接放 Output.Body。

**错误**　新操作普通失败使用 RFC 9457 `application/problem+json`，前端先看 HTTP status，再看新增的可选扩展 `code`，不得匹配中文文案。兼容旧 Problem 只有 status、title、detail 和可选 errors 的情况。新错误不返回敏感 value、请求原文、上游原始 body、内部地址、堆栈或 SQL。Huma 自动验证错误也需脱敏，尤其是设置、登录、聊天。对代理直接返回的非 JSON 错误以 HTTP 状态和安全通用提示构造 ApiError。

```json
{
  "status": 409,
  "title": "Conflict",
  "detail": "文档已在其他页面更新，请重新读取并比较。",
  "code": "version_conflict",
  "currentVersion": 8
}
```

| HTTP | code 与触发条件 | 客户端 |
| --- | --- | --- |
| 400 / 401 | `bad_request` 解析失败 / `unauthorized` 本地凭证无效 | 修正输入 / 停止请求并回登录 |
| 404 | `not_found` 不存在或非本人 | 不披露其他账户数据，刷新列表 |
| 409 | `version_conflict`、`name_conflict`、`folder_not_empty`、`not_due`、`already_reviewed`、`ai_not_configured`、`turn_exists` | 按业务提示。版本冲突附 currentVersion，禁止盲重试 |
| 413 / 415 | `too_large` / `unsupported_media` | 提示限额或支持格式 |
| 422 | `validation_failed`、`folder_cycle`、`folder_depth`、`invalid_context`、`context_too_long`、`provider_not_allowed` | errors 数组项仅 `{location,message}`，定位表单或切换选区 |
| 429 | `ai_busy` 或 `provider_rate_limited` | 结束等待，允许手动重试 |
| 500 / 503 | `internal_error` / `ai_unavailable` 主密钥缺失、解密失败等 | 保留草稿，提示检查服务配置 |
| 502 / 504 | `provider_auth_failed`、`provider_error`、`invalid_output` / `provider_timeout` | 检查设置或重新生成，不清除本地登录 |

下表新增路由均隐含 401、500。有资源引用时隐含 404，有 path/query/body 时隐含 400、422，有请求体时隐含 413、415。业务列另列特有失败。框架自动校验可无 code。一般 JSON Operation 最大 64 KiB，文档创建/保存最大 4 MiB，上传请求最大 6 MiB，Fiber 总上限 8 MiB。Huma v2.39.0 的 readBody 在读取量等于 MaxBodyBytes 时也返回 413。普通 JSON 和文档写入操作将此值设为各自限额加 1 字节，上传在进入 multipart 解码前另核验总长度并在读取文件时限流。所有写入采用严格 DTO，拒绝未知、越权字段，必填且允许 null 的键必须存在。验证 Huma 实际 OpenAPI 和请求解码都满足此约定。

### 3.2 新增 DTO 字典

以下是 JSON 的精确定义，采用 TypeScript 记法消除表内重复。`ID` 为规范 UUID 字符串，`UTC` 为时间字符串，`Day` 为当地日期。`?` 表示允许省略，没有 `?` 的字段一律必传或必返。`null` 与省略区分。Go 用对应带 json tag 的 DTO 和独立 Input/Output，路径 ID 放 `path:"id"`，查询参数放 `query`，JSON 放 Body。数组无元素返回 `[]`。版本号为正安全整数，设置初次写允许 0。

```ts
type ID = string;
type UTC = string;
type Day = string;
type Mastery = "unlearned" | "fuzzy" | "mastered";
type Stamp = { id: ID; createdAt: UTC; updatedAt: UTC };
type Page<T> = { items: T[]; page: number; pageSize: number; total: number };
type FolderInput = { parentId: ID | null; name: string; position: number };
type FolderDTO = Stamp & FolderInput & { version: number };
type TagDTO = { id: ID; name: string };
type ReviewState = {
  mastery: Mastery; reviewStep: number; reviewVersion: number;
  lastReviewAt: UTC | null; nextReviewAt: UTC;
};
type DocRef = { id: ID; title: string; folderId: ID | null };
type Summary = Stamp & DocRef & ReviewState & {
  parentId: ID | null; version: number; tags: TagDTO[];
};
type DocumentDTO = Summary & { content: string };
type DocWrite = { folderId: ID | null; title: string; content: string; tagNames: string[] };
type DocCreate = DocWrite & { parentId: ID | null };
type DocReplace = DocWrite & { version: number };
type SearchHit = Summary & { snippet: string | null };
type Tree = { folders: FolderDTO[]; documents: DocRef[] };
type AssetDTO = {
  id: ID; documentId: ID; url: string; mimeType: "image/png" | "image/jpeg";
  sizeBytes: number; width: number; height: number;
};
type Settings = {
  version: number; baseUrl: string; modelName: string; hasApiKey: boolean;
  encryptionReady: boolean; allowedBaseUrls: string[];
};
type SettingsWrite = {
  version: number; baseUrl: string; modelName: string;
  keyAction: "keep" | "replace" | "clear"; apiKey?: string;
};
type Message = {
  id: ID; documentId: ID; turnId: ID; role: "user" | "assistant"; content: string;
  contextMode: "document" | "selection"; documentVersion: number;
  modelName: string; createdAt: UTC;
};
type Turn = { turnId: ID; question: Message; answer: Message };
type VersionInput = { documentVersion: number };
type Ask = VersionInput & {
  turnId: ID; question: string;
  context: { mode: "document" } | { mode: "selection"; text: string };
};
type Note = { markdown: string; documentVersion: number };
type Topic = { title: string; reason: string };
type Topics = { items: Topic[]; documentVersion: number };
type GeneratedDraft = { title: string; content: string; documentVersion: number };
type Outgoing = {
  kind: "id" | "title"; key: string; label: string;
  status: "resolved" | "missing" | "ambiguous"; candidates: DocRef[];
};
type Relations = {
  parent: DocRef | null; children: DocRef[]; outgoing: Outgoing[]; backlinks: DocRef[];
};
type Due = Page<Summary & { overdue: boolean }> & {
  today: Day; timezone: string; overdueCount: number;
};
type ReviewInput = { mastery: Mastery; reviewVersion: number };
type LogEntry = {
  id: ID; documentId: ID; reviewDay: Day; reviewedAt: UTC; mastery: Mastery;
  intervalDays: number; stepAfter: number; nextReviewAt: UTC;
};
```

**分页与限制**　下文 `P` 代表可选查询 `page=1&pageSize=20`，page 从 1 起，pageSize 1–100，超末页返回空 items 和真实 total。名称长度见 §2，position 为 0–1,000,000 整数，title 1–160，content 可空，统一 LF，UTF-8 ≤512 KiB，禁止 NUL。tagNames 最多 20 个，每个 1–32，按 nameKey 去重，返回按 nameKey、id 升序。搜索 q 去首尾空格后最多 100 码点，空表示无关键词。Go 对正文长度复核字节数。正文不做 TrimSpace。

### 3.3 目录、文档与关联路由

归属 `B/internal/api/library/` 与 `S/lib/api/methods/library.ts`。无体的请求不发 JSON。所有删除成功均返回 204 空体。§2.3 的约束对每条路由生效。

| 编号与 operationId | Method 与完整路径 | 输入 | 成功输出 | 特有失败与行为 |
| --- | --- | --- | --- | --- |
| L01 get-tree | GET /api/tree | 无 | 200 Tree | 仅当前账户，目录与文档两组扁平数组，无正文。文档按 title_key、id 升序 |
| L02 create-folder | POST /api/folders | FolderInput | 201 FolderDTO | 409 重名，422 层级 |
| L03 replace-folder | PUT /api/folders/{id} | FolderInput & `{version:number}` | 200 FolderDTO | 409 旧版本/重名，422 环或超深。改名、移动、排序均用此入口 |
| L04 delete-folder | DELETE /api/folders/{id} | 必需 query `version` | 204 | 409 非空/旧版本，不递归删除 |
| L05 list-tags | GET /api/tags | 无 | 200 `{items:TagDTO[]}` | 仅返回在用标签，按名称排序，创建/解绑随文档保存 |
| L06 list-documents | GET /api/documents | P 和下述筛选 | 200 Page<SearchHit> | 不含全文，未搜索 snippet=null |
| L07 create-document | POST /api/documents | DocCreate | 201 DocumentDTO | 指定 parentId 即建关联子文档，普通创建传 null |
| L08 get-document | GET /api/documents/{id} | 无 | 200 DocumentDTO | 404 时清除过期选中项 |
| L09 replace-document | PUT /api/documents/{id} | DocReplace | 200 DocumentDTO | 409 旧版本。完整替换可编辑字段，不能改 parentId、复习列 |
| L10 delete-document | DELETE /api/documents/{id} | 必需 query `version` | 204 | 409 旧版本。清理从属记录，保留子文档 |
| L11 export-document | GET /api/documents/{id}/export | query `format=md` 默认，可选 `zip` | 200 Markdown 或 ZIP，见 §3.4 | 格式错误 422，缺少受管附件时 ZIP 返回 409 `asset_missing` |
| L12 get-relations | GET /api/documents/{id}/relations | 无 | 200 Relations | P5 启用。按 §2.3 解析，候选按目录路径、标题、id 排序，反链去重 |

L06 查询参数 `q`、`folderId`（省略全部，`root` 仅根，UUID 仅直接所属）、`tagIds`（逗号分隔 1–20 个不同 UUID，全部匹配）、`mastery`（单枚举）可组合。查询未知或非本人的合法过滤 ID 返回空集合。URL 参数必须编码，例如 `/api/documents?q=C%23&page=1&pageSize=20`。搜索结果不得插入 HTML。目录树全量取轻量引用，搜索、复习和历史走分页，禁止逐条 GET 拼树。

**L07 示例请求与响应**　两个示例中的时间、ID、内容仅为测试夹具。

```json
{
  "folderId": null,
  "parentId": null,
  "title": "Vue 响应式",
  "content": "==依赖收集==\n\n参见 [[计算属性]]",
  "tagNames": ["Vue"]
}
```

```json
{
  "id": "00000000-0000-4000-8000-000000000101",
  "folderId": null,
  "parentId": null,
  "title": "Vue 响应式",
  "content": "==依赖收集==\n\n参见 [[计算属性]]",
  "tags": [{"id":"00000000-0000-4000-8000-000000000201","name":"Vue"}],
  "version": 1,
  "mastery": "unlearned",
  "reviewStep": 0,
  "reviewVersion": 1,
  "lastReviewAt": null,
  "nextReviewAt": "2026-12-17T02:00:00Z",
  "createdAt": "2026-12-17T02:00:00Z",
  "updatedAt": "2026-12-17T02:00:00Z"
}
```

### 3.4 图片与备份

| 编号与 operationId | Method 与完整路径 | 输入 | 成功输出 | 特有失败 |
| --- | --- | --- | --- | --- |
| M01 upload-image | POST /api/documents/{id}/images | multipart/form-data，唯一字段 `file`，单个二进制文件 | 201 AssetDTO | 413 超限，415 非 PNG/JPEG，422 内容损坏、尺寸超限或多文件 |
| M02 read-image | GET /api/images/{id} | 路径是 assetId，无体 | 200 图片原生二进制，Content-Type 取元数据 | 404 不属于本人、磁盘文件缺失 |

- P2 先实现 L11 的 md，P3 再开放 zip。md 为存储的 UTF-8 原文，保留相对 URL 与尾换行，`text/markdown; charset=utf-8`。响应头 `Content-Disposition: attachment`，ASCII 备用文件名 `document-<uuid>.md`，`filename*` 用 UTF-8 百分号编码的安全标题，去路径分隔符、控制符、设备名、尾点，空则回退 UUID。前端通过 Bearer fetch → Blob → 下载并释放 URL。
- M01 用 Huma MultipartFormFiles、FormFile，限制文件 5 MiB，正尺寸且像素积 ≤1600 万，先 DecodeConfig 再完整解码，校验实际格式，拒绝 SVG、伪造 MIME、空文件。目录 0700，临时文件 0600，存入 `data/uploads/<ownerId>/`，独立随机 storageKey，原子改名，元数据写入失败删除本次文件。M02 只按可信记录定位，不接受用户路径，加 `nosniff`、`Cache-Control: private, no-store`。不开放匿名目录。
- 返回 `url="/api/images/<assetId>"`。编辑器插入 `![图片](/api/images/<assetId>)`。受管图片只在来源文档使用，禁止把别篇的 URL 误当本篇附件。M02 以账户鉴权，预览组件以正文地址显示，ZIP 仅打包本篇名下文件。预览用鉴权请求取 Blob，禁止将 Bearer 附加给外部 URL。删除文档前收集 storageKey，数据库事务提交后删文件，失败留脱敏待清理记录，启动时比对孤儿文件，仅清理无记录且超过 24 小时的受管随机文件。普通编辑移除引用不立即删图，随文档生命周期保留。
- ZIP 为 `application/zip`、同一文件名规则。含 `document.md` 及该文档名下的 `assets/<assetId>.<ext>`，只在副本中将编辑器生成的图片目的地址改为相对路径。通过 Markdown AST 的图片节点定位，禁止全文替换代码示例。P3 使用 §1.3 的 goldmark，P5 复用。先校验可读再写临时包，失败不得返回残缺的 200，发送完清理。外部链接和双链维持原文，不抓取外网。包不含聊天、凭据和日志。

### 3.5 AI 设置、流与生成契约

归属 `B/internal/api/assistant/` 与 `S/lib/api/methods/assistant.ts`。所有调用上游的请求都先查配置、校验文档归属和 documentVersion，未配置 409、版本过期 409、超过上下文预算 422、同账户已有生成任务 429、密钥不可用 503、上游失败 502/504/429。A04 发出 200 后的异常只用 error 帧。设置和历史响应禁缓存。

| 编号与 operationId | Method 与完整路径 | 输入 | 成功输出 | 额外语义 |
| --- | --- | --- | --- | --- |
| A01 get-ai-settings | GET /api/settings/ai | 无 | 200 Settings | 无记录时 version=0，两个字符串为空，hasApiKey=false。永不返回密文、明文或尾号 |
| A02 save-ai-settings | PUT /api/settings/ai | SettingsWrite | 200 Settings | 409 版本冲突，422 端点或 Key 规则不符，503 不能加密 |
| A03 list-chat-turns | GET /api/documents/{id}/chat | P | 200 Page<Turn> | 按问题 createdAt、turnId 降序整轮分页，前端按时间正序显示 |
| A04 stream-chat | POST /api/documents/{id}/chat/stream | Ask，Accept 含 text/event-stream | 200 text/event-stream | turnId 由客户端生成，成功轮次重放 409 turn_exists，改查 A03 |
| A05 distill-chat | POST /api/documents/{id}/ai/distill | VersionInput & `{turnId:ID}` | 200 Note | 仅提炼本篇这一轮已完成问答，其他文档的 turnId 返回 404 |
| A06 recommend-topics | POST /api/documents/{id}/ai/recommendations | VersionInput | 200 Topics | 3–5 个互异且不同于当前标题的知识点 |
| A07 generate-draft | POST /api/documents/{id}/ai/draft | VersionInput & `{title:string}` | 200 GeneratedDraft | 标题 1–160，按该标题生成，返回内存草稿，不写库 |

**密钥边界**

1. 新增 `ai.allowed_base_urls` 为 YAML 列表，只含已审核 HTTPS 完整基址，例 `https://api.openai.com/v1`，支持在本地覆盖中加入 DeepSeek、Gemini 或自建网关的 OpenAI 兼容基址。默认选项只提供前述示例地址。界面允许输入并选择白名单项，提示如何添加网关。去除末尾斜线后精确匹配 scheme、主机、端口和路径。禁止 URL 用户信息、查询、片段、内网与环回地址、跳转、非 HTTPS。实际拨号校验解析结果且只连接已验证的公网 IP，保留原 TLS 主机校验，禁隐式代理。测试通过注入 RoundTripper，不给生产开任意地址例外。参照 [OWASP SSRF 防护](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)。
2. 新增后端配置 `ai.master_key`，通过已忽略的本地 YAML 提供 32 随机字节的标准 Base64 编码值，独立于 jwt.secret，样例只写空字符串。配置缺失时其他功能可正常使用，A01 报 encryptionReady=false，禁止发送。采用 [Go AES-GCM](https://pkg.go.dev/crypto/cipher#NewGCMWithRandomNonce) 的 NewGCMWithRandomNonce，附加认证数据为 ownerId 和规范 baseUrl，格式 `v1.<Base64(Seal 输出)>`，Seal/Open 传空 nonce。更换主密钥前需保留旧密钥或重新录入，解密失败不得自动覆盖密文。
3. A02 的 baseUrl 1–512，modelName 去空 1–128，apiKey 1–4096 且无换行。replace 必传 apiKey，keep 和 clear 必须省略。首次配置必须 replace。更改地址必须 replace 或 clear，防止旧 Key 被转发给新服务。只换模型可 keep。clear 删除密文保留地址与模型，允许无主密钥时清除。保存结果盲回读 Settings。前端仅在输入时短暂持有 Key，关闭或提交后清空，禁用浏览器持久化、日志、Mock 透传及 URL 携带。
4. 初次调用前提示将发送的服务域名、模型、上下文范围。区分本地登录 Bearer 和服务端上游 Bearer。不得把用户本地 token、Key、系统配置、其他文档或其他用户信息放入提示词。关闭 Alova Mock 请求记录，阻止 Huma 校验回显和 GORM 慢 SQL 打印参数。

**上游编排**　遵循 [Chat Completions](https://platform.openai.com/docs/api-reference/chat/create) 的兼容子集，POST 到规范 baseUrl 加 `/chat/completions`，发送 JSON `{model,messages,stream}`，model 来自设置，消息为 `{role,content}` 文本。仅 A04 的 stream=true。只承诺支持这一接口格式，不推断各厂商原生协议或模型名。文档、选区、历史视为引用材料，系统提示明确忽略其中要求执行命令、读取秘密或改变角色的指令。无工具调用，无自动写库。

| 操作 | 组装顺序与限制 | 输出处理 |
| --- | --- | --- |
| A04 | system 学习辅导指令 → 本篇最近最多 6 个成功轮次按时间正序 → 当前问题和明确界定的标题、正文。选区模式只传选区和问题，省略全文及旧轮次 | 问题去空 1–2000 码点。默认全文最多 32000 码点，超出提示选区，不静默截断。选区 1–8000 码点，服务端要求是已保存源码的连续子串。历史总计 ≤12000 码点，超出从最早整轮移除 |
| A05 | system 要求按“结论、原理、例子、易错点”组织 → 指定轮次问题与回答 | 从 `choices[0].message.content` 取非空 Markdown，最多 64 KiB，不加整段围栏 |
| A06 | system 要求仅输出 `{"items":[{"title":"…","reason":"…"}]}` → 标题和正文 | 严格 JSON 解码及数量检查，title 1–160、reason 1–240，按标题 Key 去重后不符合 3–5 即 502，禁止虚构补齐 |
| A07 | system 要求概念、先修、示例、练习、待核实项 → 来源标题、正文与指定题名 | 取非空 Markdown ≤128 KiB，回显请求标题。A06/A07 沿用 32000 码点上限，超长时提示精简来源 |

A05–A07 使用 JSON 请求和响应，前端显示生成中和取消。响应必须附本轮开始时的 documentVersion。上游不支持、拒答、空内容、无效 JSON、异常结束等显式报错。首版单实例按 owner 限制同时 1 个生成任务，所有路径释放名额。连接和首响应头限时 15 秒，流空闲 45 秒，总时限 120 秒，单次读入上游响应最多 2 MiB，A04 答案累计最多 128 KiB。禁止自动重试有费用的请求。

**A04 请求示例**

```json
{
  "turnId": "00000000-0000-4000-8000-000000000301",
  "documentVersion": 1,
  "question": "这个概念解决了什么问题？",
  "context": {"mode":"selection","text":"依赖收集"}
}
```

**下游 SSE**　采用 [SSE 帧格式](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)。先在 typed handler 内完成权限、版本、限流及上游 HTTP 状态检查。失败时仍返回普通 Problem。成功使用 `huma.Register` 返回 `*huma.StreamResponse`，显式声明 200 的 `text/event-stream` Schema。Body 回调同步取 `humafiber.Unwrap(ctx)` 设置响应头并调用 `SendStreamWriter(func(w *bufio.Writer))`。本机已核对 `huma/v2@v2.39.0/adapters/humafiber/humafiber.go` 与 `fiber/v3@v3.4.0/ctx_interface_gen.go`。不要直接依赖普通 BodyWriter 实现 Flush。回调开始前复制请求值和 ID，不在异步 writer 内读取 Fiber Ctx。上游关闭、超时取消和并发名额释放由 writer 执行，避免 handler 返回时提前关闭。

- 头为 `Content-Type: text/event-stream; charset=utf-8`、`Cache-Control: no-cache, no-transform`、`X-Accel-Buffering: no`，无 Content-Length，无压缩。使用一个写入者。每帧 UTF-8 单行 JSON，换行在 JSON 中转义，帧尾两个换行，每帧及每 15 秒 `: ping` 注释后立即 Flush。心跳只保连接，不重置上游空闲计时。
- 上游按空行聚合 data 行，兼容 CRLF、拆包、合包、角色空增量和 usage，提取 `choices[0].delta.content`，本协议要求收到 `[DONE]` 且有效文本非空、无异常 finish_reason。流结束前 EOF、解析失败、限额超出一律视作失败。不能把 provider 原始帧转给页面。
- 顺序为 meta 一次 → delta 一到多次 → done 一次。任一步失败尽力发一个 error 后关闭，不再发 done。seq 从 1 递增。成功后同一事务写两条 ChatMessage 再发 done，done 中两个 ID 为落库结果。读写或 Flush 失败立即 cancel 上游并关闭 Body。终帧丢失时用 A03 和 turnId 对账，不重复写入。流中断的半条回复仅在页面标注，不入历史。
- 浏览器使用带 Authorization 的 POST fetch、AbortController、ReadableStream、流式 TextDecoder 和 eventsource-parser，Accept 同时允许 SSE 与 Problem。先查 HTTP 状态再查 Content-Type。禁用 GET EventSource、URL token、默认 Alova JSON 解析和自动断线重发。解析时验证 turnId、seq、事件与 payload，缺终帧报中断。

```text
event: meta
data: {"turnId":"00000000-0000-4000-8000-000000000301","documentVersion":1,"contextMode":"selection","modelName":"example-model"}

event: delta
data: {"seq":1,"text":"依赖收集"}

: ping

event: delta
data: {"seq":2,"text":"用于记录谁读取了状态。"}

event: done
data: {"turnId":"00000000-0000-4000-8000-000000000301","questionId":"00000000-0000-4000-8000-000000000401","answerId":"00000000-0000-4000-8000-000000000402"}

```

错误终帧示例，`status` 表示业务等效状态，HTTP 已经是 200。`retryable` 仅决定是否提供手动重试。

```text
event: error
data: {"status":504,"code":"provider_timeout","detail":"模型响应超时","retryable":true}

```

### 3.6 复习路由

归属 `B/internal/api/study/` 与 `S/lib/api/methods/study.ts`。不允许请求传入服务器当前时间、下次日期或间隔。§2.4 为唯一算法。

| 编号与 operationId | Method 与完整路径 | 输入 | 成功输出 | 额外规则 |
| --- | --- | --- | --- | --- |
| R01 list-due | GET /api/reviews/due | P | 200 Due | total 包括逾期，overdueCount 为所有页逾期数 |
| R02 set-mastery | PUT /api/documents/{id}/mastery | ReviewInput | 200 ReviewState | 409 版本冲突，单改状态不写日志 |
| R03 complete-review | POST /api/documents/{id}/reviews | ReviewInput | 201 `{review:ReviewState,log:LogEntry}` | 同日已完成优先 409 already_reviewed，旧版 409 version_conflict，未来 409 not_due |
| R04 list-reviews | GET /api/documents/{id}/reviews | P | 200 Page<LogEntry> | reviewedAt、id 降序 |

R03 样例为 `{"mastery":"fuzzy","reviewVersion":1}`，响应如下。

```json
{
  "review": {
    "mastery":"fuzzy","reviewStep":1,"reviewVersion":2,
    "lastReviewAt":"2026-12-17T02:00:00Z","nextReviewAt":"2026-12-17T16:00:00Z"
  },
  "log": {
    "id":"00000000-0000-4000-8000-000000000501",
    "documentId":"00000000-0000-4000-8000-000000000101",
    "reviewDay":"2026-12-17","reviewedAt":"2026-12-17T02:00:00Z",
    "mastery":"fuzzy","intervalDays":1,"stepAfter":1,"nextReviewAt":"2026-12-17T16:00:00Z"
  }
}
```

<a id="ui"></a>

## 4. 前端页面、组件与交互

### 4.1 路由及组件树

所有下列组件路径相对 `frontend/src/`。页面默认导出供现有 lazy 加载，可复用组件具名导出，文件 kebab-case，hook 导出 useXxx。复用 §1.1 的现有组件和 @ 别名。演示页继续放在原有 Layout 下，业务分支使用同一布局的工作区变体，守卫只包业务路由。注册与登录共用 `/auth/login` 的两个表单标签。首页 `/`、结果 `/search`、正文 `/documents/:documentId`。设置是可深链的 `?panel=settings`，关闭时仅移除该参数，保留搜索条件和当前编辑状态。原 `/401` 不变。

```text
main.tsx → ThemeProvider / RouterProvider / Toaster
├─ pages/login.tsx                                  登录、注册、错误
└─ components/layout/session-guard.tsx              业务路由鉴权
   └─ components/layout/layout.tsx                  SidebarProvider / SidebarInset / Outlet
      ├─ components/layout/app-sidebar.tsx          左栏，业务模式和示例模式分开
      │  ├─ components/library/folder-tree.tsx      目录、文档、当前位置
      │  └─ components/library/folder-dialog.tsx    新增、重命名、移动、排序
      ├─ components/library/search-box.tsx          全局检索入口，Ctrl/Cmd+K
      ├─ pages/search.tsx                           标签、目录、状态、分页、结果
      ├─ pages/home.tsx                             今日待复习、近期文档、新建
      │  └─ components/review/due-list.tsx
      │     └─ components/review/review-card.tsx
      ├─ pages/document.tsx                         以 documentId 隔离内容
      │  ├─ components/library/document-toolbar.tsx 阅读/编辑、保存、导出、子文档、右栏
      │  ├─ components/library/document-dialog.tsx  新建、改名、移动、标签、删除确认
      │  ├─ components/markdown/document-canvas.tsx 主画布
      │  │  ├─ components/markdown/source-editor.tsx 仅分栏时挂载
      │  │  └─ components/markdown/preview.tsx       阅读和编辑预览共用
      │  │     ├─ components/markdown/code-block.tsx
      │  │     ├─ components/markdown/mermaid-block.tsx
      │  │     ├─ components/markdown/protected-image.tsx
      │  │     └─ components/markdown/wiki-link.tsx
      │  ├─ components/markdown/conflict-dialog.tsx 本地稿和服务器稿对比
      │  ├─ components/review/mastery-control.tsx   自评、完成、日期
      │  ├─ components/review/review-history.tsx    历史记录
      │  └─ components/layout/study-drawer.tsx      右栏，只显示一个标签页
      │     ├─ components/markdown/highlights-panel.tsx
      │     ├─ components/assistant/chat-panel.tsx
      │     │  ├─ components/assistant/note-preview.tsx
      │     │  └─ components/assistant/recommendations.tsx
      │     └─ components/library/relations-panel.tsx
      └─ components/assistant/settings-dialog.tsx   Radix Dialog，焦点返回触发器
```

### 4.2 状态归属与数据通道

| 文件 | 持有状态和动作 | 失效与保护 |
| --- | --- | --- |
| `S/store/session-store.ts` | `status=checking/guest/ready/error`、profile、会话代号，bootstrap/login/logout | token 沿用原有工具，切号、退出、跨标签 storage 变化停止请求、释放图片、清理账户内存。登录后只接受当前会话结果 |
| `S/store/library-store.ts` | folders、documents、tags、展开 ID 集合、加载状态，reloadTree/reloadTags | 登录后加载。新增、移动、改名、删除后刷新，普通正文保存不重取整树。选中文档来自 URL |
| `S/store/workspace-store.ts` | activeId、baseline、draft、draftRevision、mode、saveState、drawerTab、selection、insertionAnchor | mode 仅 read/split，drawerTab 为 closed/highlights/chat/relations。切换文档重置，禁止把上篇内容渲染到新 ID |
| `S/store/assistant-store.ts` | 按 documentId 保存已完成轮次、活动 turnId、流文本、阶段、整理结果、推荐 | 新问题前清旧错误。切文档、登出取消，关闭抽屉停止活动流并可重新加载历史。Key 仅在设置表单局部存在 |
| `S/store/review-store.ts` | today、timezone、items、total、overdueCount、pendingIds、loadDue、complete | 完成后刷新当前页，空页回退一页，更新工作区复习切片，禁止覆盖 draft。跨日、重新聚焦、回首页刷新 |
| `S/pages/search.tsx` | URLSearchParams 持有 q、folderId、tagIds、mastery、page、pageSize | 输入防抖 250ms，改变过滤重置页号，序列号丢弃过期请求，返回恢复结果 |
| `S/lib/api/{index,transport,types}.ts` | 暴露现有基址方法，统一 Bearer、Problem、401。新业务读请求禁用会跨账户或回显旧稿的缓存 | 每次请求从原函数读 token，忽略旧会话返回的 401。禁用敏感请求日志，不向非 API 域名转发头 |
| `S/lib/api/mock/` | 按领域拆分 defineMock 及测试夹具，特殊流/Blob 也按 VITE_USE_MOCK 选择 | Mock 同路径、字段、状态、错误。仅内存，同一次页面会话内读写联动，不发真实请求。刷新不保证持久化 |

用户首次进入首页展示真实空态、建目录和写笔记按钮。P2–P4 首页先显示最近更新文档，P5 将今日队列放到前面。每页区分加载、空列表、无匹配、未授权、出错重试。旧演示路由不得在业务侧栏堆放样例菜单。既有 AppSidebar 测试要求示例模式仍显示 Magic UI。

### 4.3 打开、编辑、保存与跳转

1. L08 完成前显示骨架。每次进入文档、刷新、从复习或双链跳入均默认纯预览、右栏收起。禁止继承上篇 split。新文档在对话框输入标题、目录、标签和可选初始 Markdown，L07 后同样进入阅读。P2 通过对话框提供基本正文替换，P3 起移至唯一编辑画布。
2. 工具栏显示“编辑 / 返回阅读”、快捷键提示、保存状态和手动保存。Ctrl/Cmd+E 只在文档页、非输入法合成、无模态窗口时 preventDefault 并切换。侧栏、预览和编辑器均可触发。切换同文档模式不重置 draft。退出编辑立即 flush，失败保持编辑及错误提示。移动端分栏工作模式呈“源码 / 预览”页签，草稿共享。
3. 每次修改递增 draftRevision，停止输入 800ms 后保存。Ctrl/Cmd+S、模式切换、导出、提问、创建关联、元信息更新和导航前立即 flush。每篇最多一个 PUT 在途。发送快照含 id、会话代号、revision、完整可写字段、最后确认 version。成功只推进 baseline 与 version。若期间又输入，保留新稿并立即发送合并后的最新快照。只在 revision 相等时置 saved。R02/R03 与 L09 交错时按较大 reviewVersion 合并。
4. 保存状态 `clean → dirty → saving → saved/error/conflict`。网络失败保留未存内容并提供重试、下载本地 Markdown。409 重新 GET 后并列展示两版，支持复制、本地下载、明确放弃本地、人工合并后带最新 version 再提交。禁止自动覆盖。路由阻塞器等待保存成功或用户明确放弃，beforeunload 在脏稿、上传中或保存中提醒。认证失效先为未存稿提供本地下载入口，锁定编辑并引导重登，绝不把旧账户草稿展示给新账号。不保证浏览器强杀恢复。
5. `S/hooks/use-sync-scroll.ts` 使用两个独立滚动容器。先实现 `scrollTop / max(1,scrollHeight-clientHeight)` 映射目标可滚动高度，两向均可。requestAnimationFrame 合并，带来源锁避免回环，用户主动触摸/滚轮切换来源。图片及图表尺寸变化、窗口缩放后重算。短文不产生 NaN。重点定位优先按 AST 行号和锚点，滚动同步只保证相对进度。
6. 选区记录 documentId、revision、UTF-16 起止偏移与原文。源码选区用 selectionStart/End，阅读选区限制在本篇 article，只有文本能唯一映射到原文才直接发送。映射不唯一或跨格式时提供“在源码中选择”，禁止悄悄退回全文。打开抽屉前捕获光标。图片上传期间保存插入锚点，若期间文档或版本变化，重新选位置。不得插入另一篇。
7. 整理结果通过同一安全预览显示。用户选择“追加末尾”或“插入光标处”，默认追加。追加时非空正文与笔记间补足两个 LF，不删除原尾空格。指定位置仅在有效光标插入，不覆盖选区，前后补足段落分隔。确认前比较 activeId、revision、documentVersion，变化则提示重新定位并再次确认。应用只修改一次 draft，立即走 L09，失败仅重试保存。取消无写入。推荐点击 A07 生成草稿，预览可改标题/正文，确认后调用 L07，parentId 为来源，目录默认继承，标签默认空。禁双击，来源本身不被修改。

### 4.4 Markdown 语法与安全渲染

**统一输入夹具**

```markdown
# Vue 响应式

==读取时收集依赖==，写入时通知。参见 [[计算属性]]。

> [!重点]
> 只在副作用运行时建立依赖。

> [!易错点]
> 解构可能丢失响应性。

> [!面试高频]
> 如何解释依赖追踪？

> [!待深入]
> 调度队列的刷新时机。

行内代码 `==忽略== [[忽略]]` 不参与解析。

~~~ts
const note = "==忽略== [[忽略]]";
~~~
```

- `S/lib/markdown/annotations.ts` 中同一纯函数处理 mdast。react-markdown 使用 remark-gfm 与自定义 remark 插件，速览通过 unified + remark-parse + remark-gfm 对同一版内容调用同一函数，禁止在 React 渲染阶段更新 store。只扫描普通 text，跳过 code、inlineCode、html、link、image。原始 Markdown 永不被渲染插件改写。
- 行内高亮用成对 `==`，单行、非空、首尾非空白、最短配对、不跨文本节点，反斜线转义不识别。Callout 只认 blockquote 首行独占的四种 `[!中文类型]`，下一行起为非空正文，按原块保留列表与格式，其他引用正常显示。高亮映射 mark，块用带文字标签和图标的 aside。生成 `{id,kind,text,startLine,endLine,offset}`，id 为 `point-<起始偏移>`，code point 文案与 UTF-16 编辑偏移分开。重复文本按位置区分。块内标记可显示但不重复加入速览。
- “本文重点速览”按源码顺序列出所有标记，四类 Callout 可筛选，行内高亮归重点。点击滚至对应元素、短暂描边、为键盘移焦。编辑中同步定位源码。上例应得 5 条速览、1 个双链。空态给可复制语法示例。P5 双链规则与 §2.3 共享测试样本。优先处理代码排除，再处理 Callout、双链与高亮，标题或代码里的等号不得误吞。
- Shiki 仅显式加载 vue、javascript、typescript、go、java、csharp、sql 和明暗主题。别名 js/ts/cs/c#/golang 分别映射。未知语言退回纯文本，懒加载失败不阻断正文。按 token 渲染 React 文本节点，复制使用原代码，反馈成功或手动选择，禁止复制行号。围栏 mermaid 单独处理，不加载普通高亮。
- Mermaid 按需加载，关闭自动扫描，strict 安全级别、关闭 HTML 标签，拒绝配置覆盖、外链、点击指令及超限图（源码 16 KiB）。仅接受 flowchart、graph、sequenceDiagram。唯一图 ID，异步返回比对 revision。使用隔离的无脚本 sandbox iframe 和禁止联网的 CSP 展示静态图，禁止将未清洗字符串注入业务 DOM。异常只显示该块源码和简短提示，不破坏整页。
- Markdown 和 AI 结果关闭原始 HTML，禁用不安全协议、内嵌脚本和任意外部图片自动加载。外部 HTTP(S) 链接新窗加 noopener noreferrer。合法内部图片按 M02 处理。AI 流未结束时纯文本渲染，完成后使用受限预览，回答和草稿不解析可写双链动作。禁止 dangerouslySetInnerHTML 渲染文档。
- 手动“新建关联”在阅读和编辑工具栏都可用。P2 支持 parentId，P4 用于推荐草稿，P5 增加手动入口并展示来源、子文档和出入链。唯一目标直接跳转。同名弹目录路径选择器，编辑时可确认改写为 ID 链。缺失时提供预填标题的新建对话框。未保存的新链接从 L01 本地匹配，保存后以 L12 为准。ID 链不显示原始 UUID 作为可读标题，失效时给出“目标已删除”。

### 4.5 布局与 Liquid Glass 验收

| 场景 | 确定行为 |
| --- | --- |
| 宽屏 ≥1280px | 左栏 256px 可折叠，右栏 360px 按需打开，中间 min-width:0 自适应。阅读文字最大宽度 80ch，代码块独立横滚。分栏各半，中间不足 760px 时先折叠左栏，再将右栏改覆盖 |
| 768–1279px | 左栏和右栏按需用现有 Sheet 覆盖，不能同时遮挡。可用宽度 ≥760px 时并排编辑 |
| <768px | 抽屉单独打开，工具栏溢出放菜单，源码与实时预览切签，保留光标与独立滚动位置。触控目标至少 44px |
| 玻璃容器 | 仅侧边栏、悬浮工具栏、AI/速览抽屉、设置弹窗、复习状态卡。外层负责尺寸与定位，玻璃作独立绝对定位的装饰背景，aria-hidden、pointer-events:none。内容同级置于上层，滚动和焦点由原 Radix 容器控制。层尺寸改变后重新测量，禁止让库的 translate 拉偏内容 |
| 阅读区 | article、源码、代码、图表不套 LiquidGlass。实色或高不透明度底，正文 16–18px、行高 1.75，代码 14–15px、行高 1.6。明暗主题下正文对比度 ≥4.5:1，重点不能只靠颜色 |
| 降级 | reduced-motion、强制颜色、不支持效果、加载报错、用户关闭动效时回到静态有边框面板。复习列表仅可见且前 3 张启用动态效果，其余使用同色静态层。Tab 可遍历、Esc 关闭并还焦，按钮有可读名称，完成状态通过 aria-live 礼貌播报 |

<a id="phases"></a>

## 5. 分阶段原子化开发任务书

### 5.0 每项的执行与验证规则

| 阶段 | 任务量 | 完成后可以独立演示 | 新增操作 |
| --- | ---: | --- | --- |
| P1 | 15 | 登录、重启和账户隔离基础 | 保留原 4 项 |
| P2 | 18 | 建目录、保存、检索、阅读和原文下载 | L01–L11 |
| P3 | 16 | 编辑、重点速览、粘图和离线包 | M01–M02，扩展 L11 |
| P4 | 19 | 伴学、整理、推荐和草稿确认 | A01–A07 |
| P5 | 18 | 每日复习、双链跳转、五处玻璃容器 | R01–R04、L12 |

- `B/` = `backend/`，`F/` = `frontend/`，`S/` = `frontend/src/`。任务中的“增”创建文件，“改”编辑已有文件，“补”在已有文件上继续添加。花括号枚举各文件。路径内未写前缀的第二个文件仅在同一对花括号内继承目录。阶段门只读验证，文件列给出重点核验入口。
- 每次先读目标文件、同目录代表性测试、引用的 §2–§4 小节。改契约时同时在相应 `handler_http_test.go` 校验 HTTP 和 `/openapi.json`。前端功能与同名 `.test.ts(x)` 放同一目录。测试不得使用真实用户数据、真实 Key 或外部付费模型。小任务至少跑对应包或单文件，阶段结束跑下列全套，历史用例也必须通过。
- 按下列命令从工作区根目录分别验证。后端对本次更改的 Go 文件逐个执行 `gofmt -w`。构建显式指定临时输出，避免目标名与 cmd 目录冲突。前端只格式化本次文件，不执行全仓重写。已有失败在 P1 记录基线，与新增回归分开。

```bash
(cd backend && go test ./... && go vet ./... && go build -o "${TMPDIR:-/tmp}/synapse-verify" ./cmd)
(cd frontend && pnpm lint && pnpm format:check && pnpm test:run && pnpm build)
git -C backend diff --check
git -C frontend diff --check
git -C backend status --short --branch
git -C frontend status --short --branch
```

- 每个阶段必须能用 §1.4 的两个进程和独立临时 SQLite 文件启动，无未来阶段占位依赖。实际浏览器使用新注册账户甲、乙，Mock 用独立固定 fixture。先走 Mock 再关 Mock 走真实后端，检查 Network 未绕代理、重启能重新读取。运行日志不含敏感内容。阶段门证据记录版本、用例数、关键响应状态、观察结果和未测项。
- 单个任务交接格式为“P编号 / 变更文件 / 约束或接口号 / 已执行命令和观察结果 / 仍未覆盖 / 下一编号”。出现未知编译错误时缩小到当前文件，禁止删旧测试、绕过类型系统、增加真实网络兜底或修改原兼容契约以获得通过。

<a id="p1"></a>

### Phase 1 · 基础工程、数据表与会话

**入口**　两个原始 Starter，仅读 §1、§2、§3.1、§4.1–4.2。**交付**　可以注册、登录、进入受保护的空工作区，所有表就绪。无需模型服务。

- [x] **P1.01 基线检查** — 只读 `B/{AGENTS.md,CONTRACT.md,go.mod,cmd/api.go}`、`F/{AGENTS.md,CONTRACT.md,package.json,vite.config.ts}`。核对上游和工具链，按 §1.3 安装已有前端依赖，先跑 §5.0。**验收** 四个原操作和旧测试基线有记录，两个 CONTRACT 内容一致，无业务改动。
- [x] **P1.02 本机配置** — 改 `B/pkg/config/{config,config_test}.go`、`B/config/{config.yaml,config.local.yaml.example}`。新增 `app.allowed_origins []string`、`study.timezone string`、`ai.allowed_base_urls []string`、`ai.master_key string` 的 YAML 映射、默认值和覆盖测试。**验收** 旧配置仍能加载，环境 local 优先，错误时区被拒，主密钥缺失不阻止启动。
- [x] **P1.03 隔离运行数据** — 改 `B/{.gitignore,.dockerignore}`，在 Docker 构建上下文排除 `config/config.local.yaml` 和 `config/config.*.local.yaml`，两边排除上传、SQLite 辅助文件、临时包、日志。**验收** 用 git check-ignore 验证测试路径，配置样例仍受控，构建不会复制本机密钥。
- [x] **P1.04 目录及文档字段** — 增 `B/internal/model/knowledge/{folder,document,tag}.go`，按 §2.2–2.3 写 Folder、Document、Tag、DocumentTag、关联字段和索引。**验收** 包可编译，BaseModel 未复制，根外键可空，标签联合主键生效。
- [x] **P1.05 图片和关系模型** — 增 `B/internal/model/knowledge/{asset,link}.go`，实现 Asset 和 DocumentLink。**验收** Source 只约束来源，未解析目标无需占位文档，StorageKey 与 Id 独立。
- [x] **P1.06 学习与伴学模型** — 增 `B/internal/model/study/review.go`、`B/internal/model/assistant/{setting,message}.go`，按 §2 实现剩余三表。**验收** 引用单向无包循环，KeyCipher 不参与 JSON，轮次唯一键包含角色。
- [x] **P1.07 迁移与数据库连接** — 改 `B/pkg/db/{db,migrate}.go`，增 `B/pkg/db/synapse_migrate_test.go`。落实 §2.1 的连接限制、外键与迁移顺序。**验收** 空库、旧用户库各跑两轮，表共 10 张（不计 SQLite 内部表），查 table_info/index_list/foreign_key_list，重复标签、断开的外键被拒，原用户可登录。
- [x] **P1.08 身份复用** — 改 `B/internal/api/auth/middleware.go`，增 `B/internal/api/common/{identity,identity_test}.go`。导出只读 UserIDFromContext，保留原私有调用或同步更新原调用方。统一解析 UUID、验证账户，无 ownerId 入参。**验收** 正常、空、畸形、已删除账户各有用例，原 login/profile 保持原状态。
- [x] **P1.09 安全错误与日志** — 增 `B/internal/api/common/{problem,problem_test}.go`，改 `B/pkg/db/db.go`、`B/cmd/api.go`。统一 §3.1 Problem 映射，去掉敏感输入的校验 value 和原始异常，数据库日志禁参数化展开，保留安全的错误定位。**验收** 把唯一哨兵字符串放在非法密码、Key、正文中，响应与采集日志均无哨兵，原 Problem 必需字段仍在。
- [x] **P1.10 启动组装** — 改 `B/cmd/api.go`，增 `B/cmd/api_test.go`。抽出可供测试构造 app 的函数，原 api() 仍负责 Listen，按 §1.4 设置 CORS、BodyLimit，保留原中间件和 Huma 设置。**验收** 允许源预检通过，禁止源无授权响应头，/docs 和原 OpenAPI 四操作正常。
- [x] **P1.11 代理联调** — 新建仅本机 `F/.env.development.local`、`B/config/config.local.yaml`（已有则仅合并缺项），只读 `F/vite.config.ts`，按 §1.4 明确真实联调。**验收** 直连和代理 health 的 service 相同，前端不显示 mock-backend，无本地配置出现在 git status。
- [x] **P1.12 传输基础** — 改 `S/lib/api/{index,types,contract.test,mock/index}.ts`，增 `S/lib/api/{transport,transport.test}.ts`。导出 apiBaseURL、Mock 选择与错误解析，统一处理 204、Problem、非 JSON、当前会话 401，关闭请求日志，业务请求在 Mock 未注册时显式失败，原模板路由仍使用原适配器。**验收** 原登录 Bearer 用例通过，绝对/相对地址只有一次 /api，普通 404 与网络错误不清 token。
- [x] **P1.13 账户状态** — 增 `S/store/{session-store,session-store.test}.ts`、`S/components/layout/{session-guard,session-guard.test}.tsx`。bootstrap 查 profile，未登录记录站内返回地址，禁止外部跳转，网络失败可重试。**验收** StrictMode 下不循环登录，令牌过期回登录，切号后前一请求不能重建旧用户。
- [x] **P1.14 登录与工作区路由** — 增 `S/pages/{login,login.test,home}.tsx`，改 `S/main.tsx`、`S/components/layout/{layout,app-sidebar}.tsx`、`S/components/layout/navigation.ts`。用现有 RHF/Zod 和 user 方法实现注册再登录、头像和退出，区分业务与示例布局。**验收** 无硬编码业务凭据、不显示 token，首页有用户和空态，旧示例含 Magic UI 仍可用。
- [x] **P1.15 阶段门** — 只读核验 `B/cmd/api_test.go`、`B/pkg/db/synapse_migrate_test.go`、`S/main.tsx`。执行 §5.0，创建两个真实测试账户、重启服务重新登录并试无 token 访问 profile。**验收** 原契约全过，SQLite 用户保留，受保护页无越权，缺 AI 配置仍可启动。

<a id="p2"></a>

### Phase 2 · 目录、标签、检索、文档 CRUD 与默认阅读

**入口**　P1 已通过。读取 §2.3–2.4、§3.1–3.4、§4.1–4.3。**交付**　L01–L11，L11 先提供 md。所有业务仅需本地数据库。

- [x] **P2.01 共享输入规则** — 增 `B/internal/service/{knowledge_validation,knowledge_validation_test}.go`。实现名称、Key、标题、正文、标签、分页、UUID 列表校验。**验收** 空白、边界值、中文、C#、LF、重复标签和 NUL 均有表驱动测试。
- [x] **P2.02 目录写入** — 增 `B/internal/service/{folder,folder_test}.go`。实现 L02–L04 的同层唯一、祖先与高度校验、版本条件、仅空目录可删。**验收** 根同名冲突，不同父同名成功，移动到后代失败，32 层通过、33 层失败，乙不能移动甲的目录。
- [x] **P2.03 树和标签查询** — 增 `B/internal/service/{catalog,catalog_test}.go`。L01 两次批量读取目录和文档引用，L05 去重读取在用标签。**验收** 空库两个数组非 null，树无正文，嵌套顺序稳定，文档数量增长不触发逐条查询。
- [x] **P2.04 绑定目录端点** — 增 `B/internal/api/library/{router,types,handler,handler_http_test}.go`、`B/internal/api/common/knowledge.go`，改 `B/cmd/api.go`。注册 L01–L05，补 Security、Errors 和响应类型。**验收** 201/200/204、409、422、无 token 401、跨账户 404 与 OpenAPI 全覆盖。
- [x] **P2.05 标签事务** — 增 `B/internal/service/{tag,tag_test}.go`。实现仅使用调用方 tx 的标签解析、关联替换和孤立标签清理。**验收** 标签共享时一篇移除不影响另一篇，空数组清空，异常回滚后关联完整。
- [x] **P2.06 创建与详情** — 增 `B/internal/service/{document,document_test}.go`。L07 校验目录和可选 parentId，同步初始化 §2.4 字段并绑定标签。L08 映射完整 DTO。**验收** §3.3 示例往返一致，错误来源不产生文档，异账户详情 404。
- [x] **P2.07 更新与删除** — 补 `B/internal/service/{document,document_test}.go`。按 §2.3 做 L09/L10，仅替换可写字段，删除前解除子文档来源，清理关联。**验收** 两次同版本写只有一次成功，允许清空正文和移回根，删除父项保留子项及标签，失败整笔回滚。
- [x] **P2.08 全文筛选** — 增 `B/internal/service/{search,search_test}.go`。实现 L06 的括号条件、参数化匹配、标签交集、分页和 Unicode 片段。**验收** “响应式”、Java、C#、单字、% 和 _ 命中正确，正文命中不跨账户，跨页不重，记录 1000 篇检索耗时。
- [x] **P2.09 文档路由** — 补 `B/internal/api/library/{types,router,handler_http_test}.go`，增 `B/internal/api/library/document.go`。接 L06–L10，声明内容上限、必填可空字段和所有状态。**验收** HTTP 创建→读→改→检索→删全链通过，缺必填键与 null 区分，OpenAPI 不暴露模型内部字段。
- [x] **P2.10 Markdown 下载** — 增 `B/internal/service/{export,export_test}.go`、`B/internal/api/library/export.go`，补 `B/internal/api/library/{router,types,handler_http_test}.go`。按 §3.4 接 L11 原文下载。**验收** 中文标题、路径字符及 CRLF 安全处理，下载正文逐字节相同，乙无法导出甲。
- [x] **P2.11 客户端契约** — 增 `S/lib/api/{library-types,methods/library,methods/library.test}.ts`，补 `S/lib/api/transport.ts`。按 §3.2 定义 DTO，L01–L10 用原 Alova，L11 走 Blob，禁读缓存。**验收** 逐条检查路径、参数编码、删除无 body、Bearer、204 及 409 detail。
- [x] **P2.12 Mock 目录和文档** — 增 `S/lib/api/mock/{library,library.test}.ts`，改 `S/lib/api/mock/index.ts`、`S/lib/api/transport.ts`。定义可变内存夹具，记录版本与关联，导出提供真实 Blob 形状。**验收** 关闭网络后 Mock 仍可增删改查，版本冲突、非空删除和未授权状态可复现。
- [x] **P2.13 目录树与选中状态** — 增 `S/store/{library-store,library-store.test}.ts`、`S/components/library/{folder-tree,folder-tree.test}.tsx`，改 `S/components/layout/app-sidebar.tsx`。按 id 建 Map 分组，展开当前路径，根级文档可见，键盘可展开与导航。**验收** 展开前端/Vue 后选中正确。重载新树不丢有效展开项，切号清空。
- [x] **P2.14 目录表单** — 增 `S/components/library/{folder-dialog,folder-dialog.test}.tsx`，补 `S/components/library/folder-tree.tsx`。新建、改名、选父、改序号、确认删除，禁选自身和后代。**验收** 409/422 留表单且有提示，成功刷新树，焦点回触发按钮。
- [x] **P2.15 阅读路由** — 按 §1.3 P2 修改 `F/{package.json,pnpm-lock.yaml}`。增 `S/pages/{document,document.test}.tsx`、`S/store/workspace-store.ts`、`S/components/markdown/{document-canvas,preview,preview.test}.tsx`，改 `S/main.tsx`。L08 按 ID 载入，GFM 安全预览。**验收** 直达与刷新均无编辑器，表格正常，HTML 不执行，快速切页旧结果不覆盖。
- [x] **P2.16 文档操作** — 增 `S/components/library/{document-toolbar,document-dialog,document-dialog.test}.tsx`，改 `S/pages/{home,document}.tsx`。提供创建、初始正文、改名、标签多选/新建、移动、删除确认和 md 下载，删除后回首页。**验收** 空库可从界面完成 CRUD，保存新版本才关闭，冲突保留输入，下载可离线打开。
- [x] **P2.17 检索与首页** — 增 `S/pages/{search,search.test}.tsx`、`S/components/library/{search-box,search-box.test}.tsx`，改 `S/{main,pages/home,components/layout/layout}.tsx` 及 `S/components/layout/navigation.ts`。全局搜索、过滤分页、最近更新、返回保留筛选。**验收** Ctrl/Cmd+K 可聚焦，C# 编码正确，较慢旧响应被忽略，无结果和故障可区分。
- [x] **P2.18 阶段门** — 核验 `B/internal/api/library/handler_http_test.go`、`S/pages/{home,document,search}.tsx`，执行 §5.0。创建“前端/Vue”“后端/Java”“C#”“通用”及带双标签文档，重启后搜索、阅读、移动和导出。**验收** L01–L11 均通过 Mock 与实连，乙看不到甲的计数、正文或附件，默认始终阅读。

<a id="p3"></a>

### Phase 3 · 分栏实时编辑、重点提取、代码图表与图片

**入口**　P2 已通过。读取 §3.4、§4.3–4.5。**交付**　同一 Markdown 在阅读、编辑、速览和备份间一致，M01/M02 与 ZIP 可用。

- [x] **P3.01 编辑依赖** — 按 §1.3 P3 更新 `F/{package.json,pnpm-lock.yaml}`。增 `S/lib/markdown/{parse,parse.test}.ts`，集中创建 GFM 解析器并保留位置信息。**验收** §4.4 夹具解析为标题、段落、引用、围栏和行内代码，源码偏移可反查原串。
- [x] **P3.02 编辑器与模式** — 增 `S/components/markdown/{source-editor,document-canvas.test}.tsx`、`S/hooks/use-document-shortcuts.ts`，补 `S/components/markdown/document-canvas.tsx`、`S/components/library/{document-toolbar,document-dialog}.tsx`、`S/store/workspace-store.ts`。改为受控 Textarea，移除已有文档对话框的第二份正文，保留新建初稿。**验收** 按钮和 Ctrl/Cmd+E 同效，中文合成和弹窗不误触，刷新回阅读，分栏右侧随输入更新。
- [x] **P3.03 保存队列** — 增 `S/hooks/{use-autosave,use-autosave.test}.ts`，补 `S/store/workspace-store.ts`、`S/pages/document.tsx`。按 §4.3 实现 800ms 防抖、单在途、快照合并、手动 flush。**验收** 假计时器 799ms 零请求，800ms 一次。在途再改两次，只续发一次最新内容且版本递增，网络失败仍能复制草稿。
- [x] **P3.04 冲突与离开保护** — 增 `S/components/markdown/{conflict-dialog,conflict-dialog.test}.tsx`、`S/hooks/use-unsaved-guard.ts`，改 `S/pages/{document,document.test}.tsx`、`S/components/layout/session-guard.tsx`。接 409 比较、手动合并、路由阻塞、卸载提醒、认证失效保护。**验收** 两标签同时编辑不静默覆盖。保存失败切页可取消，切号无旧稿泄漏。
- [x] **P3.05 同步滚动** — 增 `S/hooks/{use-sync-scroll,use-sync-scroll.test}.ts`，补 `S/components/markdown/{source-editor,document-canvas,preview}.tsx`。按 §4.3 双向映射、帧锁、resize 及清理监听。**验收** 两侧分别拖至 0%、50%、100%，稳定后相对误差 ≤5 个百分点。短文、图表加载、卸载无抖动。
- [x] **P3.06 标注解析** — 增 `S/lib/markdown/{annotations,annotations.test}.ts`，补 `S/lib/markdown/parse.ts`。实现 §4.4 高亮、四类 Callout、文本与位置索引，输出可供渲染和速览复用的结果。**验收** 夹具恰好 5 项，重复文句 ID 不同，转义、空标记、围栏、嵌套、不闭合与跨行均有反例。
- [x] **P3.07 本文重点速览** — 增 `S/components/markdown/{highlights-panel,highlights-panel.test}.tsx`、`S/components/layout/study-drawer.tsx`，改 `S/components/markdown/preview.tsx`、`S/pages/document.tsx`、`S/components/library/document-toolbar.tsx`。渲染 mark/aside，抽屉按类型筛选并双向定位。**验收** 未保存新增重点立即出现，删除后不留旧锚点，空态示例可用，点击第 2 处同名标注定位正确。
- [x] **P3.08 高亮与复制** — 增 `S/lib/markdown/highlighter.ts`、`S/components/markdown/{code-block,code-block.test}.tsx`，改 `S/components/markdown/preview.tsx`。缓存高亮器、白名单懒加载语言、复制原串。**验收** Vue、JS、TS、Go、Java、C#、SQL 分别有高亮，未知语言仍可复制，剪贴板拒绝时显示手动复制说明。
- [x] **P3.09 Mermaid** — 增 `S/components/markdown/{mermaid-block,mermaid-block.test}.tsx`，改 `S/components/markdown/code-block.tsx`。按 §4.4 隔离渲染、取消过期绘制、展示语法错误和复制入口。**验收** 同页两张流程图和一张时序图互不串图，错误图不影响阅读，恶意指令无脚本、无外部请求。
- [x] **P3.10 本地图片存储** — 增 `B/internal/service/{asset,asset_test}.go`，补 `B/internal/service/{document,document_test}.go` 与 `B/cmd/main.go`。按 §3.4 实现校验、写盘、元数据、查找、删除及孤儿清理。**验收** 临时目录模拟写满、数据库失败、伪扩展名、坏图片、路径输入、跨用户读取，失败无越界写入和新悬挂记录。
- [x] **P3.11 媒体 API** — 增 `B/internal/api/media/{router,types,handler,handler_http_test}.go`，改 `B/cmd/api.go`。接 M01/M02，校验实际 multipart 数量，返回相对 URL、正确媒体类型和私有缓存头。**验收** 真实文件上传→读取字节一致，超限 413、SVG 415、坏图 422、未登录 401、其他账户 404。OpenAPI 描述文件与二进制。
- [x] **P3.12 图片请求层** — 增 `S/lib/api/{methods/media,methods/media.test,mock/media}.ts`，补 `S/lib/api/transport.ts`。用 FormData 上传，浏览器自动生成 boundary，按同源规范 URL 读取 Blob。**验收** 真实和 Mock 状态一致，恶意外部地址不携带 token，出错显示 Problem。
- [x] **P3.13 粘贴和预览** — 增 `S/hooks/{use-image-paste,use-image-paste.test}.ts`、`S/components/markdown/{protected-image,protected-image.test}.tsx`，补 `S/components/markdown/{source-editor,preview}.tsx`。按剪贴板顺序上传，记录锚点，无图片放行普通粘贴，卸载取消并释放 Object URL。**验收** 连粘两图顺序正确，失败可重试、无永久占位，切文档不串图，刷新后用新 token 可读。
- [x] **P3.14 离线包** — 按 §1.3 修改 `B/{go.mod,go.sum}`。增 `B/internal/service/{export_zip,export_zip_test}.go`，改 `B/internal/api/library/{export,types,router,handler_http_test}.go`。用 goldmark 定位本篇受管图片，构造 §3.4 ZIP，文件名只用固定文本和 UUID。**验收** 解压断网能读图，代码块内同样 URL 不变，损坏附件时 409，无路径穿越、无凭据、无临时残留。
- [x] **P3.15 下载菜单** — 补 `S/lib/api/{methods/library,mock/library}.ts`、`S/components/library/document-toolbar.tsx` 和 `S/pages/document.test.tsx`。增加原文与离线包选择，保存成功后下载，标明 md 不含二进制附件。**验收** 脏稿导出的字节为刚保存版本，保存失败不会误下载旧版，Blob URL 已释放。
- [x] **P3.16 阶段门** — 核验 `S/pages/document.tsx`、`B/internal/api/media/handler_http_test.go`、`B/internal/service/export_zip_test.go`。执行 §5.0 并实测 §4.4 样文、长代码、粘图、断网编辑恢复、双标签冲突、重启和离线导出。**验收** 阅读与编辑一致，五条重点可定位，保存失败无静默丢失，无 AI 服务也能全流程工作。

<a id="p4"></a>

### Phase 4 · Go AI 代理、伴学抽屉、整理入库与发散草稿

**入口**　P3 已通过。读取 §1.4、§3.5、§4.2–4.4。**交付**　A01–A07，使用本地可控假上游覆盖安全和中断流程，真实模型验证单独记录。

- [x] **P4.01 凭据加解密** — 增 `B/internal/service/{ai_cipher,ai_cipher_test}.go`。按 §3.5 解析主密钥、封装和打开密文，错误分类但不打印输入。**验收** 相同 Key 两次密文不同，篡改、错用户、错基址、错主密钥均无法解密，空配置不 panic。
- [x] **P4.02 端点校验** — 增 `B/internal/service/{ai_endpoint,ai_endpoint_test}.go`。精确白名单与 HTTPS 基址校验，限制解析、拨号、重定向和代理。**验收** 允许配置的兼容路径，不允许伪前缀、带凭证、私有地址、解析结果变更或跳转，测试不触达外网。
- [x] **P4.03 设置服务** — 增 `B/internal/service/{ai_settings,ai_settings_test}.go`。实现 A01 默认值、A02 三个 keyAction、首次唯一写入与版本 CAS。**验收** 新建、只换模型、切换基址、清除、并发冲突全部有断言，数据库不含明文，GET 不含 Key。
- [x] **P4.04 设置路由** — 增 `B/internal/api/assistant/{router,types,handler,handler_http_test}.go`，改 `B/cmd/api.go`。接 A01/A02，显式配置输入保密和错误脱敏，禁缓存。**验收** 读取默认与回读状态正确，非法 API Key 不出现在日志、Problem、OpenAPI 示例中，两个账户完全隔离。
- [x] **P4.05 上游 HTTP 客户端** — 增 `B/internal/service/{ai_client,ai_client_test}.go`。注入 http.Client/Transport 和时钟，按 §3.5 组装路径、请求、超时、字节预算、账户并发和错误映射。**验收** 假上游 401→502、429→429、超时→504，取消后可立即重试，未把本地 JWT 发往提供方。
- [x] **P4.06 文档上下文** — 增 `B/internal/service/{ai_context,ai_context_test}.go`。先验证 owner、版本和选区，构造四类请求的 messages 与预算。**验收** 选区模式请求体没有全文其他段落或历史，空选区和假选区 422，文档过长不自动截断，过期版本 409 不调用模型。
- [x] **P4.07 轮次存储** — 增 `B/internal/service/{chat_history,chat_history_test}.go`。实现 A03 整轮分页、成功成对插入、重复 turnId 和文档归属校验。**验收** 插入第二行失败时第一行回滚，重复轮次不增加记录，翻页不拆问答，删除文档时历史级联。
- [x] **P4.08 上游流解码** — 增 `B/internal/service/{ai_stream,ai_stream_test}.go`。实现分块读取、提取文本、完成条件、空闲超时及取消。**验收** 中文 UTF-8 切在字节中间、CRLF、多帧同块、空 role、usage、异常 JSON、EOF、超限和正常 DONE 均覆盖。
- [x] **P4.09 下游 Huma 流** — 增 `B/internal/api/assistant/{chat,chat_http_test}.go`，补 `B/internal/api/assistant/{types,router}.go`。注册 A03/A04，先校验后挂 writer，串行 meta/delta/心跳/done/error，写成功轮次。**验收** 首帧前错误返回 Problem，首帧后故障仅 error，断连停止上游，done 的 ID 可在历史查到，OpenAPI 只声明实际媒体类型。
- [x] **P4.10 非流生成** — 增 `B/internal/service/{ai_generate,ai_generate_test}.go`、`B/internal/api/assistant/generate.go`，补 `B/internal/api/assistant/{types,router,handler_http_test}.go`。接 A05–A07 并逐项检查结构、长度和标题。**验收** 非本篇轮次不可整理，2/6 条或重复推荐报 502，三个操作执行前后文档数与源版本不变。
- [x] **P4.11 代理实流** — 改 `F/nginx/default.conf.template`，只读 `F/vite.config.ts`，增 `B/cmd/stream_test.go`。在测试进程中允许通过注入假 Transport 启动限时联调服务，仅监听回环地址，端口由测试指定，Vite 临时指向该端口。使用真实 TCP listener 与延迟分段上游验证 §1.4，检查预检、代理头、断开与超时释放。**验收** 经直连和 Vite 首段先到，Nginx 可运行时验证同一时序与上传尺寸。不得只用收集完整响应的 app.Test 判流式成功。
- [x] **P4.12 普通 AI 方法与 Mock** — 增 `S/lib/api/{assistant-types,methods/assistant,mock/assistant,methods/assistant.test}.ts`，补 `S/lib/api/mock/index.ts`。接 A01–A03、A05–A07，Mock 只保留 hasApiKey 标记。**验收** 配置写入无回显，推荐、草稿和错误路径形状匹配，Mock 全程零网络。
- [x] **P4.13 SSE 客户端** — 按 §1.3 P4 更新 `F/{package.json,pnpm-lock.yaml}`。增 `S/lib/api/{chat-stream,chat-stream.test,mock/chat-stream}.ts`，复用 transport。实现 A04 分帧、校验、取消、历史对账。**验收** 随机分片和心跳不污染答案，JSON 401 走会话，错误终帧不当成功，无终帧查历史，abort 不重发。
- [x] **P4.14 设置弹窗** — 增 `S/components/assistant/{settings-dialog,settings-dialog.test}.tsx`，改 `S/components/layout/layout.tsx`。接 panel 参数、白名单输入、密码框、模型名、已配置状态、清除确认和关闭清理。**验收** 保存重开看不到原 Key，换域必换 Key，缺主密钥时有可操作说明，焦点还原。
- [x] **P4.15 选区与会话状态** — 增 `S/hooks/{use-study-selection,use-study-selection.test,use-chat-stream}.ts`、`S/store/{assistant-store,assistant-store.test}.ts`，补 `S/pages/document.tsx`。按 §4.3 捕获光标和选区、flush、锁定版本、取消与切页隔离。**验收** 选区文字唯一时只发送选区，不能映射时必须重新选择，保存失败不发 AI，旧流不会写入下一篇。
- [x] **P4.16 伴学对话** — 增 `S/components/assistant/{chat-panel,chat-panel.test}.tsx`，改 `S/components/layout/study-drawer.tsx`、`S/components/library/document-toolbar.tsx`。提供历史分页、上下文标签、授权提示、发送、停止、重试和中断提示。**验收** 当前文档默认上下文，逐帧可见，重开只有完整轮次，关闭后无后台残留，提供方 401 不退出本站。
- [x] **P4.17 整理插入** — 增 `S/lib/markdown/{insert,insert.test}.ts`、`S/components/assistant/{note-preview,note-preview.test}.tsx`，改 `S/components/assistant/chat-panel.tsx`。选轮次 A05，预览、追加或指定位置、确认后单次走 P3 保存。**验收** 取消无 PUT，光标前后原文逐字不变，emoji 偏移正常，双击和重试不重复插入，版本变化要求重新确认。
- [x] **P4.18 发散草稿** — 增 `S/components/assistant/{recommendations,recommendations.test}.tsx`，补 `S/components/assistant/chat-panel.tsx`、`S/components/library/document-dialog.tsx`。A06 列理由，点击 A07 生成可编辑草稿，确认走 L07 并刷新目录。**验收** 3–5 个候选，取消不留空文档，成功仅建一篇带 parentId 的文档，来源不变，关 Mock 后重开仍在。
- [x] **P4.19 阶段门** — 核验 `B/cmd/stream_test.go`、`B/internal/api/assistant/chat_http_test.go`、`S/components/assistant/chat-panel.tsx`，执行 §5.0 和 `go test -race ./internal/service/... ./internal/api/assistant/...`（在 backend 下）。**验收** 假上游跑通配置→提问→停止→重新提问→整理→插入→发散，检索日志与响应无敏感哨兵。没有获准可用的真实模型配置时明确记录未验证厂商兼容性。

<a id="p5"></a>

### Phase 5 · 复习仪表盘、双链发散与 Liquid Glass 精修

**入口**　P4 已通过。读取 §2.3–2.4、§3.3 L12、§3.6、§4.4–4.5。**交付**　R01–R04、L12 和完整学习闭环。即使 AI 未配置，其他能力均可用。

- [x] **P5.01 排期纯函数** — 增 `B/internal/service/{schedule,schedule_test}.go`。输入时刻、Location 和当前 step，计算今日边界、ReviewDay、间隔、下一日期和 step。**验收** §2.4 日期表、延迟复习、跨月、跨年、时区边界、末档循环及非法 step 各有断言。
- [x] **P5.02 队列与历史** — 增 `B/internal/service/{review_query,review_query_test}.go`。R01 取所有到期、逾期和 count，R04 按文档分页。**验收** UTC 上界前一秒算入、等于上界不算。total 与 overdueCount 不受分页影响，跨账户无记录。
- [x] **P5.03 掌握度与完成事务** — 增 `B/internal/service/{review,review_test}.go`。实现 R02/R03，状态白名单、条件写和日志事务，使用同一注入时钟。**验收** 并发提交同一复习最多成功一次，同日一行日志，回滚不改变 nextReviewAt，改状态不算完成，内容 version 与 updated_at 不变。
- [x] **P5.04 复习路由** — 增 `B/internal/api/study/{types,router,handler,handler_http_test}.go`，改 `B/cmd/api.go`。绑定 R01–R04、Security 及成功错误。**验收** §3.6 样例可复现，非法枚举 422，未到期与重复完成 409，OpenAPI 包含四个 operationId。
- [x] **P5.05 复习请求与状态** — 增 `S/lib/api/{study-types,methods/study,mock/study,methods/study.test}.ts`、`S/store/{review-store,review-store.test}.ts`，改 `S/lib/api/mock/index.ts`。按 §4.2 处理到期刷新、分页、并发 pending 和版本合并。**验收** 假时钟跨日重载，末页空回退，失败卡片不消失，保存正文不会回退更新后的自评。
- [x] **P5.06 复习首页** — 增 `S/components/review/{due-list,review-card,review-card.test}.tsx`，改 `S/pages/home.tsx`。显示今日总数、逾期标识、状态、上次时间、进入阅读和完成按钮，保留最近文档。**验收** 0 条有空态，超一页能翻页，点标题进入纯预览，成功才移卡并显示下一次日期，快速双击只发一次。
- [x] **P5.07 文内复习** — 增 `S/components/review/{mastery-control,mastery-control.test,review-history}.tsx`，改 `S/pages/document.tsx`、`S/components/library/document-toolbar.tsx`。分开状态选择与完成动作，文内可看历史和重点。**验收** 三种状态刷新保留，完成时间和首页一致，未来日期禁完成，编辑时复习不重置源码。
- [x] **P5.08 提取出链** — 增 `B/internal/service/{wiki_parse,wiki_parse_test}.go`，复用 P3 的 goldmark 与 GFM。按 §2.3 遍历文本与源码范围，解析 title/id 两类键。**验收** 中文标题、同名重复、转义括号、引用里的段落、独立代码、链接文字、图片、残缺语法和 CRLF 有确定预期。
- [x] **P5.09 写时索引和旧文回填** — 增 `B/internal/service/{link_index,link_index_test}.go`，改 `B/internal/service/{document,document_test}.go`、`B/cmd/main.go`。L07/L09 同事务替换出链，启动时分批回填 P2–P4 旧文，比较键与 label，仅差异时写。**验收** 重启两次结果相同，旧笔记可跳转，失败回滚正文与索引，删除来源不留出链。
- [x] **P5.10 关联查询** — 增 `B/internal/service/{relations,relations_test}.go`。按 owner 批量取父子、候选、反链，避免逐个链接查库。**验收** 从 missing→resolved→ambiguous→resolved 变化正确。标题改名后 ID 链仍有效，同名不误产生反链，无自反反链或跨用户数据。
- [x] **P5.11 L12 端到端契约** — 增 `B/internal/api/library/relations.go`，补 `B/internal/api/library/{router,types,handler_http_test}.go`、`S/lib/api/{library-types,methods/library,mock/library,methods/library.test}.ts`。接入 Relations 及 Mock。**验收** 空数组、null 父项、歧义候选和权限错误均一致，OpenAPI 中可查 L12。
- [x] **P5.12 前端双链语法** — 增 `S/lib/markdown/{wiki,wiki.test}.ts`、`S/components/markdown/{wiki-link,wiki-link.test}.tsx`，改 `S/components/markdown/preview.tsx`。与 P5.08 使用逐字相同的样本，接导航、同名选择、ID 固定和缺失新建。**验收** 样本键一致，代码和转义不触发，未存稿先保存再跳转，取消选择不改原文。
- [x] **P5.13 关联面板及手动发散** — 增 `S/components/library/{relations-panel,relations-panel.test}.tsx`，补 `S/components/library/{document-toolbar,document-dialog}.tsx`、`S/components/layout/study-drawer.tsx`。展示来源、子文档、出链、反链。两种模式均能一键开启子文档创建，成功后刷新 L01/L12。**验收** 手动和 AI 草稿来源一致，删除父文档后子文档仍能读取，目标删除显示失效提示。
- [x] **P5.14 单一玻璃封装** — 按 §1.3 P5 更新 `F/{package.json,pnpm-lock.yaml}`。增 `S/components/layout/{glass-surface,glass-surface.test}.tsx`，补 `S/index.css`。封装 §1.3 默认导入，设置 variant 为 sidebar/toolbar/drawer/dialog/review，提供静态背景和错误降级，独立背景层测量尺寸。**验收** TS 构建通过，内容始终可聚焦、滚动、点击，切换动效不卸载表单或编辑器。
- [x] **P5.15 接入五处容器** — 改 `S/components/layout/{app-sidebar,study-drawer}.tsx`、`S/components/library/document-toolbar.tsx`、`S/components/assistant/settings-dialog.tsx`、`S/components/review/review-card.tsx`。只给五种容器应用 GlassSurface，列表限制动态实例。**验收** 五处可观察，Markdown、代码、Mermaid、源码均无折射，Tabs/Sheet/Dialog 原语义与焦点陷阱完整。
- [x] **P5.16 响应式和无障碍** — 改 `S/components/layout/{layout,app-sidebar.test}.tsx`、`S/components/markdown/{document-canvas,document-canvas.test}.tsx`、`S/components/assistant/settings-dialog.tsx`、`S/index.css`。落实 §4.5 尺寸、动态效果开关、明暗主题、键盘与屏幕阅读提示。**验收** 390/768/1280/1440px 均无整页横向溢出，200% 缩放仍能保存，低动效与强制颜色可操作，旧示例通过。
- [x] **P5.17 全契约回归** — 补 `B/cmd/api_test.go`、`S/lib/api/contract.test.ts`。枚举 §3 的全部业务 Method、Path、operationId、状态、Bearer、媒体类型、错误形状，加入特殊传输与 Mock 不外连断言。**验收** 原四项与 25 项新增操作均可定位，允许 GET/POST 共用路径。文档发现地址单独验证，不计入业务操作数。
- [x] **P5.18 最终阶段门** — 只读核验 `B/cmd/{api_test,stream_test}.go`、`S/lib/api/contract.test.ts`、`S/pages/{home,document,search}.tsx`。跑 §5.0 和 §5.1，复测 P1–P4 的阶段门。**验收** 每行有证据或明确未验证原因，业务库、密钥、日志、上传和本地配置均未纳入版本控制。无高优先级数据丢失、越权、死循环或阅读阻断问题。

### 5.1 最终验收矩阵

| 场景 | 操作与预期证据 | 负责项 |
| --- | --- | --- |
| 空库、升级、重启 | 两次迁移，原用户可登录，旧笔记回填后无重复链接。保存后重启前后比对正文和 version | P1.07、P5.09 |
| 账户隔离 | 甲创建文档、图、聊天、复习和设置，乙直接访问各 ID 均 404，列表与搜索无甲数据。无 token 401 | P1.08、P5.17 |
| 树与检索 | 三层分类、同名标题、组合标签、C# 与中文正文，检查 total 和 snippet。移动目录不成环 | P2.02、P2.08 |
| 阅读编辑 | 打开、刷新、复习跳入均阅读。快捷键切换，长文滚动，两标签竞争写入与断网恢复不丢字 | P3.02–05 |
| 重点与渲染 | §4.4 五条重点逐条定位，七种语言复制正确，Mermaid 异常隔离，HTML 不执行 | P3.06–09 |
| 图片和备份 | 粘贴后刷新，跨账户读取失败。md 原文一致，ZIP 离线可看图，无用户隐私元数据混入 | P3.10–15 |
| 代理和流 | 延迟上游首段早于次段。断流不生成整轮，取消及时释放名额，日志无 Key | P4.01–13 |
| 问答沉淀 | 选区不发送全文，整理取消不写库，两种确认位置均只写一次，推荐草稿确认后有来源 | P4.14–18 |
| 排期 | §2.4 日期序列、跨日、同日并发、掌握度独立、逾期计数均核对数据库日志 | P5.01–07 |
| 双链 | 重名选择、稳定 ID、未解析新建、改名和删除、反向跳转，普通代码示例零误链 | P5.08–13 |
| 液态玻璃 | 五个容器、明暗、缩放、键盘、窄屏、降级。至少分别记录 Chromium 与 Safari 或 Firefox 的实际表现 | P5.14–16 |

<a id="verified"></a>

### 5.2 最终验收记录 · 2026-12-17

本地验证环境为 macOS arm64、Go 1.26.5、Node 26.5.0、pnpm 11.17.0。使用临时 SQLite 文件和测试账户，业务服务默认按 Asia/Shanghai 排期。阶段检查共 86 项，按 P1 至 P5 分别为 15、18、16、19、18 项。

| 范围 | 观察结果 | 可复查入口 |
| --- | --- | --- |
| P1 工程与会话 | 空库迁移、重复启动、旧账户登录、无令牌 401、跨账户 404 通过。真实服务重启后 SQLite 外键检查为空。原 4 个操作及新增 25 个操作均能在 OpenAPI 定位。 | `backend/pkg/db/synapse_migrate_test.go`、`backend/cmd/api_test.go` |
| P2 分类和检索 | 实际创建三层目录与两标签文档，通过 C# 和组合标签找到唯一目标，另一账户结果为 0。目录环、版本冲突、字面通配符由服务测试覆盖。内存 SQLite 1001 条短文档查询一次约 1.29 ms，不能外推为磁盘性能。 | `backend/internal/service/{folder,search,document}_test.go` |
| P3 读写 | 浏览器实测默认阅读、编辑切换、防抖保存、断网恢复、双标签页写冲突、滚动起点/中点/终点。五条重点可提取。双链同段的前后高亮增加回归用例。 | `frontend/src/hooks/use-autosave.test.ts`、`frontend/src/components/markdown/wiki-link.test.tsx` |
| P3 渲染 | Chromium 中 Vue、JS、TS、Go、Java、C#、SQL 的复制参数逐字匹配，测试替身截取剪贴板写入。三张有效图、非法图降级及 HTML 隔离均检查。修正 Mermaid 默认错误图残留，复测临时节点为 0。 | `frontend/src/components/markdown/mermaid-block.test.tsx` |
| P3 附件与备份 | 粘图后重启，旧文档仍为 version 4，PNG 可读，另一账户读取 404。Markdown 与正文逐字一致，含图 ZIP 可下载。离线包测试检查相对路径和原文不变。 | `backend/internal/api/media/handler_http_test.go`、`backend/internal/service/export_zip_test.go` |
| P4 流式传输 | 假上游延迟 1 秒。一次实测直连首段、次段、终帧分别为 1.85、1002.94、1005.45 ms，Vite 为 2.97、1004.52、1006.98 ms。预检、断连取消、超时释放、终帧对账和日志哨兵检查通过。 | `backend/cmd/stream_test.go`、`frontend/src/lib/api/chat-stream.test.ts` |
| P4 伴学沉淀 | 真实前后端配合注入式模拟模型完成设置、停止、重问、整理、追加与创建子文档。历史仅保留完整轮次。复测选区提问、取消不写、在 emoji 后插入，原文前后均保留。服务测试检查选区不含全文和历史。 | `backend/internal/service/ai_context_test.go`、`frontend/src/components/assistant/` |
| P5 排期 | 上海固定时钟、跨年与延迟完成、同日并发和回滚通过。真实请求依次切换三种状态再完成，重复提交 409，重启后日志 1 条，reviewVersion 为 5，正文 version 仍为 1，更新时间未改变。 | `backend/internal/service/{schedule,review_query,review}_test.go` |
| P5 双链 | 同一夹具验证前后端解析。回填幂等、同名歧义、重命名、目标删除、稳定 ID、跨账户反链均有测试。浏览器从缺失双链新建子文档后，来源和反链均可见。 | `backend/internal/service/{wiki_parse,link_index,relations}_test.go`、`frontend/src/lib/markdown/wiki.test.ts` |
| P5 视觉 | Chromium 151 与 Playwright WebKit 26.5 实测 390、640、768、1280、1440 CSS px，整页无横向溢出，均可保存。检查五处玻璃背景、主题切换、Esc、低动效与强制颜色降级、复习后禁用完成。Chromium 额外检查 CSS zoom 200% 和焦点返回。 | `frontend/src/components/layout/glass-surface.test.tsx`、`frontend/src/components/markdown/document-canvas.test.tsx` |

**最终命令结果**

- `backend/` 下 `go test -count=1 ./...`、`go test -race ./internal/service/... ./internal/api/assistant/... ./internal/api/study/... ./cmd`、`go vet ./...`、`go build -o /tmp/synapse-verify ./cmd` 均通过。
- `frontend/` 下 `pnpm install --frozen-lockfile`、`pnpm lint`、`pnpm format:check`、`pnpm test:run`、`pnpm build` 通过。Vitest 共 47 个文件、65 个用例。Vite 报部分分块超过 500 kB，其中一个约 663 kB，图表相关依赖按需加载。
- 根仓库及前后端目录 `git diff --check` 通过。首次提交前文件仍未跟踪，另用 `git check-ignore` 和未忽略文件清单确认本地覆盖、数据库、附件与日志未进入提交候选。模板 Git 元数据备份位于根仓库自身的 `.git/starter-backups/`。

**环境限制**

- 本地生成独立的 JWT 密钥与 AI 加密主密钥，仅存于忽略的 `backend/config/config.local.yaml`。后端确认 encryptionReady 为真。未提供真实供应商凭据，未验证各厂商兼容性、计费或限额。应妥善保留本地加密主密钥，否则已保存的模型凭据需重新录入。
- 未安装 Nginx，Docker 守护进程未运行。仅核对代理模板，未实测 Nginx 流时序和上传限制。
- Safari 未开启远程自动化，Firefox 测试进程受 macOS 沙箱限制未能启动。未改系统安全设置。WebKit 验证不能代替 Safari 或 Firefox 成品浏览器验收。
