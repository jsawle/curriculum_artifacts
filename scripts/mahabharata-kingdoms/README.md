# Mahabharata kingdoms: how the data was made

Scripts used to build `data/mahabharata-kingdoms/` for `mahabharata-kingdoms.html` (Dec 2026).
They were run in a scratch folder, so the paths in them are not repository paths.

1. `georef1.py`: land/sea mask from the source map (Jijith Nadumuri Ravi, "Epic India", CC BY-SA 3.0) and a Natural Earth 10m land raster.
2. `georef3.py`: fits a 2nd-order polynomial (pixel to lon/lat) by matching the source map's land/sea to Natural Earth, plus three lake control points (Siling Co, Nam Co, Kayrakkum). Result: `polynomial_params.npy`.
3. `warp.py`: inverse fit and resampling of the source map; overlay check.
4. `labels.py`: finds the coloured kingdom names on the source map (pixel centres).
5. `points.py`: the 100 kingdom names with their pixel positions, category, and side in the war (Nadumuri Ravi, Indica Today, 2020); writes the locations.
6. `voronoi.py`: Voronoi cells in Asia South Albers Equal Area, clipped to Natural Earth land and the source map extent, capped at 400 km. Areas are then recomputed as geodesic km² on the final WGS84 polygons.
