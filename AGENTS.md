# AgentMesh-CreatorCut contribution rules

This is the public CreatorCut execution product. It is independent of
`AgentMesh360-Client`.

- Keep Director policy, prompts, evals, private signing keys, Core service
  credentials, and credit arbitration out of this repository.
- Keep user media, proxies, transcripts, project files, and local absolute paths
  on the user's machine unless a user explicitly inspects and consents to a
  DirectorContext upload.
- Public operations must be declarative, revision-bound, capability-gated,
  previewable, and reversible.
- Chinese, English, and mixed-language transcripts are first-class M1 inputs.
- Interactive cards are a protocol capability, not a Studio-only UI feature;
  every card must have a semantically equivalent text fallback.
- Do not advertise a CLI, MCP server, installer, remote release, or production
  Director until it exists and has been verified in this repository.
- Node 24 and pnpm 10 are the supported development baseline.
- Update `docs/DEVELOPMENT-STATUS.md` and `docs/test-cases/test-cases.md` with
  implementation and verification changes.

## 项目开发与发布公约

1. 从原项目目录核对工作区、远端、工作树和开放的 PR。每轮从最新的 `main` 开始，按需建立短期分支和临时工作树，登记任务和退出条件。不得覆盖他人改动。
2. 临时工作树仅用于开发和测试。验收通过后合回 `main`，同步 GitHub，逐字核对本地与远端提交号。合并冲突或核对失败时停止发版。官网四语内容、Web 的 `/app/` 和旧链接、回调均须保留。
3. 正式包必须来自已经同步的干净主线。执行公约 §9.4 的出包前检查，从同一确定的主线提交构建并核对实际包。禁止从功能分支、临时工作树或混拼目录直接出正式包。未经授权不得上线。
4. 发布后回读版本，登记提交号、摘要、回执和回退依据。随即清理本轮不再需要的工作树、本地和远端分支、临时服务及构建缓存，回读并汇报。保留未保存工作、在用任务、签名、发布包及独有证据。下一轮重新从更新后的 `main` 开始。
