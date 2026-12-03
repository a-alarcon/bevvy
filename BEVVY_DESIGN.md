# Bevvy — design handoff for Claude Code

Bevvy = specialty-cafe **drink** logging app ("Letterboxd/Untappd for cafes", drink-focused).
Stack: Expo SDK 58 (Expo Go first; Sign in with Apple/Google need a dev build), Supabase, Resend (6-digit email code), Expo push, Google Places (store only place_id).
Design canvas (source of truth for screens): https://claude.ai/artifact/Ka8uVANkg5nbSVdk5KZ7xB
Design system page: https://claude.ai/artifact/WTTHKaNZsJ9iefmZwtAG2q

## Look
Earth-tone, solid content cards with subtle shadows. Liquid Glass ONLY on the controls layer (tab bar, floating buttons, sheets' grabbers, map overlays). Serif display for titles/wordmark, sans for UI. Primary button: espresso (cream in dark mode).

## Tokens (light / dark)
bg #F1E7D6 / #1B100D · card #FBF6EC / #2A1A15 · paper #FFFDF7 / #33211B · text #3A1612 / #F3E8D6
pink #D98595 / #E8A0AE · star #C98A2E / #E2A94B · error #B3432F / #E5715C
Drink colors: matcha #4E6A37/#8FAE6B · ube #8D6B93/#B491BA · hojicha #A8632D/#D08A4C · coffee #5B3A29/#A67658 · milk tea #B98E6A/#CDA583 · fruit tea #D9785F/#EA8B72
Create `src/theme.ts` exporting `light` and `dark` objects with these, and a `useTheme()` hook driven by `useColorScheme()` + the Settings > Appearance override (System/Light/Dark).

## Data model notes
- Places: `kind` = venue | vendor. Vendors (IG-only pop-up sellers) have a unique IG handle, no coordinates, and surface through events.
- Drink types: Matcha, Ube, Hojicha, Coffee, Milk Tea, Fruit Tea, Tea (maybe Chocolate/Refreshers/Smoothies later). Consider base type + flavor tags.
- Sip (log): venue/vendor, branch, drink, ratings (taste, value, optional ambiance), notes, photos, visibility (public/mutuals/private), order method (dine-in/takeout/delivery), date, optional event.
- Social: follow/followers, likes, comments, report, block, share cards (sip receipt, passport, monthly receipt).
- Minimum age 13 (confirm before launch).

## Screens (see canvas rows)
Onboarding, Sign in (email code), Legal/age, Home (Following/Featured/Feed), Explore (map/search/no-results), Cafe page, Vendor page, Reviews, Log flow (spot → branch → details → vendor/event), Post + comments, Edit/delete sip, Profile (+Edit, Followers/Following, Favorites, Photo viewer), Visits passport + stickers, Share sheet/cards, Scan receipt + errors, Suggest spot/edit/vendor, Add menu item, Report, Settings (Preferences, Privacy, Blocked, Data), Notification pre-prompt, Dark mode first pass (8 screens).

## Suggested build order
1. theme.ts + tab bar shell (Home, Explore, +, Activity, Profile)
2. Supabase schema + auth (email code)
3. Log flow → Post
4. Cafe page + Explore map
5. Profile + passport
6. Social (follow, comments, share)
7. Dark mode across all, then polish

Open questions: olive vs espresso primary (recommend espresso), IG handles for vendors are unverified placeholders.
