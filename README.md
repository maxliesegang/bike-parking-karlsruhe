# Fahrradparken Karlsruhe

Maps and statistics on bicycle parking in Karlsruhe and the 32 surrounding municipalities, based on OpenStreetMap. The site is in German.

**[Open the site](https://maxliesegang.github.io/bike-parking-karlsruhe/)**

| Page | Content |
| --- | --- |
| [Home](https://maxliesegang.github.io/bike-parking-karlsruhe/) | Map of all facilities, distance to the nearest one, equipment, largest facilities |
| [Analyse](https://maxliesegang.github.io/bike-parking-karlsruhe/analyse/) | Supply, quality, Bike+Ride and data completeness by region |
| [Vergleich](https://maxliesegang.github.io/bike-parking-karlsruhe/vergleich/) | OpenStreetMap compared with the city's own dataset |
| [Progress](https://maxliesegang.github.io/bike-parking-karlsruhe/progress/) | Mapped facilities and spaces since 2014 |
| [About](https://maxliesegang.github.io/bike-parking-karlsruhe/about/) | Sources and method |

## Development

Requires Node.js 20.9 or newer; CI uses 26.

```bash
git clone https://github.com/maxliesegang/bike-parking-karlsruhe.git
cd bike-parking-karlsruhe
npm install
npm run dev
```

Then open <http://localhost:3000/bike-parking-karlsruhe/>.

```bash
npm run lint                     # lint and format check
npm run lint:fix                 # fix what can be fixed automatically
npm run build                    # type-check and export to out/
node scripts/fetch-osm-data.mjs  # refresh the OSM data in data/
```

The site is a static Next.js export: pages are computed at build time from the GeoJSON files in `data/`. GitHub Actions deploys every push to `main` and refreshes the committed data on the 1st of each month.

[AGENTS.md](AGENTS.md) describes the data flow, conventions and known pitfalls.

## Contributing

Is a facility missing or wrong? Correct it in [OpenStreetMap](https://www.openstreetmap.org/), and it will appear here after the next data refresh. For code changes, open a pull request; `npm run lint` and `npm run build` should pass.

## Data and licences

| Source | Used for | Licence |
| --- | --- | --- |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Facilities and boundaries | ODbL |
| [ohsome API](https://api.ohsome.org/) | Historical OpenStreetMap figures | ODbL |
| [Stadt Karlsruhe](https://transparenz.karlsruhe.de/dataset/fahrrad-abstellanlagen) | Comparison dataset | CC BY 4.0 |
| [Wikidata](https://www.wikidata.org/) | Population of the surrounding municipalities | CC0 |

The code is under the [MIT licence](LICENSE).
