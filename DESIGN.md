---
name: My Finances
description: Local-first personal finance, built around envelope budgeting
colors:
  myfinances-purple: '#8719e0'
  myfinances-purple-hover: '#7300c3'
  navy-ink: '#102a43'
  navy-slate: '#627d98'
  navy-mist: '#e8ecf0'
  navy-frost: '#f7fafc'
  page-text: '#272630'
  surface-white: '#ffffff'
  positive-green: '#147d64'
  negative-red: '#e12d39'
  warning-gold: '#b88115'
typography:
  display:
    fontFamily: 'Inter Variable, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif'
    fontSize: '30px'
    fontWeight: 600
  headline:
    fontFamily: 'Inter Variable, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif'
    fontSize: '20px'
    fontWeight: 700
    letterSpacing: '0.5px'
  title:
    fontFamily: 'Inter Variable, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif'
    fontSize: '15px'
    fontWeight: 500
  body:
    fontFamily: 'Inter Variable, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif'
    fontSize: '16px'
    fontWeight: 400
    fontFeature: 'tnum, ss01, ss04'
  label:
    fontFamily: 'Inter Variable, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif'
    fontSize: '13px'
    fontWeight: 400
rounded:
  sm: '4px'
  sheet: '18px'
  pill: '999px'
spacing:
  xxs: '2px'
  xs: '4px'
  sm: '8px'
  md: '12px'
  lg: '16px'
  xl: '24px'
components:
  button-primary:
    backgroundColor: '{colors.myfinances-purple}'
    textColor: '{colors.surface-white}'
    rounded: '{rounded.sm}'
    padding: '5px 10px'
  button-primary-hover:
    backgroundColor: '{colors.myfinances-purple-hover}'
    textColor: '{colors.surface-white}'
  button-normal:
    backgroundColor: '{colors.surface-white}'
    textColor: '{colors.navy-ink}'
    rounded: '{rounded.sm}'
    padding: '5px 10px'
  input:
    backgroundColor: '{colors.surface-white}'
    textColor: '{colors.page-text}'
    rounded: '{rounded.sm}'
    padding: '5px'
---

# Design System: My Finances

<!-- impeccable:design-map -->

Name: My Finances
Colors: myfinances-purple #8719e0, myfinances-purple-hover #7300c3, navy-ink #102a43, navy-slate #627d98, navy-mist #e8ecf0, navy-frost #f7fafc, page-text #272630, surface-white #ffffff, positive-green #147d64, negative-red #e12d39 (+1 more in the frontmatter)
Fonts: Inter Variable (display, headline, title, body, label)
Type sizes: display 30px, headline 20px, title 15px, body 16px, label 13px
Spacing: xxs 2px, xs 4px, sm 8px, md 12px, lg 16px, xl 24px
Radius: sm 4px, sheet 18px, pill 999px
North Star: "The Home Office"
Rules:

- The Semantic Token Rule. Components never use raw palette values or hex codes.
- The One Accent Rule. My Finances Purple appears on well under 10% of any screen: primary action, current selection, active nav.
- The Never-Color-Alone Rule. Positive/negative money state is conveyed by sign and context as well as color; green/red are reinforcement, never the only signal.
- The Tabular Number Rule. Every standalone financial figure renders with `font-feature-settings: "tnum", "ss01", "ss04"` (via `FinancialText` or `styles.tnum`) so digits align in columns and disambiguate.
- The Transient-Only Rule. If a surface stays on screen, it gets a border.
  Elevation:
- Card: 0 1px 3px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.24)
- Ambient: 0 2px 4px 0 rgba(0,0,0,0.1)
- Large: 0 15px 30px 0 rgba(0,0,0,0.11), 0 5px 15px 0 rgba(0,0,0,0.08)
  Don't:
- Don't use fintech-startup gloss: gradient heroes, glassmorphism, neon accents, crypto-dashboard styling (PRODUCT.md anti-reference).
- Don't use corporate banking UI patterns: navy-and-gold, enterprise-portal density, legalese energy (PRODUCT.md anti-reference).
- Don't hardcode hex values or raw `--palette-*` colors in components; the semantic layer is the only entry point.
- Don't rely on color alone for positive/negative amounts.
- Don't put shadows on persistent surfaces; shadows are for transient overlays only.
- Don't use `border-left`/`border-right` thicker than 1px as a colored accent stripe.
- Don't animate layout properties; transitions are for color, opacity, and shadow (like the button's `box-shadow .25s`).
  Do:
- Do route every color through `theme.*` semantic tokens so light, dark, and midnight themes all work.
- Do wrap standalone financial numbers in `FinancialText` or apply `styles.tnum`.
- Do keep components compact and quick: 4px radii, 5-10px paddings, instant hover/press states.
- Do reuse the existing component library (`@myfinances/components`) before writing new UI.
- Do keep My Finances Purple scarce: primary action and selection only.
- (+1 more)
  Components (7): Size, small, medium, large, extra-large, Buttons, Navigation
  Map: packages/component-library/src/tokens.ts
  Full: .impeccable/design-full.md (read a section when you need its detail)
