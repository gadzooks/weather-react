#!/usr/bin/env bash
set -o errexit
set -o nounset

# Run Yarn through Corepack instead of `corepack enable`: Render's Node install
# is read-only, and `corepack enable` fails trying to write shims to /usr/bin
# (EROFS). Corepack picks Yarn 4.12.0 from package.json's packageManager field.
echo "Yarn version: $(corepack yarn --version)"

echo "Installing dependencies..."
corepack yarn install

echo "Building application..."
corepack yarn build

echo "Build complete!"
