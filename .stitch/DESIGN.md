# Design System: SakuraOS Cream Journal

## 1. Visual Theme & Atmosphere

**Japanese Cream Journal × Soft Kawaii (`日系奶油手账 × 软萌风`)** tailored for a private two-person space (**苇苇 & LM**). Warm cream frosted paper surfaces (`88%` opacity with soft backdrop blur and crisp cream/blush hairline borders) float cleanly over a slightly darker dusty-rose silky liquid-sequin dynamic backdrop. Handcrafted journal accents—semi-transparent sakura/peach washi tape tabs, polaroid photo frames, fine dashed paper dividers, and rounded sticker pills—are applied intentionally to emotional modules (**Whisper notes, Gallery & Journal photos, Timeline milestones, 100-Things Bucket**) without cluttering everyday interactions. Dark mode shifts smoothly into a soothing **Warm Cocoa-Berry Journal (`晚安甜梦莓果手账`)** aesthetic for gentle bedtime reading.

## 2. Color Palette & Roles

### Primary Foundation (Light Mode — Cream Frosted Paper)
- **Dusty Rose Liquid Backdrop (`#D9A9BF` to `#CFA0B7`)**: Darker-than-UI dynamic viscous background so frosted cream cards stand out clearly.
- **Warm Cream Paper Surface (`rgba(255, 251, 247, 0.88)` / `#FFFBF7`)**: Primary card, modal, and sheet container background combining soft paper warmth with subtle translucent depth.
- **Soft Blossom Inset (`#FFF2F6`)**: Secondary recessed trays, timer capsules, input fills, and mood tiles.
- **Cream & Blush Hairline Border (`rgba(255, 255, 255, 0.92)` with `#F5D0DE`)**: Crisp paper edge definition separating overlapping rounded cards.

### Primary Foundation (Dark Mode — Warm Cocoa-Berry Journal)
- **Deep Berry Plum Backdrop (`#140811` to `#1F0B1A`)**: Velvety dark plum dynamic background.
- **Warm Cocoa-Rose Surface (`rgba(46, 24, 38, 0.86)` / `#2E1826`)**: Soft low-glare bedtime journal cards.
- **Soft Berry Inset (`#3B1F31`)**: Recessed inputs, timer capsules, and secondary tiles.
- **Warm Rose Hairline (`rgba(251, 207, 232, 0.18)`)**: Gentle card perimeter highlights.

### Accent & Interactive
- **Sakura Rose Primary (`#F43F5E`)**: Primary buttons, active navigation indicators, Love Clock accents, and progress rings.
- **Berry Blossom Pink (`#EC4899`)**: Secondary gradient pairing, hearts, and playful highlights.
- **Peach Cream Highlight (`#FDBA74` / `#FDE6D2`)**: Warm washi tape strips, milestone badges, and food-wheel warm segments.
- **Soft Blush Fill (`#FFE4EC`)**: Pill badges, tag chips, and hover states.

### Typography & Text Hierarchy
- **Warm Cocoa Ink (`#3D2430`)**: Primary headings, titles, and body text on light cream cards.
- **Muted Rose-Taupe (`#7D5C6B`)**: Timestamps, metadata, and secondary helper captions on light surfaces.
- **Cream Pink Ink (`#FFF1F6`)**: Primary text on Warm Cocoa-Berry dark cards.
- **Soft Mauve Mist (`#D6B2C3`)**: Secondary captions and timestamps on dark surfaces.

### Functional States
- **Mint Sage Verified (`#10B981`)**: Verified couple whitelist status badge.
- **Warm Honey (`#F59E0B`)**: Favorites, stars, and warm storage highlights.
- **Berry Alert (`#E11D48`)**: Destructive confirmations and validation warnings.

## 3. Typography Rules

- **Rounded Soft Display Stack (`"M PLUS Rounded 1c", "PingFang SC", "Hiragino Maru Gothic ProN", "Yuanti SC", sans-serif`)**: Brand marks (`SakuraOS`), widget titles, section headers, countdown badges, and `tabular-nums` Love Clock readouts (maintaining unified sizing between numerals and Chinese units `年`/`月`/`日`/`时`/`分`/`秒`).
- **System Clean Sans (`-apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif`)**: Long-form journal entries, whispers, comments, and bucket list items (`14px`–`15px` body copy, `1.6` line-height, comfortable breathing room).

## 4. Component Stylings

- **Cards & Panels**: `24px`–`28px` rounded corners (`rounded-3xl`), `88%` cream frosted fill (`16px`–`20px` backdrop blur), `1px` cream/blush border, soft warm rose-tinted ambient shadow, and fine `1px` dashed internal dividers (`border-dashed`) where sections split.
- **Focused Journal Touches**: Translucent patterned/tinted washi-tape strips centered at the top of Whisper note cards & Polaroid items; white bottom-weighted Polaroid frames in Gallery & Journal media grids; soft sticker pill badges.
- **Buttons & Controls**: Full pill (`rounded-full`) primary actions with `Sakura Rose -> Berry Blossom` gradient; cream-tinted pill secondary buttons; `4px`–`8px` micro-press scale feedback (`active:scale-95`).
- **Floating Dock & Sheet Modals**: Frosted cream pill Dock (`rounded-[28px]`) housing pastel gradient squircle app icons (`rounded-2xl`); mobile bottom sheets use `rounded-t-[32px]` with a soft blush drag handle.

## 5. Layout Principles

- **Desktop Viewport (`1280px` max `max-w-6xl`)**: `12`-column Bento widget grid (`16px`–`20px` gutter, `20px` card padding) paired with a 5-card app launcher grid and centered floating bottom Dock.
- **Mobile PWA Viewport (`390px`)**: Clean vertical scroll with top greeting & rolling harmony slogan, `2`-column compact row for Love Clock & Couple Mood side-by-side, full-width Whisper Note / Food Wheel / R2 Storage cards, and fixed floating glass-cream Dock above safe-area bottom.

## 6. Design System Notes for Stitch Generation

- **Atmosphere keywords**: Japanese cream journal, soft kawaii sakura rose, warm cream frosted paper cards over darker dusty-rose silky liquid backdrop, subtle washi tape & polaroid photo accents, warm cocoa-berry bedtime dark mode.
- **Component prompts**: `rounded-3xl` warm cream cards (`88%` opacity) with `border-dashed` inner dividers, pastel squircle app icons inside a floating frosted cream pill Dock, centered translucent sakura washi tape atop sealed whisper envelopes, and bold rounded Love Clock numerals paired evenly with Chinese units.
