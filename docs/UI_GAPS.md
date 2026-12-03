# Design vs app: UI differences

Every page of `Bevvy.pdf` (1–116) compared with the app as built through step 23.
Only looks and layout are listed here. Missing features that need new data (hours, menus with modifiers, receipts,
notifications, Apple/Google sign-in) are left out unless they change how a screen looks.

## Part 1: patterns used everywhere (fix once, every screen improves)

| # | Pattern | Design | App now |
|---|---|---|---|
| P1 | **Icons** | Almost every row, chip and meta line has a thin line icon: Settings rows, profile Visits/Lists/Bookmarks, cafe details, event date/place lines, sip meta (visibility, order, date), action sheets. | Mostly text only; rows end in a "›" character. |
| P2 | **Action sheets** | Cream glass sheet with icon rows (Share sip, Copy link, Save, Mute, Report in red) and a separate Cancel pill (p.17–18, 89). | System `Alert` menus. |
| P3 | **Confirm dialogs** | Centered cream card: serif title, short text, big colored button, plain Cancel (Log out p.47, Block p.49, Delete p.48, Remove follower p.83). | System `Alert` boxes. |
| P4 | **Form fields** | No border: soft cream rounded fields, small uppercase labels ("NAME *", "INSTAGRAM"), helper text under. | Bordered boxes with bold labels. |
| P5 | **Segmented controls** | Pill track with a white sliding pill: Map/Search, List/Map, Relevant/Recent, Dine-in/Takeout/Delivery, Followers/Following. | Mostly chip rows or plain tabs. |
| P6 | **List rows** | Grouped card; each row has a gradient square thumbnail, two lines of text, ★ rating on the right and a chevron; "See all N" centered in amber. | Plain rows, often no thumbnail, rating or chevron. |
| P7 | **Section headers** | Serif heading with amber "See all" on the right. | Serif heading, "See all" only in some places. |
| P8 | **Stat cards** | One rounded card, numbers in serif, small labels, thin vertical dividers (profile, drink page, reviews). | Similar numbers but no single card with dividers in places. |
| P9 | **Avatar stacks** | Overlapping avatars + "Followed by Jed, Steven and 12 others", "Arlson, Jed and 40 others going". | Text only. |
| P10 | **Empty states** | Icon in a tinted circle, serif title, one line, small pill button (no results, no events, no reviews match). | Small grey text. |
| P11 | **Floating actions** | Dark "+ Log a sip" pill floating bottom right on cafe, vendor and drink pages; glass bar with Interested / I'm going on event pages. | Buttons inside the page content. |
| P12 | **Detail headers** | Round back button left, round share and ••• buttons right, small serif title centered. | Back and sometimes •••, rarely share. |

## Part 2: screen by screen

**Sign-in and setup (p.4–6)**
- Progress bar at the top across sign-in, code, profile and onboarding.
- Code screen: six separate digit boxes and "Resend code in 0:24".
- Profile setup: camera badge on the avatar, "@" inside the username field with "✓ Available" on the right.

**Onboarding (p.7–9)**
- Location step: illustration of rings with a cafe pin and colored dots.
- Sweetness: a real slider (we have 5 tap points).

**Home (p.11–14)**
- Following tab sips as posts: header "Arlson logged a drink · Matchabar · 2h", photo tile, serif drink name with stars, flavor chips, ♡ and comment counts.
- Featured tab: big gradient "Happening soon" card with date badge, "Suggested for you" drink tiles, "Top rated all time".
- Feed tab: drink chips ("Near you", Matcha, Ube…), tall tiles with a distance pill and a glass label at the bottom.
- Empty Following: avatar cluster illustration, "Invite friends" button, "Suggested for you" people cards, "Browse Featured instead".

**Sip page and comments (p.15–18)**
- Photo counter "1 / 3", cafe name as a glass pill on the photo, dots under it.
- Three small rating boxes (Taste ★5, Value ★4, Ambiance ★4).
- "Also had …" box, and a meta line with icons (Mutuals · Dine-in · date).
- Comments: AUTHOR badge, heart on each comment, Reply, input bar with your avatar and a round send button.

