# StudyVerse — Meta Astryx Design System Implementation

## 1. Repository & Package Verification
- **Official Repository:** `https://github.com/meta/astryx`
- **Installed Packages (Exact Verified Versions):**
  - `@astryxdesign/core`: `0.7.17`
  - `@astryxdesign/theme-neutral`: `0.7.17`
  - `@astryxdesign/cli`: `0.7.17`
  - `@stylexjs/stylex`: installed peer dependency
  - `react` & `react-dom`: `19.0.1` (satisfies Astryx React 19+ requirement)
- **CLI Initialization:** Executed `npx @astryxdesign/cli init`, generating `AGENTS.md` with Astryx component, layout, and theming rules.

## 2. Centralized StudyVerse Theme & Customized Tokens
- **Source Definition:** `src/theme/studyverseTheme.ts` (`defineTheme` extending `neutralTheme`)
- **Compiled Production Artifacts (`npx @astryxdesign/cli theme build src/theme/studyverseTheme.ts`):**
  - `src/theme/studyverse.css` (201 token overrides, 15 component overrides)
  - `src/theme/studyverse.js` (runtime pre-built theme object with `__built: true`)
  - `src/theme/studyverse.d.ts` & `src/theme/studyverse.variants.d.ts`
- **Cascade Layer Configuration (`src/index.css`):**
  - Pre-declares `@layer reset, theme, base, astryx-base, astryx-theme, components, utilities;` before importing Tailwind v4 and Astryx stylesheets so utility overrides never collide with Astryx component styles.
- **Red Wine Academic Palette (Light / Dark Mode Tuples):**
  - `--color-accent`: `#6B1D33` (Light) / `#C4566B` (Dark)
  - `--color-on-accent`: `#FFFFFF` (Light) / `#1E0C13` (Dark)
  - `--color-text-accent`: `#6B1D33` (Light) / `#E08A9A` (Dark)
  - `--color-background-body`: `#FBF6F7` (Light) / `#1E0C13` (Dark)
  - `--color-background-surface` & `--color-background-card`: `#FFFFFF` (Light) / `#2B1620` (Dark)
  - `--color-text-primary`: `#2A1A20` (Light) / `#F5E9EC` (Dark)
  - `--color-text-secondary`: `#614A52` (Light) / `#C9B2B9` (Dark)
  - `--color-border-emphasized`: `#D8C7CC` (Light) / `#5A3643` (Dark)
  - Semantic status tokens (`--color-success`, `--color-warning`, `--color-error`, `--color-info`) remain distinct from Red Wine per Master Plan §14.1.
- **Typography Scale & Font Pairing:**
  - Heading: `'Tiro Bangla'`, fallback `"Libre Baskerville", "Times New Roman", Georgia, serif`
  - Body: `'Tiro Bangla'`, fallback `"Plus Jakarta Sans", system-ui, -apple-system, sans-serif`
  - Code / Tabular Clock: `'IBM Plex Mono'`, fallback `ui-monospace, SFMono-Regular, Menlo, monospace`
- **Motion Tokens:** `tempo: 1`, `character: 'crisp'`, honoring `prefers-reduced-motion`.

## 3. Astryx Component Inventory Used
- **Application Frame & Navigation:** `Theme`, `AppShell`, `TopNav`, `SideNav`, `SideNavItem`, `Layout`, `LayoutContent`, `TabList`, `Tab`, `SegmentedControl`, `SegmentedControlItem`
- **Layout Primitives:** `VStack`, `HStack`, `Grid`, `Section`, `Card`, `ClickableCard`, `Divider`
- **Typography & Feedback:** `Heading`, `Text`, `Badge`, `Banner`, `Blockquote`, `EmptyState`, `Avatar`, `ProgressBar`, `useToast`
- **Inputs & Actions:** `Button`, `TextInput`, `TextArea`, `NumberInput`, `Selector`, `Switch`, `CheckboxInput`
- **Overlays & Data Display:** `Dialog`, `DialogHeader`, `Drawer`, `List`, `ListItem`, `Table` (`pixel`, `proportional`)

## 4. Platform-Specific Custom Components & Limitations
1. **SVG Study Analytics Charts (`src/components/Charts.tsx`):**
   - `@astryxdesign/charts` is currently canary-only, so `StudyBarChart` and `SubjectDistributionBars` were implemented using accessible SVG + Astryx `ProgressBar`, bound directly to Astryx CSS custom properties (`var(--color-accent)`, `var(--color-border)`, `var(--color-text-secondary)`).
2. **Android Native Study Timer & DND Bridge (`src/client/nativeTimerBridge.ts`):**
   - Web Astryx UI displays monotonic clock state (`IBM Plex Mono` + `tabular-nums`), while `nativeTimerBridge.ts` defines the clean Capacitor/Kotlin Foreground Service & `NotificationManager` DND boundary without forcing web-only APIs into Android native interfaces.
3. **Unified Full-Stack Preview:**
   - Both the Student Application and Admin Control Centre run inside the same full-stack Express + WebSocket + Vite + SQLite server on port 3000 (`#/admin` route switch + RBAC passcode gate) while maintaining strict role and privacy isolation.
