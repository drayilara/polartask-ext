# PolarTask Design System — V1 (Light, Elevated, Motion‑Aware)

> **Purpose**: This spec is the single source of truth your LLM agent will use to design and build PolarTask UI. It codifies our **spirit**, **language**, **foundations** (type, color, spacing, elevation), **motion**, **accessibility**, and **component contracts**. All examples and patterns are derived from the designs implemented in this project (Dashboard/Board, List Layout, Action Bar, View Switcher, Task Card, Quick Add, and Modal).

---

## 0) Brand spirit & voice

* **Calm confidence**: bright whites, soft borders, subtle shadows; never shouty.
* **Industrial elegance**: functional first, but crafted (fine grained spacing, crisp icons, precise alignment).
* **Momentum**: micro motion that communicates state (no decorative animations).
* **Gmail‑native empathy**: looks at home alongside Gmail—light surface, thin borders, compact density, keyboard‑friendly.

**Voice (microcopy):** concise, specific, friendly. Prefer verbs over nouns. Examples: *“Update Task”*, *“Only mine”*, *“Give feedback”*. Avoid exclamation marks and jokes in-product.

**Emotional goals:** reduce friction, make teams feel in control, never overwhelm. Empty states are reassuring and actionable.

---

## 1) Design foundations

### 1.1 Type system

* **Font stack**: `Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial`.
* **Weights**: 400 (Regular), 500 (Medium), 600 (Semibold). Use 700 sparingly for marketing, not product.
* **Sizes & line heights**

  * Display: 24 / 32 lh (page titles)
  * H1: 18 / 24 (panel titles)
  * H2: 14 / 20 (section headers)
  * Body: 14 / 20 (default text)
  * Micro: 12 / 16 (meta labels, helper)
* **Truncation**: prefer single‑line truncation with tooltips for critical titles.

### 1.2 Color system (light theme)

**Neutrals (Slate)**

* Text primary: `#0F172A` (slate‑900)
* Text secondary: `#475569` (slate‑600)
* Border: `#E2E8F0` (slate‑200)
* Surface: `#FFFFFF`
* Subtle surface: `#F8FAFC` (slate‑50)

**Brand primary**

* Indigo 600 `#4F46E5` (primary action)
* Indigo 50 `#EEF2FF` (contained highlights)
* Indigo 200 `#C7D2FE` (rings/badges)

**Semantic accents** (for priority/status & badges)

* Success (emerald‑600 `#059669`, 50 `#ECFDF5`)
* Warning (amber‑600 `#B45309`, 50 `#FFFBEB`)
* Danger (rose‑600 `#E11D48`, 50 `#FFF1F2`)
* Info (indigo‑600 as above)

**Project/Task color swatches** *(free selection for card dots & labels; all AA on white when used as 12px dot/badge text is slate‑700)*

* Slate `#CBD5E1`, Indigo `#6366F1`, Blue `#3B82F6`, Sky `#0EA5E9`, Teal `#14B8A6`, Emerald `#10B981`, Amber `#F59E0B`, Orange `#F97316`, Violet `#8B5CF6`, Rose `#F43F5E`.

**Contrast**: body text ≥ 4.5:1; small meta text uses badges/chips with rings to guarantee separation on white.

### 1.3 Spacing & layout

* **8‑pt grid**: 4/8/12/16/24 multiples; common paddings: 8, 12, 16.
* **Container widths**: primary content max‑width 960–1120px. Panels/cards use 12–16px inner padding.
* **Gaps**: list rows 8–12px vertical gaps; boards 12–16px column gaps.

### 1.4 Corners, borders, elevation

* **Radius tokens**: `r-sm=8`, `r-md=10`, `r-xl=12`, `r-2xl=16` → default **r-2xl** for cards/panels; **r-xl** for controls.
* **Border**: 1px `#E2E8F0` everywhere; dashed border for empty states.
* **Elevation tokens**

  * elev‑0: none
  * elev‑1: `0 1px 2px rgba(0,0,0,.06)` (default card)
  * elev‑2: `0 4px 12px rgba(0,0,0,.08)` (hover)
  * elev‑3: `0 10px 24px rgba(0,0,0,.10)` (overlays/drag)

