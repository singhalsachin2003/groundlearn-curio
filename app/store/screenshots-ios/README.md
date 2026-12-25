# App Store screenshots (iOS)

- `iphone/`: 6.9" iPhone, 1320 x 2868, portrait. Upload to the 6.9" slot; App Store Connect scales them for smaller iPhones.
- `ipad/`: 13" iPad, 2752 x 2064, landscape. Upload to the 13" iPad slot.

Same eight scenes on both, in upload order: the island, Molecules, Colour Studio, Body, Launch, Mirror Maze (Tinkerer), Fizz Kitchen (Explorer), All workshops.
They show the free version of 0.2.4: the seven game scenes are free labs, and All workshops shows which labs are locked.
Regenerate with `python3 -I game/scripts/store_screenshots.py <out-dir> iphone,ipad picks`. The listing text is in `../app-store-listing.md`.

- `iap-review.png`: review screenshot for the in-app purchases (Parent Corner with the 7-day trial and Unlock Everything).
- `us/iphone/`, `us/ipad/`: the same eight scenes in American English, for the English (U.S.) listing. Made with `... iphone,ipad picks us`. The US set for Google Play's US custom listing is in `../screenshots-android/us/`.
