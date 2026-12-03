# Bevvy build plan

The order follows dependencies: each step only uses things that earlier steps built and tested.
Finish one step, test it on the phone in Expo Go, commit, then start the next.

"PDF" page numbers refer to `C:\Users\Aldrian\Documents\Bevvy.pdf`.

## Rules for every step

- **Free only.** Supabase free tier, Resend test sender, OpenStreetMap (Photon), Expo Go. No paid APIs and no domain.
- **Expo Go first.** Anything that needs a development build gets its own "Phase D" step at the end:
  Apple/Google sign-in, push notifications, on-device receipt reading, and the Android Google Maps key.
- **Database changes** go in a new file in `supabase/migrations/`. You run it by hand in Supabase > SQL Editor before testing.
- **Done means** that lint, typecheck and the bundle pass, the "Test" line below works on the phone, and the step is committed.

## Already done

| | What | PDF |
|---|---|---|
| ✅ | Theme, 5 tabs, email-code sign-in | 4–5 |
| ✅ | Log a sip (spot, drink, type, ratings, notes, order, visibility) | 31–35 |
| ✅ | Cafe search (OpenStreetMap, Manila first) and add a spot by hand | 31, 36 |
| ✅ | Cafe page v1 (rating, sips, reviews, directions, Log a sip) | 96 |
| ✅ | Explore v1 (map pins and name search) | 19–22 |

## Phase A: people (everything social depends on this)

1. ✅ **Profile setup** (PDF 6). Ask for a name and a unique @username right after the first sign-in, before the tabs.
   *Test:* sign in, get asked for a username, see "taken" on a duplicate, then land in the app. Cafe reviews show your name.
2. ✅ **Your profile page and edit profile** (PDF 59, 63, 84). Header (name, @username, sip, spot and follower counts) and your sips. Edit your name and username.
   *Test:* edit your username and see it change everywhere.
3. ✅ **Settings basics** (PDF 90–91, 47, 93). Log out with a confirm, Appearance (System/Light/Dark), and edit profile entry.
   *Test:* switch to Dark and back. Log out and log in again.
4. ✅ **Other people's profiles and follow** (plus people search in Explore, pulled forward from step 15) (PDF 85–89, 81–83). Open a profile from a review, Follow/Unfollow, and follower and following lists.
   *Test:* with a second email account, follow each other and see the counts change.

## Phase B: the social loop

5. ✅ **Home feed** (PDF 11–14). Following tab (sips from people you follow), Feed tab (all public sips), and the empty state with "Find people".
   *Test:* a sip posted on account 2 shows up on account 1's Following tab.
6. ✅ **Sip detail** (PDF 15, 17–18). Tap a sip anywhere to see it in full. Edit or delete your own sip.
   *Test:* open, edit and delete a sip.
7. ✅ **Likes and comments** (PDF 16). Needs new `likes` and `comments` tables.
   *Test:* like and comment from account 2 and see them on account 1.
8. ✅ **Activity** (PDF 58). Likes, comments and new followers, plus "Mark all read". Built from steps 4 and 7.
   *Test:* account 2's like appears in account 1's Activity.

## Phase C: richer sips and places

9. ✅ **Photos** (PDF 32–33, 96). Add up to 4 photos to a sip using Supabase Storage (free 1 GB) and expo-image-picker. They show on the sip, the feed and the cafe page.
   *Test:* post with 2 photos and see them on the cafe page.
10. ✅ **Log upgrades** (PDF 33–35). Date picker, flavor tags (the `flavors` column already exists) and price.
    *Test:* log a sip for yesterday with tags.
11. ✅ **Favorites** (PDF 42, 60). Heart a cafe on its page and see the list on your profile.
12. ✅ **Visits and passport** (PDF 10, 39–41, 64–73). Computed from your sips: history, a map of visited spots, stamps per cafe, and the "stamp collected" screen after posting.
    *Test:* log at a new cafe, get a stamp, and see it in the passport.
13. ✅ **Taste profile** (PDF 61–62). Your drink-type mix and averages, computed from your sips.
14. ✅ **Cafe page v2** (PDF 97–102). Review tags from flavors, full reviews with filters, and a menu built from the drink names people have logged.
15. ✅ **Explore v2** (PDF 19–26). Drink filter chips, a "Nearby" list over the map, search tabs (Cafes, People, Drinks), and recent searches.
16. ✅ **Suggest a spot or an edit** (PDF 27–30). Needs a `suggestions` table. You review suggestions in the Supabase dashboard for now.
17. ✅ **Lists** (PDF 74–80). Create a list of cafes, view it as a list or map, and see community lists.
18. ✅ **Drink pages** (PDF 107–109). "Ube Latte served at N cafes", based on drink names.
19. ✅ **Pop-ups, vendors and events** (PDF 28, 37, 40, 75, 105–106, 110–116). Vendor places exist already. This adds an `events` table, the event pages and logging at an event. Split in two. 19a ✅: events table, events list, event page with Interested / I'm going, Happening soon and Events search in Explore, Events here on cafe pages. 19b ✅: logging at an event with its sticker, the pop-up vendor page with appearances, and an Events tab in Bookmarks.
20. ✅ **Share cards** (PDF 44–46). Share a stamp, the passport or a monthly recap as an image (react-native-view-shot plus the share sheet).
21. ✅ **Safety and account** (PDF 48–49, 94–95). Block, report, delete account (needs an Edge Function) and report a bug.
22. ✅ **Rest of onboarding** (PDF 1–3, 7–10). Welcome slides, taste picks, location ask, suggested people and "passport ready".
23. ✅ **States and polish** (PDF 55–57). Offline, failed post (saved and retried), location off, then a dark mode pass.

## Phase D: needs a development build (free EAS tier; Apple items need a paid Apple Developer account)

24. Push notifications (PDF 50–51).
25. Sign in with Apple and Google (PDF 4).
26. Receipt scan (PDF 52–54) with on-device text reading.
27. Android Google Maps key for release builds. This may need a Google billing account, so look for a free alternative first.
