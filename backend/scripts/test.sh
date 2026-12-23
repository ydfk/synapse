#!/bin/sh
set -eu

script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$script_dir/.." && pwd)

"$script_dir/check-cgo.sh"
cd "$root"
go test ./...
go vet ./...
