#!/bin/sh
set -eu

script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$script_dir/.." && pwd)

"$script_dir/check-cgo.sh"
cd "$root"
mkdir -p bin
go build -trimpath -o bin/go-fiber-starter ./cmd
echo "Build complete: $root/bin/go-fiber-starter"
