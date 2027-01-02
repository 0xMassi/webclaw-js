#!/usr/bin/env bash
set -euo pipefail

cd "$1"
name="$(node -p "require('./package.json').name")"
version="$(node -p "require('./package.json').version")"
tarball="https://registry.npmjs.org/${name}/-/${name##*/}-${version}.tgz"

published() { [[ "$(npm view "${name}@${version}" version --prefer-online 2>/dev/null)" == "$version" ]]; }

if published; then
  echo "${name}@${version} is already on npm"
else
  npm publish --access public --tag next
fi

for attempt in {1..90}; do
  if published && curl --fail --silent --location --output /dev/null "$tarball"; then
    break
  fi
  if [[ "$attempt" == 90 ]]; then
    echo "${name}@${version} cannot be downloaded yet; latest was left alone. Run this job again later." >&2
    exit 1
  fi
  sleep 10
done

latest="$(npm view "$name" dist-tags.latest --prefer-online)"
if [[ "$latest" == "$version" ]]; then
  echo "latest is already ${version}"
elif [[ "$(printf '%s\n' "$latest" "$version" | sort -V | tail -1)" == "$version" ]]; then
  npm dist-tag add "${name}@${version}" latest
else
  echo "latest stays ${latest}, which is newer than ${version}"
fi
