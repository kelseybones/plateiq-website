# PlateIQ website

The one-page marketing site for PlateIQ, a calorie and macro tracker for iPhone.

It's plain HTML, CSS and JavaScript. There's nothing to install or build: GitHub Pages serves these files as they are, and every change to the `main` branch goes live a minute or two later.

## What's here

| File | What it is |
| --- | --- |
| `index.html` | The website |
| `404.html` | The page people see if they follow a wrong link |
| `css/site.css` | Colours, type and layout |
| `js/site.js` | The tappable plate and the target calculator |
| `images/` | App screenshots, and `share.png`, the picture shown when someone shares the link |
| `fonts/` | Space Grotesk, stored here so the site doesn't load anything from other companies |
| `robots.txt`, `sitemap.xml` | Help search engines find the site |

## Before you change something

- **The calculator matches the app.** It uses the same sum as `calcTargets` in the app's `src/onboarding.jsx`. If the sum, its sources or the "not medical advice" wording changes in one, change the other.
- **No tracking.** The site has no cookies, analytics or outside scripts. The privacy policy depends on that.
- **Wording.** Say "Coming soon to the App Store" until the app is out. Don't add prices, ratings or user numbers that aren't real.

## Changing the web address

The site's full address, `https://kelseybones.github.io/plateiq-website/`, is written in `index.html`, `404.html`, `robots.txt` and `sitemap.xml`. If you move to your own domain, replace it in all four, keeping the `/` at the end.

## Still to add

`/support/`, `/privacy/` and `/terms/`. They need a public contact email first. When they're added, link them from the footer in `index.html` and list them in `sitemap.xml`.
