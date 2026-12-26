# Changelog

The website and the API share one version number. To release: raise it in both repositories
(`npm version patch --no-git-tag-version`, or `minor` for new features), add a section here, and push.

## 1.4.0 (2026-12-26)

- Visitor counting: each browser reports one anonymous random id a day, with the account if signed in. A Privacy section in Docs says what is counted.
- Vercel Web Analytics for page views, with project, workspace and shared-link ids removed from addresses before they are sent.
- A private visitors and sign-ins page that exists only in the development build.
- Phone menu: the pages sit behind one menu button on small screens, and the wordmark stays visible.

## 1.3.0 (2026-12-26)

- Crisis mode: solve production incidents in a drawn office, with company cases, a rank and badges, hints from Stacky and a progress record. It is proprietary and not under the open-source licence (see LICENSE-CRISIS.md).
- A design score meter that rates the architecture on the canvas.
- Export the design as starter code, with a download as a zip.
- Landing page: a Crisis mode section and demo, an isometric scene, and a reworked How it works.
- New Paytm, PhonePe and Zerodha logos; reworked Docs, Explore and Profile pages.
- Security headers (content security policy and others) on the deployed site, and copyright notices kept in the built files.

## 1.2.1 (2026-12-26)

- Open source under the GNU AGPL-3.0 with a credit notice (LICENSE and NOTICE), and a copyright line in the footer.
- A new landing footer with a lit Stackplay mark, quick links and the two main buttons.
- A bolder Stackplay wordmark and a round Sign in button with an icon in the top bar.

## 1.2.0 (2026-12-26)

- Thirteen more ready-made architectures: Netflix, Spotify, Dropbox, Discord, Google Pay, Zoom, ChatGPT, Claude, Figma, Flipkart, Google Maps, GitHub and TikTok.
- Every ready-made design comes in a Simple and a Detailed level, switched from the View menu.
- Real brand logos on Explore and the landing page.
- Smaller fixes to the toolbar, the run-length selector and the landing page.

## 1.1.1 (2026-12-25)

- The design editor fits phone and tablet screens.
- Fixed two errors when leaving the landing page.

## 1.1.0 (2026-12-25)

- Stacky builds architectures from a description, live on the canvas, with typed or spoken prompts.
- Stacky on the workspace and landing page can be picked up, thrown, patted and tickled.
- Password reset.
- Grouping and naming of components, adjustable run length, error messages as toasts.
- Faster loading through CDN caching.

## 1.0.0

- Landing page, explore, playground, docs, sharing, live collaboration and the AI coach.