### 1.5 Iconography

* Strokes 1.6–2.0px, rounded caps/joins. 12–20px sizes in meta chips. Strictly monochrome, inherits `currentColor`.

---

## 2) Motion system (v1.1, detailed)

**Intent**: motion communicates state, hierarchy, and spatial relationships. It must be fast, quiet, and helpful. If it doesn’t improve understanding, it doesn’t ship.

### 2.1 Principles

* **Inform, never decorate**: every animation explains where something came from or is going to (e.g., modal rises from the page, menu drops from the trigger).
* **Hierarchy first**: parents move before children; large surfaces move less than small controls.
* **Speed matches scale**: tiny elements are quick, blocking surfaces are slower but still brisk.
* **Consistency over cleverness**: the same action always feels the same across the app.
* **Accessibility is non‑negotiable**: honor reduced‑motion preferences; motion must not be required to understand state.

### 2.2 Timing & distance tokens

* **Durations**

  * `d1 = 120 ms` micro transitions (hover, chip add/remove, icon press)
  * `d2 = 180 ms` default UI changes (menus, list add)
  * `d3 = 220 ms` overlays and structural shifts (modals, switcher thumb)
  * `d4 = 320 ms` rare, longer sequences (multi‑step toasts, drag settle on long lists)
* **Delays**: default `0`. Stagger groups by **40–60 ms** for lists and menus.
* **Spatial travel**

  * Micro: **4–6 px** (tooltips, hover reveals)
  * Small: **8–12 px** (menus, list items)
  * Medium: **16 px** (empty‑state reveals)
  * Large: **24 px** max for entering surfaces; larger looks floaty.
* **Scale ranges**

  * Press: **0.98 → 1.00**
  * Modal entry: **0.98 → 1.00** (never below 0.96)
  * Drag lift: **1.00 → 1.02**
* **Opacity ranges**: 0 → 1 for entrances; 1 → 0 for exits. Hover effects avoid opacity dips that affect readability.

### 2.3 Curves (easing)

* **Standard**: `(0.2, 0.8, 0.2, 1)` — default for most UI changes.
* **Emphasized**: `(0.2, 0.8, 0, 1)` — overlays and important transitions.
* **Springy**: `(0.34, 1.56, 0.64, 1)` — lively but controlled; used for the view‑switcher thumb and drag settle. Overshoot capped at **2–4%**.
* **Exit**: reverse of Standard. Exits should be slightly faster than enters.

### 2.4 Global behaviors

* **Hover**: color and shadow transitions in `d1`. No position shifts on hover (no layout jitter).
* **Focus**: focus ring appears within `d1` and fades out on blur; never animates position.
* **Color changes**: crossfade in `d1`; avoid flashing by keeping luminance shifts modest.
* **Scroll**: we use gradient edge fades for horizontally scrollable areas; no parallax.

### 2.5 Choreography & sequencing

* Parent moves first, then children **40 ms** later.
* When multiple elements update, limit to **≤ 3 moving groups** at once.
* Entry order: scrim → container → contents. Exit order: contents → container → scrim.
* Keep animation overlap around **60–80%** to feel fluid, not stepwise.

### 2.6 Component recipes (behavioral specs)

* **Modal (Task Create/Edit)**

  * **Enter**: page scrim fades in (`d3`), panel scales from **0.98** and rises **8–12 px** with Emphasized easing (`d3`). Header and footer are present immediately; body content may subtly ease in after **40 ms**.
  * **Exit**: reverse; the panel fades and scales down slightly while the scrim disappears.
  * **Scroll**: body scrolls; sticky header/footer cast subtle separators when content scrolls beneath.
* **Dropdown/Menu**

  * Appears below its trigger by **8–10 px** with Standard easing (`d2`). Menu items fade in with **40 ms** stagger. Dismiss reverses with a slightly faster exit.
