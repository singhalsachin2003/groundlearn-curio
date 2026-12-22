# Wording for the optional parent email (Curio Island)

## Privacy page (groundlearn.com/curio/privacy), add this section
**Parent email (optional).** When a grown-up buys Ad-free, the app asks, behind the grown-up check, whether they would like to share an email address. It is optional and the purchase works without it. We use it only to send the grown-up news about Curio Island and GroundLearn. It is never asked of the child, never shown in the game, never used for ads, and never shared or sold. It is stored securely with our database provider (Supabase). To have it deleted, write to the support address on the Play listing.

## Play Console > App content > Data safety
- Collects data: Yes
- Data type: Personal info > Email address
- Collected: Yes. Shared: No.
- Optional: Yes, users can choose whether to provide it.
- Purposes: Developer communications
- Processed ephemerally: No. Encrypted in transit: Yes.
- Deletion: users can request deletion (give the support email).
- Keep the existing answers about ads (child-directed, non-personalised) and no advertising ID.

# Wording for promo codes (Curio Island, Android)

## Privacy page (groundlearn.com/curio/privacy), add this section
**Promo codes.** A grown-up can type a promo code in Parent Corner (behind the grown-up check) for a free period of Ad-free. To check the code, the app sends the code and a random number the app already uses for purchases (it is not linked to a name, email, phone or advertising ID) to our server. We keep the code, that random number and the date, only to stop a code being used more often than it allows. Nothing is asked of the child, and nothing is used for ads.

## Play Console > App content > Data safety
- Add: Device or other IDs > "Device or other IDs" (the random purchase ID), Collected: Yes, Shared: No (RevenueCat already receives it for purchases, as a service provider).
- Optional: Yes (only if a code is typed). Purposes: App functionality. Encrypted in transit: Yes.
- If that data type is already declared for purchases through RevenueCat, no new row is needed.
