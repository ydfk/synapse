#!/bin/sh
set -eu

if [ "$(go env CGO_ENABLED)" != "1" ]; then
  echo "[ERROR] gorm.io/driver/sqlite 需要启用 CGO。" >&2
  exit 1
fi

compiler=$(go env CC)
compiler=${compiler%% *}
if command -v "$compiler" >/dev/null 2>&1; then
  exit 0
fi

echo "[ERROR] gorm.io/driver/sqlite 需要 C 编译器；请安装 Xcode Command Line Tools。" >&2
exit 1