* **Tooltip**

  * After **200 ms** hover intent, fades in with a **4–6 px** upward motion (`d1`). No scale. Exits immediately on pointer leave.
* **View Switcher (Team/My Tasks)**

  * Thumb translates horizontally using Springy easing (`d3`). Active label color change is synchronized and finishes **slightly before** thumb settles. Label press gives a **0.98** scale micro‑press.
* **Project Chips Strip**

  * On overflow scroll, gradient edge masks hint at more content; `+` button uses micro‑press. Revealed chips on first render can fade/slide in from the container’s leading edge with **40 ms** stagger.
* **Task Card (board/list)**

  * **Add**: card appears with a small upward motion (**6–8 px**), brief elev‑2 shadow, then settles to elev‑1 within `d2`.
  * **Remove**: card compresses vertically and fades out within `d2`, with siblings smoothly closing the gap.
  * **Reorder**: dragged card lifts to elev‑3 and **1.02** scale; placeholders reserve space; neighbors shift position smoothly.
* **Filter/Search Chips**

  * **Add**: chip scales from **0.96 → 1.00** and fades in (`d1`).
  * **Remove**: chip shrinks to **0.96** while fading.
* **Buttons**

  * **Press**: scale **0.98** and deepen shadow, release to rest in `d1`.
  * **Disabled**: no motion beyond color transition.
* **Accordions/Disclosures**

  * Height expansion/collapse in `d2` with Standard easing; chevron rotates **180°** synchronized with the height motion.
* **Drag & Drop (boards/lists)**

  * On pointer down and threshold pass, card lifts (elev‑3, **1.02** scale). While dragging, keep 60 fps by animating only transform and opacity; drop settles in `d3` with Springy easing.

### 2.7 Reduced‑motion mode

* Respect the OS preference. Replace movements with **opacity‑only** fades (`80–120 ms`).
* No scaling, no sliding, no stagger. Focus rings remain instant.

### 2.8 Performance constraints (must‑dos)

* Animate **transform** and **opacity** only for moving elements. Do not animate width/height/left/top/margins.
* Avoid animating large blurs or shadows; switch between elevation tokens instead.
* Keep simultaneous animations minimal; pre‑measure list heights for smooth collapses.
* Aim for **60 fps** on mid‑range laptops; long lists should recycle off‑screen items during animated operations.

### 2.9 QA acceptance for motion

* Timings match tokens; easing matches recipes.
* No layout jumps during hover/press.
* Modals always enter/exit in correct order; focus is trapped and returned.
* In reduced‑motion, all sequences revert to simple fades without losing meaning.

## 3) Accessibility & interaction

* **Focus**: 2px ring indigo‑400 on interactive controls; never remove outlines without replacement.
* **Hit targets**: min 36×36px for tapable; icon buttons are 40×40 where space allows.
* **Keyboard**: all menus, modals, and switches are tabbable. Modals trap focus; Esc closes; backdrop click closes if non‑destructive.
* **ARIA**: tablists (view switcher), role=menu for dropdown, role=dialog for modal, `aria-labelledby` & `aria-controls` correctly wired.

---

## 4) Component contracts (LLM‑ready)

Each contract lists: **structure**, **styles**, **states**, **motion**, **notes**. Use Tailwind‑only classes as demonstrated in our code.

### 4.1 Action Bar (header)

* **Structure**: Search (label + input + Magnifier) • Ghost buttons (Filters, Feedback) • IconButton (Settings) • Primary CTA.
* **Styles**: rounded‑3xl container; internal controls are rounded‑2xl, white bg, slate‑200 borders. Search min‑width 260px.
* **States**: hover uses bg‑slate‑50; focus uses ring‑2 indigo‑400.
* **Motion**: micro press scale `0.98` (R6). Menus use R2.

### 4.2 View Switcher (Team | My Tasks)

