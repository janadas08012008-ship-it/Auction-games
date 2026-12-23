# FIELD AUCTION

A mobile-first pure multiplayer auction game, with a reviewed item-rating catalogue.

## Game features in this MVP
- Create an auction room and share its six-character code.
- Join a room from another device when Firebase is configured.
- Live room state using Firebase Realtime Database.
- Host starts the auction and advances to the next item.
- Starting bid equals the item's points; each later bid increases by the room increment.
- Highest bidder wins when the host advances; an item with no bids is recorded as **Unsold**.
- Late joiners are spectators.
- Host handover is attempted automatically when the host disconnects.
- Wallet, bid activity, player list, wins and final leaderboard.
- Responsive layout for phones and desktop.

## Run locally / publish
The site is static HTML/CSS/JavaScript. GitHub Pages can host it:
1. Open repository **Settings → Pages**.
2. Choose **Deploy from a branch**, branch `main`, folder `/ (root)`, then Save.
3. Wait for the Pages build and open the published URL.

## Enable cross-device multiplayer
The game has Firebase Realtime Database support. Until Firebase is configured, it displays **LOCAL DEMO**; that mode is only a single-device preview and is not online multiplayer.

1. Create a Firebase project and register a Web app.
2. Copy the Firebase web configuration into `FIREBASE_CONFIG` at the top of `app.js`.
3. Enable **Authentication → Anonymous**.
4. Create a **Realtime Database** and copy its database URL into `FIREBASE_CONFIG.databaseURL`.
5. Configure database rules. The open test rules below are only for a private prototype and are not safe for public launch:

```json
{
  "rules": {
    "rooms": {
      "$room": {
        ".read": true,
        ".write": true
      }
    }
  }
}
```

A production multiplayer release needs server-side bid validation, host authorization, room membership checks, anti-spam limits and secure database rules. Do not use open test rules for a public game.

## Rating catalogue
The repository README and schema describe reviewed public-source ratings. The game currently shows **Pending** when an item's reviewed rating sources are not included. Do not invent ratings or treat missing data as zero. The intended score is the average of available reviewed source ratings after normalizing each source to a 0–10 scale. No Gemini/OpenAI rating API is required.

The current in-game sample lots are placeholders for testing the auction flow. Replace them with approved catalogue entries before a public tournament.

All coins and points are virtual game scores only. No real-money transactions.
