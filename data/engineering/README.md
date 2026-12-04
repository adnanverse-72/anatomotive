# Vehicle engineering research database

One JSON file per vehicle. Each field is a fact taken from a named source, with a short verbatim quote.

- `confidence`:
  - `verified`: stated on a manufacturer page or press release (or a verbatim reprint of one, marked `manufacturer-reprint`).
  - `reported`: stated by a reputable secondary source only.
  - `derived`: arithmetic or direct reading of verified facts (the note explains it).
- `notStated` lists what the sources consulted do not give. The 3D models must not invent those details; they are drawn generically and labelled as such.
- Nothing here is factory CAD. Geometry built from these facts is an engineering visualisation.
