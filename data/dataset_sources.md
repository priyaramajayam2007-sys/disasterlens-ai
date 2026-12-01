# DisasterLens AI — Dataset Sources & Integration Documentation

## Study Boundary (Fixed Pilot Corridor)

- **Area:** Ambattur–Avadi East Corridor, Chennai, Tamil Nadu, India
- **CRS:** `EPSG:4326` (WGS 84)
- **Bounding Box:** South `13.098`, West `80.128`, North `13.124`, East `80.166`
- **Scope Constraint:** Local extracts are strictly limited to this fixed pilot boundary; no national expansion or arbitrary radius selector is used.

---

## 1. OpenStreetMap (Primary Vector Infrastructure Dataset)

- **Official Source:** https://www.openstreetmap.org/
- **Access Method & Endpoint:** Cached single-pass extraction via the public Overpass instance documented on the OpenStreetMap Wiki (`https://maps.mail.ru/osm/tools/overpass/api/interpreter`). The primary `overpass-api.de` endpoint returned `502` / timeout responses during extraction testing, so extraction used the documented alternative instance and cached results locally to avoid repeated live queries.
- **License & Attribution:** Open Database License (`ODbL 1.0`). Attribution: `Map data © OpenStreetMap contributors`.
- **CRS:** `EPSG:4326`
- **Local Cached Files (Download Date: `2026-12-01`):**
  1. `public/datasets/chennai/roads/roads.geojson` (`686,242` bytes, `1,647` `LineString` features, OSM base timestamp `2026-12-01T05:26:42Z`). Retains `osm_id`, `name`, `highway`, `surface`, `lanes`, `oneway`, and raw `tags`.
  2. `public/datasets/chennai/buildings/buildings.geojson` (`1,793,796` bytes, `5,028` `Polygon` features, OSM base timestamp `2026-12-01T05:26:42Z`). Retains `osm_id`, `building`, `name`, `amenity`, `building:levels`, and raw `tags`.
  3. `public/datasets/chennai/facilities/facilities.geojson` (`21,422` bytes, `30` point/centroid features: `11` hospitals, `5` clinics, `14` schools; OSM base timestamp `2026-12-01T05:29:40Z`). Retains `osm_id`, `osm_type`, `geometry_representation` (`node_point` vs `way_centroid`), `amenity`, `name`, and raw `tags`.
- **Limitations:** Static volunteer-contributed inventory. Does not provide real-time road closures, floodwater depths, emergency shelter designations, or hospital operational readiness.

---

## 2. Copernicus DEM GLO-30 (Terrain Elevation Context)

- **Official Portal & Tile URL:** `https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/Copernicus_DSM_COG_10_N13_00_E080_00_DEM/Copernicus_DSM_COG_10_N13_00_E080_00_DEM.tif` (`12,362,785` bytes, `Last-Modified: Mon, 09 May 2022 14:04:55 GMT`, WorldDEM acquisition `2011–2015`).
- **License & Attribution:** Copernicus DEM License / ESA User License (`© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA`).
- **Coordinate Reference Systems:**
  - Horizontal CRS: `EPSG:4326` (WGS 84)
  - Vertical CRS: `EPSG:3855` (EGM2008 geoid height in meters)
- **Raster Processing Method:** System binaries (`gdalinfo`, `gdal_translate`) and Python GIS packages (`rasterio`, `PIL`) were not installed in the runtime environment. Instead, the official Cloud-Optimized GeoTIFF was read and cropped directly to the pilot bounding box in Node.js using the `geotiff` library (`scripts/fetchDatasets.ts`), preserving raw pixel values and checking `GDALNoData`.
- **Local Processed Files (Download Date: `2026-12-01`):**
  1. `public/datasets/chennai/elevation/dem_glo30_ambattur_avadi.json` (`75,177` bytes): `138 × 95` grid (`13,110` valid pixels, `0` nodata pixels; min `10.7 m`, max `37.92 m`, mean `20.37 m`).
  2. `public/datasets/chennai/elevation/dem_glo30_overlay.geojson` (`331,060` bytes): `1,395` subsampled (~90m display grid) polygons for lightweight interactive Leaflet visualization.
- **Limitations:** ~30m Digital Surface Model (DSM) that includes building roofs and tree canopy heights. Provides coarse terrain context only and **does not** represent street-level drainage micro-topography or flood depth.

---

## 3. ISRO / NRSC Bhuvan (`unavailable`)

- **Official Portal:** https://bhuvan.nrsc.gov.in/ and https://bhuvan-app1.nrsc.gov.in/bhuvandisaster/
- **Status:** `unavailable` — not downloaded or bundled.
- **Findings:** Probing `https://bhuvan-vec3.nrsc.gov.in/bhuvan/ows?service=WFS&version=1.0.0&request=GetCapabilities` returned no open flood inundation vector layers. Bhuvan disaster flood maps are interactive/WMS portal visualizations of historical events (e.g., 2015/2023 Chennai floods) governed by ISRO/NRSC Terms of Service restricting redistribution and bulk extraction without written authorization. No screenshots or synthetic flood polygons were fabricated.
- **Documentation File:** `public/datasets/chennai/flood/README.md`

---

## 4. Copernicus Sentinel-1 & Sentinel-2 (`unavailable`)

- **Official Portal:** https://dataspace.copernicus.eu/
- **Status:** `unavailable` — catalog availability verified, local imagery not downloaded.
- **Verified Catalog Scenes Intersecting `(80.14°E, 13.11°N)`:**
  - Sentinel-1 IW GRD: `S1D_IW_GRDH_1SDV_20261121T003100_20261121T003125_005558_00AA46_E249.SAFE` (`2026-11-21`)
  - Sentinel-2 L2A: `S2C_MSIL2A_20261130T050151_N0513_R119_T44PLV_20261130T094503.SAFE` (`2026-11-30`, MGRS `T44PLV`)
- **Limitations:** Downloading `.SAFE` products requires CDSE account registration and OAuth2 client credentials, and full granules (~36 MB to ~685 MB) are unsuitable for static web bundling without backend raster processing.
- **Documentation File:** `public/datasets/chennai/satellite/README.md`

---

## 5. FloodNet Supervised v1.0 (`benchmark`)

- **Official Repository:** https://github.com/BinaLab/FloodNet-Supervised_v1.0
- **Citation:** Rahnemoonfar et al. (2021), *IEEE Access* (DOI: `10.1109/ACCESS.2021.3090981`)
- **License:** `CDLA-Permissive-1.0`
- **Status:** `benchmark` — reference documentation only.
- **Scope Warning:** Aerial UAS dataset collected after **Hurricane Harvey (USA)**. It does **not** contain Chennai imagery and is strictly separated from Chennai map layers and Chennai geospatial grounding.
- **Documentation File:** `public/datasets/benchmark/floodnet/README.md`