* **Structure**: `role=tablist` with two `button[role=tab]`. Animated **thumb** div behind.
* **Styles**: rounded‑2xl frame, inner rounded‑xl thumb `bg-slate-100`. Active tab text `slate‑900` (Team) or `indigo‑700` (Mine).
* **Motion**: thumb translateX with springy d3; labels crossfade color d1.
* **Notes**: label text must never wrap; use `whitespace-nowrap`.

### 4.3 Project Chips Strip

* **Structure**: horizontally scrollable chip list with right gradient mask; internal "+" button with tooltip.
* **Chip styles**: inactive = white bg + slate‑200 border; active = indigo‑50 + indigo‑700 + indigo‑200 border; dot indicator 6×6.
* **Overflow**: `overflow-x-auto` with hidden scrollbar. Keep container width to ~3 chips + plus‑button.

### 4.4 Task Card (board/list)

* **Header**: priority strip (1.5×20), title (truncate), kebab icon.
* **Meta row**: status badge (muted), due meta, attachments, links, assignees (avatars right‑aligned).
* **Styles**: rounded‑2xl, border‑slate‑200, elev‑1; hover elev‑2.
* **Motion**: add uses R5 (brief elev‑2), hover transition d1.
* **Sizes**: compact—12px inner spacing, 8px gaps.

### 4.5 List Row (3‑pane list)

* **Grid**: `[checkbox] [content] [meta]` with subtle status dot.
* **Sticky section headers**: stay under top header (`top:[84px]`).
* **Chips**: `Badge muted` for status; project badge accent indigo; Meta chips for due/attachments/links.

### 4.6 Modal — **Task Create/Edit** (critical)

* **Structure**:

  * **Header** (sticky): title + subtitle/meta; close button.
  * **Body** (scrollable): grouped sections in this order:

    1. **Basics**: *Title* (text), *Description* (multi‑line), *Subtasks* (inline add + list).
    2. **Priority** (select: High/Normal/Low) and **Status** (select).
    3. **Card Color** (free swatch picker — use palette above) with *Clear*.
    4. **Tags** (token input).
    5. **Dates & Time**: **Start Date**, **Start Time**, **End Date**, **End Time** (two columns on md+).
    6. **Assignees**: *Selected* (chips) + *picker list* below. Owner badge where applicable.
    7. **Links**: list of saved links (title + URL) + inline inputs (title, URL) + **Add**.
  * **Footer** (sticky): Cancel • Primary CTA (Create/Update Task).
* **Styles**: panel rounded‑2xl, border‑slate‑200, shadow elev‑3; section headers use 14/20 semibold; content spacing 12–16.
* **Overflow**: Modal **body only** scrolls: `max-h-[80vh] overflow-y-auto`; header/footer stick with subtle top/bottom hairline.
* **Subtasks relationship**: each subtask row displays a left connector line (2px slate‑200) under the parent title region; completion shows a progress bar above the list (computed from checked subtasks). Add/remove rows animate R5.
* **Motion**: R1 entry/exit; internal accordions (Assignees, Links) use height animation (R5 with `--auto-h`).
* **Notes**: mirror the current **Links** and **Assignees** behaviors exactly (selected chips + list with checkboxes, owner tag), only elevate visuals to match tokens. Keep all existing fields—**do not add or remove fields**.

### 4.7 Quick Add

* **Structure**: minimal form row (Title • Assignee • Priority • Date • Create).
* **Styles**: same inputs as modal.
* **Motion**: on create, inserted row animates with R5.

### 4.8 Date & Time inputs (shared)

* **Layout**: two columns: Date (with calendar icon) + Time (with time icon). On small screens stack.
* **Format**: `dd/mm/yyyy` for date placeholders; time `--:-- --` placeholder.
* **Validation**: if Start > End, show inline micro error (rose‑600) and disable submit.

### 4.9 Assignees (shared)

* **Selected** chips first, with avatar + name and `×` to remove.
* **Picker** list below, with checkbox, avatar, name, and role badge (Owner).
* **Keyboard**: arrow to move, Space to toggle, Enter to apply.

### 4.10 Links (shared)

