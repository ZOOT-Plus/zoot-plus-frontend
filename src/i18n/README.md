## 文案放在哪里

编辑 `messages/` 下的中英文对照 JSON，不要改 `generated/`。目录和文件名组成访问路径，`index.json` 的内容直接放在当前目录下：

- `messages/pages/recommendations.json` → `t.pages.recommendations`
- `messages/pages/index.json` 中的 `create` → `t.pages.create`
- `messages/components/account.json` → `t.components.account`
- `messages/index.json` 中的 `common` → `t.common`

小模块可以写在本层的 `index.json` 里；变大时把对应对象移到同名文件即可，不用改调用处。不要在两个位置重复定义同一个命名空间。

## 组件内使用

```tsx
const t = useTranslation().pages.recommendations

t.title
t.day_count({ count: 7 })
t.results({ count: 1 })
```

`useTranslation()` 会订阅切换后的译文。只用一个模块时先取该模块；需要多个模块时可直接解构，如 `const { common, pages } = useTranslation()`。

```json
{
  "title": { "cn": "干员养成推荐", "en": "Operator training" },
  "day_count": { "cn": "近 {{count}} 天", "en": "Last {{count}} days" },
  "results": {
    "cn": "{{count}} 名干员",
    "en": { "1": "1 operator", "other": "{{count}} operators" }
  }
}
```

- 普通文案是字符串。`{{name}}` 表示具名参数，两个语言的参数名必须一致，顺序和重复次数可以不同。
- 数值分支按 `count` 精确匹配数字（含 `-1`、`0`），不做语言学复数推断。未匹配或非数字时使用必填的 `other`。只要一侧有分支，两侧调用都需要 `count`。
- 要嵌入 React 节点，使用插值函数的 `.jsx()`。`{{map(PRTS.Map)}}` 将括号内的本地化文字交给同名回调；译文里的换行会转换为 `<br />`。

```tsx
const t = useTranslation().components.viewer.OperationViewer
t.coordinate_hint.jsx({ map: (label) => <a href="https://map.ark-nights.com/">{label}</a> })
```

## 组件外使用

- 事件、校验逻辑等执行时读取 `i18n.pages.create.publish`。它不订阅渲染，不要在模块顶层保存求值后的文案。
- 静态配置需要延迟取值时，保存 `const home = i18nDefer.links.home`，使用时调用 `home()`。切换语言后再调用会返回新译文，`String(home)` 仍为稳定的键路径。

## 生成与加载

`pnpm generate:i18n`、类型检查、Vite 启动和构建都会调用 `scripts/generate-translations.ts`。生成器先检查两种语言的键、参数和数值分支，再把模板编译为带类型的函数。开发时新增、修改或删除 JSON 都会触发重新生成。生成失败时按报错中的键路径修改源文件。

`essentials.json` 只放语言选择器、加载失败和错误边界所需的纯文本。它随应用入口加载，开发时修改它会刷新页面。其他文案支持热更新，按语言动态加载，不按业务模块增加请求。语言包就绪后再更新界面、组件外文案、文档语言和校验语言。
