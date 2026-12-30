# Land listings site

A static listings site: plain HTML, CSS and JavaScript, with all listing data in JSON files.
No build step and no database. Any web server can host it.

## Files

```
index.html            page shell (header, filters, cards/table/map, detail popup)
assets/style.css      all styling
assets/app.js         loads the data, filters, sorts, renders cards, table and map
data/index.json       the list of district files, with counts and map centres
data/cities/<x>.json  one file per district: { "district": "...", "listings": [ ... ] }
```

The page reads `data/index.json` first, then loads every file it lists. A new district
appears on the site as soon as its file is added to `data/index.json`. Nothing in the
HTML, CSS or JavaScript has to change.

## Add a new city or district

1. Copy `data/cities/jaipur.json` to `data/cities/<new-district>.json` and replace the listings.
   Use the same field names (below). The file name must be lower case, with dashes for spaces.
2. Open `data/index.json` and add one entry to `cities`:

```json
{
  "district": "Sawai Madhopur",
  "district_hi": "सवाई माधोपुर",
  "count": 12,
  "center": [26.02, 76.34],
  "price_per_bigha_lakh_median": 42.5,
  "file": "data/cities/sawai-madhopur.json"
}
```

3. Upload both files. Refresh the page. The district shows up in the district filter,
   the district grid, and the map.

To add a whole new state later, add a `state` field to each listing and to the index
entry; the page ignores fields it does not know.

## Listing fields

| field | meaning |
| --- | --- |
| `code` | seller's listing code, unique |
| `title` | short text title (the page also builds its own title) |
| `type` | Agriculture Land, Industrial Land, Residential Plots, Office & Showroom, Farmhouse & Estate |
| `district`, `district_hi` | district in English and Hindi |
| `city`, `city_hi` | village or town, English and Hindi |
| `tehsil`, `tehsil_hi` | tehsil, English and Hindi |
| `area_bigha` | area in bigha (1 bigha = 2,529.31 sq m) |
| `area_hectare` | area in hectare |
| `area_sqm` | area in square metres |
| `area_input`, `unit` | area exactly as the seller gave it |
| `price` | asking price in rupees, 0 when not shared |
| `price_per_bigha_lakh` | price divided by area, in lakh per bigha |
| `road` | road width, when the seller gave one |
| `seller` | land_owner, broker, builder, related_person |
| `verified` | true / false |
| `features` | array of short feature labels |
| `lat`, `lon` | map location |
| `listed` | date the listing was added (YYYY-MM-DD) |
| `desc` | seller's note, with phone numbers removed |
| `flags` | `price_missing`, `rate_suspect` |

`rate_suspect` marks an entry whose asking price does not match its area. The page shows
those as "rate to confirm" and leaves them out of the median rate.

## Updating from a seller CSV

`tools/build_data.py` rebuilds every district file from a CSV export:

```
python3 tools/build_data.py <input.csv>
```

It normalises Hindi and English district names, converts mixed area units to bigha and
hectare, drops duplicate rows, removes phone numbers from seller notes, flags implausible
rates, and rewrites `data/index.json` and `data/cities/*.json`.

## Notes

- Map tiles come from OpenStreetMap; the map library is Leaflet, loaded from unpkg.
- One bigha is taken as 2,529.31 sq m (0.2529 hectare).
- Prices are seller asking prices, not valuations.
