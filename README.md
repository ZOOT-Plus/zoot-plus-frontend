# zoot-plus-frontend

ZOOT Plus 前端！

## 文档

- ~~后端接口文档~~ (暂无，请参考 [zoot-plus-client](https://github.com/ZOOT-Plus/zoot-plus-client-ts) 的 TS 类型，或者从后端 [Actions](https://github.com/ZOOT-Plus/ZootPlusBackend/actions/workflows/openapi.yml) 的 Artifacts 里下载最新的 OpenAPI 文档)
- 作业格式：[战斗流程协议](https://maa.plus/docs/zh-cn/protocol/copilot-schema.html)
- i18n：[i18n/README.md](src/i18n/README.md)

更新 zoot-plus-client 时，需要在 [Tags](https://github.com/ZOOT-Plus/zoot-plus-client-ts/tags) 中复制版本号，然后替换掉 `package.json` 中的 `zoot-plus-client` 版本号，再运行 `pnpm install` 安装依赖

## 开发流程

该仓库的主分支为 `dev`，线上分支为 `main`，代码合并到 `main` 后将会自动部署到线上

在自己的 fork 上开发完成后请提交 PR 到 `dev` 分支，由管理员合并

如果有该仓库的权限，可以直接在 `dev` 分支上开发，需要上线时提交 PR 到 `main` 分支，并等待其他成员的 review

## 环境变量

环境变量定义在 `.env` `.dev.development` 文件内

你可以创建 `.env.development.local` 文件来覆盖环境变量，优先级为 `.env.development.local` > `.env.development` > `.env`

## 命令

安装依赖

```bash
pnpm install
```

运行开发服务器

```bash
pnpm dev
```

本地构建

```bash
pnpm build
```

单元测试：`pnpm test`。排查用例间的状态干扰时，可用 `pnpm test --sequence.shuffle --sequence.seed=213` 打乱并复现执行顺序。

浏览器冒烟测试：先构建，再运行 `pnpm test:browser`。每种主题的桌面和触屏测试并行运行，使用独立的浏览器上下文和模拟数据，不连接线上 API。默认使用系统的 Chromium 或 Google Chrome；其他安装位置可通过 `CHROME_PATH` 指定可执行文件。

GitHub CI 并行运行「静态检查与单元测试」和「构建与浏览器测试」。[依赖安装步骤](.github/actions/setup-dependencies/action.yml) 优先复用与系统、架构、Node 版本及依赖配置匹配的 `node_modules`，未命中才恢复 pnpm store。两条路径都执行 `pnpm install --frozen-lockfile`。

Lint fix

```bash
pnpm lint:fix
```

## Join us!

QQ Group: 724540644