**Explore (p.19–26)**
- Map and Search as one segmented control.
- Nearby rows: "Specialty coffee · 0.4 km · Open".
- Search start: Recent searches with icons, Happening soon cards, Browse by city gradient tiles.
- Results: thumbnails, ★ and chevrons; "No results" state with a "Can't find a cafe?" card.

**Suggest (p.27–30)**
- Map preview with a "Pin on map" button; "Thanks!" screen with a big green check.

**Log a sip (p.31–40)**
- Header with Cancel and Post pills; "Where did you sip?" serif title with a Nearby list.
- Grouped cards: Sip details (Date row, Order as a segmented control), Rating (star rows), Review with a 0/500 counter.
- Photos as Camera and Gallery tiles.
- "Which event?" as a radio list; "Ready to post" summary card and Visibility as a radio list with icons.

**Stamp and sip logged (p.39–42)**
- Confetti; the stamp on a big white disc; a pill "New cafe · #42 in your passport"; "Share stamp" link.
- "Sip logged" screen for a repeat visit, with taste-profile progress.

**Favorites (p.43)**: 2-column gradient tiles with a "TOP 4" badge and a heart button.

**Share (p.44–46)**: dark backdrop, the card on a gradient frame, "Share to Instagram Story" pill with Save image / Copy / More.

**Activity (p.58)**: small action badge on each avatar (heart, comment, person), "New" in a tinted card, "Follow back" pill.

**Profile (p.59–63, 84–89)**
- Taste card: stacked color bar, legend, flavor chips; locked state "Log 2 more sips to unlock" with progress.
- Recent visits as big tiles with stars; Visits / Lists / Bookmarks rows with icons and counts.
- Other people: "Followed by" avatar stack, "You both like Ube and Matcha", mutuals-only lock note.

**Taste profile (p.61–62)**: tinted top card, "Where you sip" bars, flavor chips sized by how often you pick them.

**Visits and passport (p.64–73)**
- History grouped by month with serif headers.
- Map: bottom pill "128 visits · 41 cafes · 6 cities".
- Stamp detail sheet; passport holder page as a small table.

**Lists and bookmarks (p.74–80)**
- Lists as a 2-column grid of 2×2 mosaics with a dashed "New list" tile.
- List page: big mosaic header, numbered rows, quoted notes, a check on spots you've been to, "Follow list" and "Save all".
- New list: visibility as radio cards, "Ranked list" switch.
- Bookmarks: dark date tiles for events.

**Followers (p.81–83)**: segmented "248 Followers / 132 Following", search box, Remove follower.

**Edit profile (p.84)**: camera badge, uppercase field labels.

**Settings (p.90–95)**: profile card at the top with "Edit profile", icon rows in grouped cards, Account settings page, Preferences with big appearance tiles, Help page.

**Cafe page (p.96–103)**
- Area pill above a big serif name over the map; "Arlson and Jed logged sips here" with avatars.
- Pink "Happening here" event card; Photos row.
- Reviews summary: big 4.8, 5-to-1 bar chart, three rating boxes; Relevant/Recent segmented + Filter sheet.
- Details card with icons; "Save to" sheet with checkboxes.

**Pop-up vendor (p.104–105)**: pink header card with avatar, four action tiles (Instagram, Save, Favorite, Share), "Next appearance" card, Appearances with a date column.

**Drink page (p.107–109)**: soft color blobs in the header, stat card, round bookmark and share next to "Log this drink", "What people say" chips with %, numbered cafe ranking.

**Events (p.110–116)**
- Event rows with a gradient image tile carrying the name, round bookmark button.
- Event page: map header with pin, kind pill, icon meta lines, "going" avatar row, poster, About chips, HOST badge on vendors, organizer card, avatar stack in Who's going, floating glass Interested / I'm going bar.

## Suggested order

1. **Part 1 patterns P1–P7.** Shared components (icon rows, action sheet, confirm dialog, fields, segmented control, list row). Biggest visual change for the least code.
2. **Home and sip page.** The screens people see most.
3. **Profile, Explore, Log a sip.**
4. **Cafe, event, drink, lists.**
5. **Everything else.**
