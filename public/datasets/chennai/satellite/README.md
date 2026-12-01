# Copernicus Sentinel-1 & Sentinel-2 Satellite Imagery (Chennai)

- **Official Portal:** https://dataspace.copernicus.eu/
- **Status:** `unavailable` (catalog metadata verified; local `.SAFE` raster imagery not downloaded)
- **Verified Catalog Scenes Intersecting Chennai (`POINT(80.14 13.11)`):**
  - **Sentinel-1 (C-band SAR, IW GRD):** `S1D_IW_GRDH_1SDV_20261121T003100_20261121T003125_005558_00AA46_E249.SAFE` (`2026-11-21`, ~36 MB+ products)
  - **Sentinel-2 (Multispectral L2A, 10m/20m/60m):** `S2C_MSIL2A_20261130T050151_N0513_R119_T44PLV_20261130T094503.SAFE` (`2026-11-30`, MGRS tile `T44PLV`, ~685 MB L1C / L2A granule)
- **Authentication Required:** Downloading Sentinel-1/2 products or using Sentinel Hub / openEO APIs requires free user registration on `dataspace.copernicus.eu` and OAuth2 client credentials (`client_id` + `client_secret`) via `https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token`.
- **Policy:** Never store CDSE credentials inside `public/`. Any future raster integration must authenticate via backend environment variables.
