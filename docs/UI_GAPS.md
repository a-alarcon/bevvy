# Design vs app: UI differences

Every page of `Bevvy.pdf` (1–116) compared with the app. First written after step 23, re-checked 2026-12-04 (after e6d31e0).
Only looks and layout are listed here. Missing features that need new data (hours, menus with modifiers, receipts,
notifications, Apple/Google sign-in) are left out unless they change how a screen looks.

✅ done · ◐ partly done · ☐ still open

## Part 1: patterns used everywhere

| # | Pattern | Status | What's left |
|---|---|---|---|
| P1 | **Icons** on rows, chips, meta lines | ◐ | SymbolView icons on profile rows, cafe details, event meta, photo tiles, sheets. Still a text "›" in Settings, Explore rows, cafe rows, sip page; Settings rows have no icons. |
| P2 | **Action sheets** (cream sheet, icon rows, Cancel pill) | ✅ | Only permission prompts and error messages still use system `Alert` (fine). |
| P3 | **Confirm dialogs** (cream card, serif title) | ✅ | Log out, Block, Delete, Cancel sip use `showConfirm`. |
| P4 | **Form fields** (borderless, uppercase labels) | ✅ | `FieldLabel` everywhere. |
| P5 | **Segmented controls** | ✅ | Map/Search, Relevant/Recent, Order, Followers/Following, Bookmarks tabs, Featured/Feed/Following. |
| P6 | **List rows** (thumbnail, ★, chevron) | ◐ | Done on drink ranking, list page, cafe menu. Explore search results and Nearby still plain. |
| P7 | **Section headers** with amber "See all" | ✅ | Home, profile, cafe, event, explore. |
| P8 | **Stat cards** with dividers | ✅ | Profile, drink page, reviews summary. |
| P9 | **Avatar stacks** | ◐ | Profile "Followed by", event "going" row. Cafe "Arlson and Jed logged sips here" has avatars. Event Who's going has no overlapping stack + "+32". |
| P10 | **Empty states** (icon circle, serif title, pill) | ◐ | Done on Explore "No results" and Reviews "No reviews match". Events "No events right now" is plain text with a text link. |
| P11 | **Floating actions** | ✅ | "+ Log a sip" pill on cafe page; glass Interested / I'm going bar on events. Vendor and drink pages use in-page buttons. |
| P12 | **Detail headers** (round back, share, •••) | ✅ | |

## Part 2: screen by screen

**Sign-in and setup (p.4–6)**
- ☐ Progress bar across sign-in, code, profile, onboarding.
- ☐ Code screen: six digit boxes, "Resend code in 0:24" (one text field now).
- ◐ Profile setup: "✓ Available" check is done; no camera badge / photo.

**Onboarding (p.7–9)**
- ☐ Location step illustration (rings with a cafe pin).
- ☐ Sweetness as a real slider (5 tap points now).

