# Runtime assets and release evidence

Reviewed December 6, 2026.

- Existing Santa, sleigh, elf, pine, icon and jem6 artwork is unchanged from the verified Google-hosted v1.5.6 production package. Historical `admin/` files include Gemini-named generated artwork. Their presence is evidence of the workflow, not proof of every asset's license or ownership. The owner should retain original generation records and brand rights. No external artwork was introduced in this audit.
- Advent ornaments, presents, tree lights, snow banks and sign illustrations are drawn from packaged JavaScript/SVG; no image-generation service runs at runtime.
- Audio origins, licenses and modifications are listed in [sounds/CREDITS.md](../sounds/CREDITS.md), included in the ZIP. The blower attribution names Work With Sounds / Werstas and CC BY 4.0. Other sound credits identify CC0 recordings and the public-domain tune with its soundfont license. Original upstream licensing was not independently re-cleared for this release; the sounds are byte-identical to production.
- Numeral outlines and the popup font derive from Playfair Display, copyright 2017 The Playfair Display Project Authors. The complete SIL OFL accompanies the font in `fonts/OFL.txt` and the ZIP.
- The existing subset retained the reserved font-family name. This audit renamed its internal family, unique identifier, full name and PostScript name to **Santa Numerals**. The existing filename remains for compatibility. Copyright/license metadata remains intact. Every WOFF table except `name` and the `head` checksum adjustment is byte-identical to the starting font, preserving all glyph shapes and metrics. The popup already references the CSS family Santa Numerals.
- `images/icon512.png` is actually 128×128 and is not packaged. Use `images/icon128.png` for the store's 128×128 icon. The existing 440×280 promotional image has the advertised dimensions; current screenshots must reflect the final release.

The final audit and publication handoff are in [FINAL-RELEASE-AUDIT.md](reviews/FINAL-RELEASE-AUDIT.md). No external assets, telemetry or runtime dependencies were added.
