#!/usr/bin/env bash
set -euo pipefail
PLAYWRIGHT_VERSION=$(node -e "console.log(require('@playwright/test/package.json').version)")
echo "Playwright v${PLAYWRIGHT_VERSION}"
docker run --rm --network host \
  -v "$(pwd)":/work -w /work \
  "mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble" \
  npx playwright test --project=visual --update-snapshots
echo "Done! Baselines in e2e/__screenshots__/"
echo "Review, then: git add e2e/__screenshots__/ && git commit"
