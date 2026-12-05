# Brochure

A 22-page A5 field-notebook brochure for the tool: `what-can-i-build-here-brochure.pdf`.
The live site serves the same file at `/brochure.pdf` (a copy in `app/public/`).

- `brochure.html` is the source. The sketches are drawn by its own script at load time.
- `case-data.js` holds the OpenStreetMap geometry for the four case-study towers (from `app/public/data`).
- `img/cases/` holds screenshots of the app: each tower's outline loaded as a design file, on an approximate plot rebuilt from the gaps in `app/NOTES.md` ("Reality check").

The case studies test our engine, not the buildings. Every plot is a guess from map data.

Print it again (Chrome, from this folder):

```
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --no-pdf-header-footer \
  --virtual-time-budget=5000 --print-to-pdf="$PWD/what-can-i-build-here-brochure.pdf" "file://$PWD/brochure.html"
cp what-can-i-build-here-brochure.pdf ../app/public/brochure.pdf
```