* **Saved link item**: icon (🔗), title, URL (purple underlined), **Remove** `×` at right.
* **Add**: two inputs (title optional, URL required) + **Add** button.
* **Validation**: URL scheme required; show micro error if invalid.

---

## 5) Tokens library (for Tailwind)

Reusable class recipes your agent should compose rather than re‑invent.

| Token                  | Tailwind recipe                                                                                                                                                                                    |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Panel**              | `rounded-2xl border border-slate-200 bg-white shadow-sm`                                                                                                                                           |
| **PanelHover**         | `hover:shadow-md transition-shadow`                                                                                                                                                                |
| **Input**              | `rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400`                                                                                    |
| **GhostButton**        | `inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400` |
| **IconButton**         | `grid place-items-center rounded-2xl border border-slate-200 bg-white size-10 text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400`                    |
| **PrimaryButton**      | `rounded-2xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400`                          |
| **BadgeMuted**         | `px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-700 ring-1 ring-slate-200`                                                                                                           |
| **BadgeAccent/indigo** | `px-2 py-0.5 rounded-full text-[11px] bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200`                                                                                                         |
| **MetaChip**           | `inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[12px]`                                                                                               |

---

## 6) Layout patterns

* **Dashboard/Board**: 3 columns on md+ (`md:grid-cols-3`), cards list uses `space-y-2`. Column header shows title + count + add button. Empty columns show dashed placeholder.
* **3‑pane List**: `lg:grid-cols-[220px_minmax(0,1fr)_260px]`. Left rail is sticky under the header; right rail shows summary and controls.
* **Sticky headers**: parent header is sticky at `top:0`; section headers stick at `top:[header_height]` (84px in our examples).

---

## 7) Accessibility QA checklist

* Focus order equals visual order; return focus to trigger on modal close.
* Every interactive element has an accessible name.
* Color is not the only carrier of meaning (badges include text).
* Keyboard support: open/close menus and modals with Enter/Esc.
* High‑contrast mode (Windows/OS) renders borders against white.

---

## 8) Content patterns & voice

* **Buttons**: imperative and specific: *“Update Task”*, *“Create Task”*. Avoid *“OK”*.
* **Empty states**: calm message + one primary action. *“No tasks yet. Add one above.”*
* **Form help**: micro helpers under labels, 12px text, slate‑500.

---

## 9) Engineering guardrails for the LLM

* Use **Tailwind only**; no external UI libs. Icons inline SVG using `currentColor`.
* Default radii: panels **r‑2xl** (16), inputs **r‑xl** (12). Default border `slate‑200`.
* Default font size **text-sm (14px)**; micro meta uses **[12px]**.
* Respect motion tokens and recipes; honor `prefers-reduced-motion`.
* Never change field sets in product forms unless asked; **modal field order** is canonical (see 4.6).
* Ensure **vertical overflow** in modals: body scrolls; header/footer sticky.
* Testing hooks: where practical, run dev assertions (e.g., list filtering functions).

---

## 10) Inspiration & alignment

* **Linear**: precision, speed, calm surfaces.
* **Notion**: whitespace, crisp typography.
* **Asana**: task semantics & friendly accents.
* **Stripe**: craftsmanship and polish.
* **Superhuman**: keyboard‑first.

We adopt their strengths while maintaining our Gmail‑native lightness.

---

## 12) Governance & versioning

* Every change to tokens/recipes increments a minor version (v1.x). Breaking changes (e.g., color palette shifts) bump major.
* Code comments should include `// PolarTask tokens: …` lines when using non‑obvious combinations for easy linting.

---

## 13) What *not* to do

* No custom shadows per component; always use elevation tokens.
* No saturated backgrounds behind body text; keep contrast and quiet surfaces.
* No bouncing/rotating/opacity‑plus‑scale combos beyond recipes.
* Don’t add new fields to task forms unless explicitly requested.

---

## 14) Ready‑to‑use checklist for the LLM

*

This document is the contract. Build everything to these constraints; when in doubt, choose the quieter option and follow the existing implemented screens.
