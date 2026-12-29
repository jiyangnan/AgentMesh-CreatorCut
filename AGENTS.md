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

### 9.4 Release preflight and artifact verification

Before pushing, check local Git hooks, CI, branch rules, and external deployment
triggers. Record the task, baseline SHA, owner, and acceptance and exit criteria
in the existing task record or PR. Release authorization applies separately
from review and merge.

After acceptance, pin the full SHA produced by the preflight for every
component. Use the documented toolchain and lockfiles where present and use
fresh build outputs. Recheck the source commit and tracked inputs, and compare
the digest of the accepted artifact with the exact file selected for
publication. If signing or platform processing changes the bytes, record the two
digests and verify the resulting artifact separately. When a check fails, stop
and put any source fix through `main` before building. Publish only with
explicit authorization and retain the last verified release for rollback.

During cleanup, check branch ownership, open PRs, attached worktrees, ignored
outputs, active and scheduled tasks, and deployment dependencies. Confirm
ordinary merges with ancestry. For a squash, cherry-pick, or conflict
resolution, verify the patch or file tree and the accepted result. Record
restorable full SHAs before removing anything. For an eligible remote
deletion, require the exact branch name and its verified current SHA and stop
if it moves. Keep shared, active, or uncertain items and record their exit
conditions. Read back the release receipt and Git references independently.

#### Preflight for a formal package

Run this block in a POSIX shell from the original repository root. Success
prints one full commit ID.

```sh
(
  set -eu

  stop() {
    printf 'Release preflight: %s\n' "$*" >&2
    exit 1
  }

  root=$(git rev-parse --show-toplevel) || stop 'open the original checkout'
  root=$(cd "$root" && pwd -P) || stop 'cannot resolve the repository root'
  test "$(pwd -P)" = "$root" || stop 'run from the repository root'
  git_dir=$(git rev-parse --path-format=absolute --git-dir) || stop 'cannot resolve Git directory'
  common_dir=$(git rev-parse --path-format=absolute --git-common-dir) || stop 'cannot resolve common Git directory'
  test "$git_dir" = "$common_dir" && test -d .git ||
    stop 'use the original checkout'

  require_clean_main() {
    branch=$(git symbolic-ref --quiet HEAD) || stop 'check out main'
    test "$branch" = refs/heads/main || stop 'check out main'
    for operation in MERGE_HEAD CHERRY_PICK_HEAD REVERT_HEAD rebase-apply rebase-merge sequencer BISECT_START; do
      marker=$(git rev-parse --git-path "$operation") || stop 'cannot check Git operation state'
      test ! -e "$marker" || stop "finish the Git operation ($operation)"
    done
    changes=$(git status --porcelain=v1 --untracked-files=all --ignore-submodules=none) ||
      stop 'cannot read worktree status'
    test -z "$changes" || stop 'main has tracked or untracked changes'
  }

  require_project_origin() {
    case "$1" in
      https://github.com/jiyangnan/AgentMesh-CreatorCut | https://github.com/jiyangnan/AgentMesh-CreatorCut.git | \
      git@github.com:jiyangnan/AgentMesh-CreatorCut | git@github.com:jiyangnan/AgentMesh-CreatorCut.git | \
      ssh://git@github.com/jiyangnan/AgentMesh-CreatorCut | ssh://git@github.com/jiyangnan/AgentMesh-CreatorCut.git) ;;
      *) stop 'origin must point to this project on GitHub' ;;
    esac
  }

  require_clean_main
  fetch_urls=$(git remote get-url --all origin) || stop 'cannot resolve origin fetch URL'
  push_urls=$(git remote get-url --push --all origin) || stop 'cannot resolve origin push URL'
  require_project_origin "$fetch_urls"
  require_project_origin "$push_urls"

  git fetch --no-tags origin refs/heads/main:refs/remotes/origin/main ||
    stop 'cannot fetch GitHub main'
  head=$(git rev-parse --verify 'HEAD^{commit}') || stop 'cannot resolve HEAD'
  tracking=$(git rev-parse --verify 'refs/remotes/origin/main^{commit}') ||
    stop 'cannot resolve origin/main'
  advertised=$(git ls-remote --exit-code origin refs/heads/main) ||
    stop 'cannot read live GitHub main'
  live=$(printf '%s\n' "$advertised" | awk '$2 == "refs/heads/main" { print $1 }')
  test "$head" = "$tracking" && test "$head" = "$live" ||
    stop "commit mismatch (HEAD=$head, origin/main=$tracking, GitHub main=$live)"

  require_clean_main
  current=$(git rev-parse --verify 'HEAD^{commit}') || stop 'cannot recheck HEAD'
  test "$head" = "$current" || stop 'HEAD moved during preflight'
  printf '%s\n' "$head"
)
```

#### Actual deliverables

For the client release, verify the intended version and commit against the
canonical `AgentMesh-CreatorCut-v<version>.tar`. Check its file inventory,
verify the archive against `SHA256SUMS`, and smoke-test the installer and
advertised CLI surfaces using that exact archive on the supported targets
for the release. The release tag and the CI checkout must resolve to the full
SHA accepted by the original checkout preflight. Validate website bundles with
`node scripts/validate-site.mjs <site-root>`.

For a website release, inspect the exact staged site bundle, run the
repository's site validation, and record its digest and source SHA. Verify the
localized entry pages, links and fallback behavior for the surfaces affected by
the release. Use the existing release owner for activation and readback.
