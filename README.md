# [stocks-extension](https://extensions.gnome.org/extension/1422/stocks-extension/)
[![Actions Status: Build & Create Package](https://github.com/cinatic/stocks-extension/workflows/Build%20%26%20Create%20Package/badge.svg)](https://github.com/cinatic/stocks-extension/actions?query=workflow%3A"Build+&+Create+Package")
[![Actions Status: Build Package & Create Release](https://github.com/cinatic/stocks-extension/workflows/Build%20Package%20%26%20Create%20Release/badge.svg)](https://github.com/cinatic/stocks-extension/actions?query=workflow%3A"Build+Package+&+Create+Release")

An extension to display stock quotes in the GNOME Shell Panel.

<p align="middle">
    <img alt="projects" src="images/overview.png" width="350">
    <img alt="commits" src="images/details.png" width="350">
</p>

*stocks-extension* integrates stock quotes into your GNOME Shell Panel =)

---

## Supported / Tested Environment

This fork (`v24.2-GS42`) is tested and verified on:

| Component | Version |
| --- | --- |
| **OS** | Ubuntu 22.04.5 LTS (Jammy Jellyfish) |
| **GNOME Shell** | 42.9 (Wayland & X11) |
| **GJS** | 1.72.4 |
| **HTTP Library** | libsoup 2.4 |

## Fixes Included in This Fork

Based on `internetstaff/stocks-extension` (`v24.2-GS42`), this fork includes the following fixes:

- **Fixed Yahoo Finance `HTTP 429 Too Many Requests` (`services/yahooService.js`)**: Replaced the rate-limited Yahoo Finance `query2`/`getcrumb` API with the `tw.stock.yahoo.com` (`FinanceChartService.ApacLibraCharts`) endpoint for quotes and charts, restoring reliable data for both US stocks (e.g. `NVDA`, `QQQ`, `GOOGL`, `AAPL`) and Taiwan stocks (e.g. `0050.TW`, `2330.TW`).
- **Updated HTTP User-Agent (`helpers/fetch.js`)**: Updated the browser User-Agent string to Chrome 131.
- **Fixed Preferences Button (`components/searchBar/searchBar.js`)**: Replaced the removed `gnome-shell-extension-prefs` command (which caused `gnome-shell-extension-prefs: Command not found`) with `ExtensionUtils.openPrefs()`.

---

## Build & Local Installation

### Prerequisites

Make sure `make`, `glib-compile-schemas` (`libglib2.0-bin`), and `msgfmt` (`gettext`) are installed:

```bash
sudo apt install make libglib2.0-bin gettext
```

### Build and Install

1. Clone this repository and checkout the `v24.2-GS42` branch:

   ```bash
   git clone -b v24.2-GS42 https://github.com/Mike-Teng/stocks-extension.git
   cd stocks-extension
   ```

2. Build and install into `~/.local/share/gnome-shell/extensions/stocks@infinicode.de`:

   ```bash
   make install
   ```

   *(To build without installing, run `make build`; to remove build artifacts, run `make mrproper`.)*

3. Reload GNOME Shell so it detects the extension:
   - **Wayland**: Log out and log back in.
   - **X11**: Press `Alt`+`F2`, type `r`, and press `Enter`.

4. Enable the extension and open Preferences:

   ```bash
   gnome-extensions enable stocks@infinicode.de
   gnome-extensions prefs stocks@infinicode.de
   ```

### Other Installation Methods (Upstream)

#### Over extensions.gnome.org (EGO)

Install via the install button -> https://extensions.gnome.org/extension/1422/stocks-extension/ *(Note: EGO hosts the upstream release without this fork's fixes.)*

#### ArchLinux User Repo (thx [@flortsch](https://github.com/flortsch))

Install the package (https://aur.archlinux.org/packages/gnome-shell-extension-stocks-extension/) e.g. by using `yay`:

```bash
yay -S gnome-shell-extension-stocks-extension
```

## Data Provider

Data is cached for 10 seconds and will reload automatically; click refresh to force a fresh pull immediately.
Currently, two providers are supported:

- [Yahoo Finance](https://finance.yahoo.com/)
- [eastmoney](https://www.eastmoney.com/)

## Add Stocks

To add stocks you need the provider-related symbol / identifier. You can get them from Yahoo Finance or Eastmoney pages.

1. Open Settings (`gnome-extensions prefs stocks@infinicode.de` or click the gear icon in the extension panel)
2. Click on the `+` icon on the bottom of the first tab
3. Enter Symbol (**yahoo** e.g. `NVDA`, `AAPL`, `0050.TW`, `2330.TW`, `AHLA.DE`; **eastmoney** e.g. `1.000001`) and give it a name

![Screenshot](images/settings.png)

### Debug

```bash
dbus-run-session -- gnome-shell --nested --wayland
```
