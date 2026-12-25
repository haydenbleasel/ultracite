---
"ultracite": patch
---

Lower the minimum Node.js version to 22.18, from 22.22.2 on Node 22 and 24.15 on Node 24. Below those versions, npm installed Ultracite 8.0.2 without a warning when you ran `npx ultracite init` or `npm install ultracite`, and Yarn 1 refused to install Ultracite at all. An ESLint setup still installs packages that ask for a newer Node.js, such as `eslint-plugin-jsdoc` and Stylelint. They run on 22.18, but npm warns about them and Yarn 1 won't install them.
