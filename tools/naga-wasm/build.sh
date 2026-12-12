#!/bin/sh
# builds vendor/naga.wasm (rustup target add wasm32-unknown-unknown first)
set -e; cd "$(dirname "$0")"
cargo build --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/naga_wasm_mw.wasm ../../vendor/naga.wasm
ls -la ../../vendor/naga.wasm