**Home (p.11–14)** ✅
- ✅ Following posts, Featured (Happening soon, Suggested for you, Top rated), Feed tiles.
- ✅ Empty Following: Invite friends, Suggested for you, Browse Featured instead.
- ☐ "Near you" drink chip (Home doesn't ask for location).

**Sip page and comments (p.15–18)** ✅
- ✅ "1 / 3" counter and dots, three rating boxes, "Also had", meta line.
- ✅ Comments: author badge, Reply, input bar with avatar and round send.
- ☐ Heart on each comment.

**Explore (p.19–26)**
- ✅ Map/Search segmented, Recent searches, Happening soon, Browse by city, "No results" + "Can't find a cafe?".
- ◐ Nearby rows show area · km, no "Open" (needs hours) and no thumbnails.

**Suggest (p.27–30)**
- ✅ "Thanks!" screen.
- ☐ Map preview with "Pin on map".

**Log a sip (p.31–40)** ✅
- ✅ Cancel / Post header, "Where did you sip?", grouped cards, segmented Order, Camera/Gallery tiles, "Which event?", Visibility radio with icons.
- ◐ Review counter: limit kept at 2000, not 500 (on purpose, older notes).
- ☐ "Ready to post" summary card.

**Stamp and sip logged (p.39–42)**
- ✅ White disc, "New cafe · #42 in your passport" pill, Share stamp.
- ☐ Confetti.
- ☐ "Sip logged" screen for repeat visits with taste-profile progress.

**Favorites (p.43)** ✅ 2-column tiles, TOP 4 badge. ☐ Heart button on tiles, reorder.

**Share (p.44–46)** ◐ Card on a frame, one Share button. ☐ Separate Instagram Story / Save image / Copy buttons.

**Activity (p.58)** ◐ "New" tinted section, Follow back, Mark all read, invites/tags done. ☐ Small action badge (heart, comment, person) on each avatar.

**Profile (p.59–63, 84–89)**
- ✅ Taste card with color bar, legend, chips, locked state.
- ✅ Recent visits tiles, Visits / Lists / Bookmarks rows with icons, "Followed by", mutuals-only note.
- ☐ "You both like Ube and Matcha" line on someone else's taste card.
- ☐ Mute in the ••• sheet (Share, Copy link, Block, Report exist).
- ☐ Full-screen photo viewer (p.85: dark, "1 / 3", share, author line).

**Taste profile (p.61–62)** ✅ "Where you sip", chips sized by count.

**Visits and passport (p.64–73)** ✅ Months with serif headers, map pill (visits · cafes · cities), passport booklet with holder page.

**Lists and bookmarks (p.74–80)** ✅ Mosaic grid with dashed "New list", list page (mosaic, numbers, been-to checks, Follow list, Save all), Ranked switch, visibility radio, Bookmarks with Events tab.

**Followers (p.81–83)**
- ✅ Segmented Followers / Following.
- ☐ Search box, "Followed by …" line under names.
- ☐ Remove follower (with the confirm card).

**Edit profile (p.84)** ◐ Uppercase labels, Home city, Instagram. ☐ Photo with camera badge (needs profile photos).

**Settings (p.90–95)**
- ✅ Profile card with Edit profile, Preferences with appearance choice, Log out confirm, Report a bug page.
- ☐ Icon rows in grouped cards.
- ☐ Account settings page (email, sign-in methods, default visibility, blocked, download data, delete).
- ☐ Notifications page (needs push notifications).
- ☐ Help page (Contact, FAQ, Rate, Terms, Privacy, Licenses).
- ☐ Preferences: big appearance preview tiles, distance unit, default city, directions app, haptics.

**Cafe page (p.96–103)** ✅
- ✅ Area pill, big serif name over the map, "logged sips here" avatars, Happening here card, Photos row, Reviews summary + Filter sheet, Details card with icons, Menu with "+ Add", floating Log a sip.
- ☐ Socials sheet (Instagram, TikTok, Facebook, Website with "Open"). Only Instagram now.
- ☐ "Save to" sheet with checkboxes for Favorites / Want to try / your lists (separate buttons now).
- ☐ "Suggest an edit" and "Other branches" under Details.

**Pop-up vendor (p.104–105)** ✅ Header card, action tiles, Next appearance, Appearances with date column, reviews, menu.

**Drink page (p.107–109)** ✅ Color blobs, stat card, Log this drink + bookmark + share, What people say %, Most ordered, numbered ranking, Still gathering sips.
- ☐ "Nearby" filter (no location on this page).
- ☐ "Your cafe serves it? Add it to its menu" card.

**Events (p.110–116)**
- ✅ Filter chips, month headers, "Past · you went", bookmark button.
- ◐ Event rows use a colored date tile, not the gradient tile with the event name on it.
- ◐ Empty state is plain text (see P10).
- ✅ Event page: map header, kind pill, icon meta, Directions / Interested / Add to calendar, going row, poster, About chips, HOST badge, organizer card, floating bar.
- ☐ Who's going: overlapping avatar stack with "+32 and more".

## Suggested order (what's left)

1. **Small polish:** icon rows + chevron icon instead of "›" (P1), Events empty state (P10), comment hearts, Activity avatar badges.
2. **Followers:** search box and Remove follower.
3. **Cafe:** "Save to" sheet, socials sheet.
4. **Settings:** Account settings and Help pages, Preferences tiles.
5. **Sign-in polish:** progress bar, digit boxes, onboarding slider.
6. **Needs new features first:** profile photos, push notifications, opening hours, confetti.
