# FIELD AUCTION — Approved Rating Catalogue

This repository stores the manually reviewed item catalogue used by FIELD AUCTION.

## Categories
- Cricket
- Movies
- Football
- Cars
- Other

## Important
- No ratings are fabricated or filled with placeholder values.
- Empty category files mean there are currently no approved items in that category.
- An administrator must check each public source and its evidence URL before marking a record reviewed.
- Missing or inaccessible ratings must remain missing; they must never be entered as zero.
- This repository stores catalogue data only. It does not provide automatic scraping or automatic source verification.

## Rating method
FIELD AUCTION uses the average of available reviewed source ratings, normalized to a 0–10 scale. The game applies its configured minimum/maximum rules and rounding. Do not pre-fill a calculated score unless the game integration explicitly requires it.

## Files
- `ratings/cricket.json`
- `ratings/movies.json`
- `ratings/football.json`
- `ratings/cars.json`
- `ratings/other.json`
- `schema/item.schema.json`

## Updating
1. Check the source page yourself.
2. Add the source's displayed rating, its maximum scale, and the exact HTTPS evidence URL.
3. Mark a source and item as reviewed only after checking them.
4. Commit the JSON update.
5. The game should only load approved records and should show pending/unavailable data as pending.

All coins and points in FIELD AUCTION are virtual game scores only; this catalogue has no real-money value.
