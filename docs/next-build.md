# Next build (iOS 0.2.3 and Android 11)

On `main` since 22 Dec 2026. iOS 0.2.2 is with Apple and Android 0.2.2 (build 10) with Google, so the next upload needs
`version` 0.2.3 in `app/app.config.ts` (that also starts a new runtime version for updates).

## In the build

| Change | iOS | Android | Checked |
|---|---|---|---|
| When no ad network has an ad, "Show me" and an asked-for hint play anyway ("No ad right now, so this one is free!"). It still counts toward the 10-a-day limit. Closing an ad early still gives nothing. Hearts and double coins are unchanged | ✓ | ✓ | Browser check: 8 cases (watched, no ad, closed early, × Show me and hint) |
| SuperAwesome as the second kids-safe network on iOS, asked only when Kidoz has no ad, for both rewarded and full-screen ads | ✓ | – | Type check. The Swift is first compiled by the build |
| Kidoz on iOS now says whether a full-screen ad is loaded, and tells "no ad" apart from "closed early" (Android already did) | ✓ | – | Build |
| Full-screen ads may also come when a child starts the next level after finishing one (before, only when leaving a lab), never while a card is open | ✓ | ✓ | Browser check: iOS and Android, 5 steps each, plus Ad-free and the first 3 minutes |
| iOS full-screen ads use Android's limits: 2.5 minutes apart after a finished level (was 5), up to 8 a session (was 4). Still none in the first 3 minutes, no banner and no double-coins ad on iOS | ✓ | – | Same check |
| The double-coins offer is skipped when a full-screen ad has just come between levels, so two ads are never stacked | – | ✓ | Code |
| Promo code box in Parent Corner: `CURIO30` and the single-use codes give 30 days of Ad-free (`supabase/PROMO_CODES.md`) | – | ✓ | `game/tests/promo.py`; server tested live |
| "Have an offer code?" in Parent Corner opens Apple's own sheet; `CURIOGIFT` gives Remove Ads free, for good (500 uses, until 31 Jan 2027) | ✓ | – | `game/tests/promo.py`. Try on a phone with a sandbox code from the same offer page |

## Why SuperAwesome and not AdMob on iOS

Curio Island is in Apple's Kids Category. Guideline 1.3 allows third-party ads only where every ad creative is reviewed by
people. Kidoz and SuperAwesome do this; AdMob does not, and Kids Category apps with AdMob get rejected. Leaving the Kids
Category does not help: an app that was in it must keep meeting its rules. On 22 Dec Kidoz answered every iPhone reward
request from India with `errorCode: 10404 message: No offers` (no fill), which is what SuperAwesome is for.

## Before the iOS build: switch SuperAwesome on

The code ships with SuperAwesome off (placement ids are 0), so the build works without it.

1. Get a SuperAwesome (AwesomeAds) publisher account: https://www.superawesome.com/ (they ask publishers to get in touch).
   Add Curio Island (iOS, App Store id 6838385970) and create two placements: a **video** placement (rewarded) and an
   **interstitial** placement.
