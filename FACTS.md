# Checks

29 December 2026. An independent reviewer (a separate AI agent that did not build the dataset) checked commit f6a2901 against Seshat's file, live database and terms.

- Data: all four main sheets rebuilt separately and compared row by row; 626 polities on six columns; 166 crises on 21 codes. No wrong value found.
- Text: five statements were wrong or unclear and were corrected: the size of the largest cities after Rome, belief in Egypt, shares that did not mention "unknown", paired present and absent rows, and the size of Seshat's first sample.
- Also changed: the build now refuses any file but the pinned release; 22 leftover codes were mapped.

`node scripts/facts.mjs` recomputes most of the numbers quoted on the page.

The same reviewer rechecked the corrected version (commit 7643c80) the same day: pass.
