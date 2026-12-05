# Design vs app: UI differences

Every page of `Bevvy.pdf` (1–116) compared with the app. First written after step 23, re-checked 2026-12-04 (after e6d31e0).
Only looks and layout are listed here. Missing features that need new data (hours, menus with modifiers, receipts,
notifications, Apple/Google sign-in) are left out unless they change how a screen looks.

✅ done · ◐ partly done · ☐ still open

## Part 1: patterns used everywhere

| # | Pattern | Status | What's left |
|---|---|---|---|
| P1 | **Icons** on rows, chips, meta lines | ✅ | Line-icon chevrons (`Chevron`) on rows and back buttons; Settings icon rows. The sip page keeps a text "›" inside the drink title. |
| P2 | **Action sheets** (cream sheet, icon rows, Cancel pill) | ✅ | Only permission prompts and error messages still use system `Alert` (fine). |
| P3 | **Confirm dialogs** (cream card, serif title) | ✅ | Log out, Block, Delete, Cancel sip use `showConfirm`. |
| P4 | **Form fields** (borderless, uppercase labels) | ✅ | `FieldLabel` everywhere. |
| P5 | **Segmented controls** | ✅ | Map/Search, Relevant/Recent, Order, Followers/Following, Bookmarks tabs, Featured/Feed/Following. |
| P6 | **List rows** (thumbnail, ★, chevron) | ✅ | Drink ranking, list page, cafe menu, Explore search results and Nearby (newest sip photo, or a tinted cup). |
| P7 | **Section headers** with amber "See all" | ✅ | Home, profile, cafe, event, explore. |
| P8 | **Stat cards** with dividers | ✅ | Profile, drink page, reviews summary. |
| P9 | **Avatar stacks** | ✅ | Profile "Followed by", event "going" row and Who's going stack with "+N". Cafe "Arlson and Jed logged sips here" has avatars. |
| P10 | **Empty states** (icon circle, serif title, pill) | ✅ | Explore, Reviews, Events. |
| P10b | **Loading skeletons** (pulsing grey shapes) | ✅ | `components/skeleton.tsx`: rows, cards, page. Feed, Activity, cafe, sip, event, profile, drink, list, lists, favorites, bookmarks, visits, reviews, comments, follows. Still on spinners: buttons while saving, Share preview, spot picker search. Holds still with Reduce Motion. |
| P11 | **Floating actions** | ✅ | "+ Log a sip" pill on cafe page; glass Interested / I'm going bar on events. Vendor and drink pages use in-page buttons. |
| P12 | **Detail headers** (round back, share, •••) | ✅ | |

## Part 2: screen by screen

**Sign-in and setup (p.4–6)**
- ✅ Progress bar across sign-in, code, profile, onboarding.
- ✅ Code screen: one box per digit (8), "Resend code in 0:59".
- ☐ Continue with Apple / Google (skipped: needs an Apple developer account and OAuth setup).
- ✅ Profile setup: "✓ Available" check and a photo with a camera badge.

**Onboarding (p.7–9)**
- ✅ Location step illustration (rings with a cafe pin).
- ✅ Sweetness as a real slider.

**Launch (p.1–3)** ✅ Intro overlay on every cold start: splash logo + four drink dots that ripple in a wave while the app loads; once ready the wave settles, each dot arcs out and blooms into its welcome circle with a soft landing, plus fruit-tea and milk-tea circles below so the bottom isn't empty (always behind the logo), then it fades into the app (`components/intro.tsx`). Reduce Motion: splash only. Native splash itself is unchanged (Expo Go shows its own).