2. Put the two numbers in `app/src/config.ts` → `superAwesome.videoPlacementId` and `interstitialPlacementId`.
3. Add SuperAwesome's line to `groundlearn.com/app-ads.txt` (their dashboard gives it).
4. To try a build before the account is live, set `testMode: true` (shows SuperAwesome's test ads) and turn it off again
   before the App Store build.

The SDK is SuperAwesome 10.2.6. SuperAwesome now ships it only through Swift Package Manager, which an Expo module cannot
use, so its own prebuilt framework is kept in `app/modules/superawesome-ads/ios/SuperAwesome.xcframework` (checked
against the SHA-256 in their Package.swift). It declares Other Diagnostic Data, Advertising Data and Performance Data,
none of it linked or used for tracking. All three are already on the App Store privacy label.

## After the iOS build

1. **App Review notes:** add SuperAwesome next to Kidoz, with its ad standards page
   (https://www.superawesome.com/superawesome-ad-standards), since Apple asks for each network's documented human review.
2. **App Store text:** the line about ads names Kidoz only. Once SuperAwesome is live, change it to "a few kid-safe ads
   from Kidoz and SuperAwesome" (English) and "Kidoz और SuperAwesome के कुछ बच्चों के लिए सुरक्षित विज्ञापन" (Hindi).
3. **Privacy policy** (groundlearn.com/curio/privacy): add SuperAwesome to the list of ad networks.
4. **Test on the iPhone:** tap "Show me (ad)" a few times. With no ad from either network, the solution should play with
   "No ad right now, so this one is free!". Parent Corner → Report a problem shows both networks' reasons.

---

# Shipped: iOS 0.2.2 and Android 0.2.2 (build 10)

Everything here is on `main` (merged 14 Dec 2026). Build both apps from `main` when ready.

## In the build

| Change | iOS | Android | Checked |
|---|---|---|---|
| Store rating prompt, only when a grown-up opens Parent Corner after 8+ finished levels; 3 times ever, 120 days apart | ✓ | ✓ | Browser check of all six cases |
| Kidoz keeps its own reason when no ad comes; it shows as "last ad problem: …" in Parent Corner → Report a problem | ✓ | – | Browser check; the Swift is first compiled by the build |
| Kidoz tries to start again if it could not start at launch (before, one failed start meant no ads until the app restarted) | ✓ | – | Build |
| A reward ad gets 20 seconds to arrive instead of 15 | ✓ | – | Build |
| Kidoz SDK 10.1.5 → 11.0.0 | ✓ | – | Build |
| The App Store lists Hindi as well as English | ✓ | – | Trial prebuild: en.lproj and hi.lproj |
| The phone's Reduce Motion setting stops every bounce, bob and pop in the shell, and the hint wiggles in two labs | ✓ | ✓ | Browser check: 4 moving things → 0 |

## Kidoz SDK

- Moved from 10.1.5 to **11.0.0** (14 Dec 2026), the current Kidoz release. It is on CocoaPods too, so only the
  version in `app/modules/kidoz-ads/ios/KidozAds.podspec` changed; the calls are the same as in Kidoz's 11.0.0 sample.
- 11.0.0 needs **Xcode 26.2 or later**. If the EAS iOS build fails on the Xcode version, set `"image": "latest"`
  under `build.production.ios` in `app/eas.json` and build again.
- Kidoz replied on 14 Dec: the account, app and app-ads.txt are fine; they are adding Curio Island to their app database and
  targeted two test campaigns (interstitial and rewarded) at the account. Test on the live 0.2.1 first, then on this build.

## After the build

1. **Test on the iPhone:** tap "Show me" or "Watch an ad" a few times. If no ad comes, send a report from Parent
   Corner → Report a problem; the email's last line says why.
2. **App Store Connect → App Accessibility:** declare **Reduced Motion** for iPhone and iPad (only once this build
   is live).
3. **App Store Connect → new version 0.2.2:** add Hindi as a localisation and paste the Hindi text below; paste the
   What's New text.
4. **Play Console:** the Hindi listing and five English listing updates are saved, not sent. Send them once
   production release 8 is approved (sending earlier restarts that review).

## What's New text

**English**
> Smoother on every phone: fewer moving effects when Reduce Motion is on, and better ad loading on iPhone.

**Hindi**
> हर फ़ोन पर और बेहतर: "मोशन कम करें" चालू होने पर कम हिलती-डुलती चीज़ें, और iPhone पर विज्ञापन बेहतर लोड होते हैं।

## App Store text in Hindi (paste when adding the Hindi localisation)

**Name** (30 max): Curio Island: विज्ञान और गणित

**Subtitle** (30 max): 50+ लैब, 4–12 साल के बच्चे

**Description**

Curio Island में हर इमारत एक करके-सीखो लैब है। रंग मिलाओ, परमाणु जोड़ो, शीशों से रोशनी उछालो, सर्किट बनाओ, सिक्के गिनो और मटर के पौधे उगाओ, और तुम्हारा साथी है शेरू शेर। 4 से 12 साल के बच्चों के लिए, हिंदी और अंग्रेज़ी में।

तीन उम्र, अलग-अलग खेल
हर खिलाड़ी अपनी उम्र चुनता है और सिर्फ़ उसी के लिए बनी लैब देखता है।
• खोजी (4–7 साल): पढ़कर सुनाने वाली आवाज़, बड़ी तस्वीरें, और हारने का कोई डर नहीं। फ़िज़ किचन, सी-सॉ के जानवर, बल्ब जलाओ, घड़ी का समय, रंग मिलाओ और बहुत कुछ।
• जुगाड़ू (7–10 साल): सोचने वाली पहेलियाँ। परमाणु जोड़ो, शीशों की भूलभुलैया, मटर का संकरण, लड्डू वाली भिन्न, पाँच इंद्रियाँ, पौधे के भाग, सिक्के और छुट्टे और बहुत कुछ।
• आविष्कारक (10+ साल): असली विज्ञान और गणित। 3D में अणु बनाओ, प्रक्षेप्य छोड़ो, सर्किट जोड़ो, समीकरण संतुलित करो, और पाइथागोरस, कोशिका और चाँद को जानो।

पाँच विषयों की 50+ लैब
रंग, रसायन, भौतिकी, गणित और जीव विज्ञान, हर एक टापू के अपने कोने में।

सीखने के लिए बनाया गया
• हर लैब से पहले हल किया हुआ उदाहरण, और हर लेवल पर एक संकेत
• सर्किट का चित्र वाला रूप, लेवल के बाद क्विज़, और बड़े बच्चों के लिए असली सूत्र
• सब कुछ हिंदी और अंग्रेज़ी में
• रोज़ का खज़ाना, "आज की जिज्ञासा" चुनौती और हफ़्ते के आख़िर की रहस्य लैब
• खेलकर कमाए कपड़ों से शेरू को सजाओ, और स्टिकर और बैज इकट्ठा करो
• परिवार के साथ बाँटने के लिए प्रमाणपत्र

परिवारों के लिए
• कोई अकाउंट नहीं, कोई साइन-इन नहीं। प्रगति इसी डिवाइस पर रहती है।
• कोई ट्रैकिंग नहीं। ऐप कभी ट्रैक करने की अनुमति नहीं माँगता और विज्ञापन पहचान (advertising identifier) का इस्तेमाल नहीं करता।
• Kidoz के कुछ बच्चों के लिए सुरक्षित विज्ञापन, सिर्फ़ लेवल पूरा होने के बाद और शुरू के कुछ मिनटों में कभी नहीं। कोई बैनर नहीं। एक बार की खरीद से सब हट जाते हैं।
• खरीदारी, सेटिंग और लिंक बड़ों की जाँच के पीछे हैं
• अभिभावक कोने में हर बच्चे की प्रगति रिपोर्ट: पूरी हुई लैब, विषय, क्विज़ की सटीकता और आगे खेलने के लिए अच्छी लैब
• एक डिवाइस पर कई खिलाड़ी, हर एक की अपनी प्रगति

हर लेवल खुला
हर लैब का हर लेवल, रोज़ का खज़ाना और "आज की जिज्ञासा" मुफ़्त में खेलो। कुछ सुरक्षित विज्ञापन इसे मुफ़्त रखते हैं, और एक बार की खरीद सारे विज्ञापन हटा देती है। कोई सब्सक्रिप्शन नहीं।

Curio Island को GroundLearn ने बनाया है।

**Keywords** (100 max): विज्ञान,गणित,बच्चे,लैब,रसायन,भौतिकी,जीव विज्ञान,रंग,सर्किट,पहेली,हिंदी,सीखना

## Android: Kidoz first, AdMob as backup (branch `android-kidoz`, 15 Dec 2026)

- Kidoz SDK 11.0.0 on Android (`app/modules/kidoz-ads/android`), same publisher and token as iOS. The app asks Kidoz
  first; when Kidoz has no ad, AdMob shows one as before. Full-screen: Kidoz's loaded ad, else AdMob's. Reward: up to
  8 s for Kidoz, then up to 12 s for AdMob; a child who closes a Kidoz ad early is not shown a second ad.
- Both SDKs are on Google Play's Families self-certified ads SDK list. Kidoz adds only INTERNET and
  ACCESS_NETWORK_STATE; the AD_ID permissions stay blocked.
- Problem reports (Parent Corner → Report a problem) now carry Kidoz's and AdMob's reasons on Android too.
- Kidoz account: "Curio Island (Android)", com.groundlearn.curio, Designed for Families, ages 4 to 12 (added 15 Dec).
- **Before releasing the Android build:** update Play Console → App content → Data safety with Kidoz's data
  (Kidoz account → Google Data Safety), and send it together with the Hindi listing once production release 8 is
  approved (sending anything earlier restarts that review).
