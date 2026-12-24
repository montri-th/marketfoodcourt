# Handoff — CityMETER · Market and Food Court

Read in this order: `../AGENTS.md` (rules) → `../PRODUCT_STATEMENT.md` (who and what) → `../DATA_METHOD.md` (how each figure is made) → `product-brief.json` (the same facts for a machine) → `VERIFICATION.md` (what was checked, and what was not).

- `npm test` before any change; one task at a time; keep the family rules of `../AGENTS.md`.
- What belongs to this dataset: `../js/dataset.js`, `../scripts/build-data.py`, `../data/` and the documents. The rest of `../js/` is the code of the demo kind (“many points”, from CityMETER · Grocery 0.5.2) and `../js/shell/` is the shared shell (never edited here).
- The page shows every listing of the research register, each under its status (at the owner's request). Before changing a word on the page, read “This dataset” in `../AGENTS.md`: the unit is a listing in the research register, the two opening figures stay side by side, and no listing is called open or verified on the strength of being listed.
- Data changes are made in the research register, published by CityMETER · Shopping Center, then rebuilt here with `../scripts/build-data.py` against new receipts (`PINS`).
- Not done yet, and not to be done without the owner's approval: creating the repository, publishing, and adding the demo to the family menu (the family sync of its round).