**Home (p.11–14)** ✅
- ✅ Title, Following/Featured/Feed tabs and drink chips slide away when you scroll down and ease back when you scroll up, Twitter-style, no divider (also Activity's title). Following posts (photo or drink-color tile, then drink name + stars, then the description below), Featured (Happening soon, Suggested for you, Top rated), Feed tiles.
- ✅ Empty Following: Invite friends, Suggested for you, Browse Featured instead.
- ✅ "Near you" chip on the Feed (asks for location when tapped; sips at spots within 3 km).

**Sip page and comments (p.15–18)** ✅
- ✅ "1 / 3" counter and dots, three rating boxes, "Also had", meta line.
- ✅ Comments: author badge, Reply, input bar with avatar and round send.
- ✅ Heart on each comment (`comment_likes`).

**Explore (p.19–26)**
- ✅ Map/Search segmented, Recent searches, Happening soon, Browse by city, "No results" + "Can't find a cafe?".
- ✅ Nearby rows have thumbnails, area · km, a chevron and "Open"/"Closed" (Google hours, testing switch only).
- ✅ Pins are brand pink on All; a drink pill recolors every pin to that drink and matches a spot by its logged sips or the curated drinks it serves (`places.serves`; seeded cafes are coffee unless a menu or guide showed more).

**Suggest (p.27–30)**
- ✅ "Thanks!" screen.
- ✅ Map preview with "Pin on map" (saved on the suggestion as lat/lng).

**Log a sip (p.31–40)** ✅
- ✅ Cancel / Post header, "Where did you sip?", grouped cards, segmented Order, Camera/Gallery tiles, "Which event?", Visibility radio with icons.
- ◐ Review counter: limit kept at 2000, not 500 (on purpose, older notes).
- ✅ "Ready to post" summary card.

**Stamp and sip logged (p.39–42)**
- ✅ White disc, "New cafe · #42 in your passport" pill, Share stamp.
- ✅ Confetti (skipped with Reduce Motion).
- ✅ "Sip logged" screen for repeat visits with taste-profile progress.

**Favorites (p.43)** ✅ 2-column tiles, TOP 4 badge, heart button on tiles, Rearrange (up/down; sets your profile top 4).

**Share (p.44–46)** ✅ Card on a frame; Instagram Story, Save image, Copy, More. (Story saves the card and opens Instagram's story camera; posting straight in needs a Meta app ID.)

**Activity (p.58)** ✅ "New" tinted section, Follow back, Mark all read, invites/tags, action badge on each avatar.

**Profile (p.59–63, 84–89)**
- ✅ Taste card with color bar, legend, chips, locked state.
- ✅ Recent visits tiles, Visits / Lists / Bookmarks rows with icons, "Followed by", mutuals-only note.
- ✅ "You both like Ube and Matcha" line on someone else's taste card.
- ✅ Mute in the ••• sheet (hides their sips from Home Following and Feed).
- ✅ Full-screen photo viewer (p.85: dark, "1 / 3", share, author line).

**Taste profile (p.61–62)** ✅ "Where you sip", chips sized by count.

**Visits and passport (p.64–73)** ✅ Months with serif headers, map pill (visits · cafes · cities), passport booklet with holder page.

**Lists and bookmarks (p.74–80)** ✅ Mosaic grid with dashed "New list", list page (mosaic, numbers, been-to checks, Follow list, Save all), Ranked switch, visibility radio, Bookmarks with Events tab.

**Followers (p.81–83)**
- ✅ Segmented Followers / Following.
- ✅ Search box.
- ✅ Remove follower (with the confirm card) on your own Followers list.
- ✅ "Followed by …" line under names.

**Edit profile (p.84)** ✅ Uppercase labels, Home city, Instagram, photo with camera badge (change or remove).

**Settings (p.90–95)**
- ✅ Profile card with Edit profile, Preferences with appearance choice, Log out confirm, Report a bug page.
- ✅ Icon rows in grouped cards.
- ✅ Account settings page (email, sign-in method, default sip visibility, blocked, download my data, delete). ✅ "Show my sips on the map" (hides your Visits map from others).
- ☐ Notifications page (needs push notifications).
- ✅ Help page (Report a bug, Suggest a feature, FAQ, Terms, Privacy, Licenses). Terms and Privacy are drafts to review. ☐ Contact us, Rate Bevvy (need an address and a store listing).
- ✅ Preferences: big appearance preview tiles, distance unit, default city, directions app (Apple Maps / Google Maps / Waze), haptics.

**Cafe page (p.96–103)** ✅
- ✅ Area pill, big serif name over the map, "logged sips here" avatars, Happening here card, Photos row, Reviews summary + Filter sheet, Details card with icons, Menu as a side-scrolling row of drink cards (the cafe's own drinks and prices when seeded, Bevvy ratings attached, then logged drinks; no Add button, customers log a sip instead), floating Log a sip.
- ✅ Socials sheet (Instagram, TikTok, Facebook, Website with "Open"). ☐ "Latest on Instagram" photos and follower counts.
- ✅ "Save to" sheet with checkboxes for Favorites / Want to try / your lists.
- ◐ "Suggest an edit" under Details ✅; "Other branches" ☐ (left out for now: no reliable way to tell branches apart; OSM brand tag is the option).

**Pop-up vendor (p.104–105)** ✅ Header card, action tiles, Next appearance, Appearances with date column, reviews, menu.

**Drink page (p.107–109)** ✅ Color blobs, stat card, Log this drink + bookmark + share, What people say %, Most ordered, numbered ranking, Still gathering sips.
- ✅ "Nearby" filter (ranked cafes within 3 km of you).
- ✅ "Your cafe serves it? Add it to its menu" card.

**Events (p.110–116)**
- ✅ Filter chips, month headers, "Past · you went", bookmark button.
- ✅ Event rows use a gradient tile with the date and event name on it.
- ✅ Empty state.
- ✅ Event page: map header, kind pill, icon meta, Directions / Interested / Add to calendar, going row, poster, About chips, HOST badge, organizer card, floating bar.
- ✅ Who's going: overlapping avatar stack with "+N".

## Suggested order (what's left)

1. **Needs new features first:** push notifications.
