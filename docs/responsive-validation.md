# Adaptive viewport (phase 0–1)
 
Goal: no scrolling in normal game play, equal cards, maximized usable area, no clipping. Preserve dark design and game rules. Portrait aspect ratio <= 4:5 stacks the choices; short landscape places map and flag side by side. The normal desktop layout retains the 520 px width cap. Exceptionally small viewports can scroll rather than forcibly hiding content. Browser zoom and accessibility require additional verification.

## Reproduce on the real app
```sh
npm ci
npm run build
npm install --no-save --package-lock=false @playwright/test@1.56.1
npx playwright install chromium
npm run preview -- --host 127.0.0.1
```
In a second terminal: `node tests/responsive.mjs`.

The test intercepts the REST API with synthetic data (long names and large numbers) and checks 26 viewport sizes across initial, reveal, loss modal and restart states. Full React checks passed 26/26 on each of Chromium, Firefox and WebKit (78 combinations, 312 tested states) on 2026-12-05. Physical Android/iOS validation remains pending.

Check actual Samsung Internet/Chrome on Galaxy S24 Ultra, iOS Safari, tablets, browser bars, safe areas, real flags and maps, resizing, landscape, and text zoom. No game engine changes in this PR.

## Evidence and physical-device preview
The CI workflow now saves representative successful screenshots and, only after all three browser jobs pass, uploads a relocatable production build as the `country-clash-preview` artifact. Download and extract it, then follow `LEEME.md` to test on the desktop or a trusted local Wi-Fi network. No deployment to Pages occurs from this branch. The repository owner approved using the existing public GitHub Pages site for physical-device testing; approval is still pending.

## Continuous deployment
Pushes to main invoke the reusable responsive workflow. Only after all three browsers pass can the production build be uploaded and deployed to GitHub Pages. A post-deploy smoke job verifies that the public HTML references the current build's fingerprinted JS/CSS files and that those assets return successfully. Pull requests validate independently without publishing. This smoke test does not replace real-device testing or verify the external country/flag APIs.
