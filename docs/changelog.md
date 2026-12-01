# Changelog

## 1.0.36
- **Fleet Multi-Switch Dante AV Profile (`🎵 Dante AV Profile`)**:
  - Added a network-wide **Fleet Dante AV Profile** optimizer (available in the **VLANs Matrix**, per-row `🎵 Dante` quick button, and **Switch Overview**) to deploy full Audinate Dante & AES67 standards across multiple AOS-CX and AOS-S switches in one workflow, with a **2-switch pilot mode** (`🧪 Pilih 2 Switch Uji Coba`).
  - Automatically detects Audio / Sound VLANs configured via AOS-CX `description` (e.g. `description Sound`) as well as `name`, maps **DSCP `56` (PTP) → Queue 7**, **DSCP `46` (Audio) → Queue 6**, and **DSCP `8` (CS1 Control/Low) → Queue 1**, applies Strict Priority (`dante_strict`), disables EEE on copper audio ports, and locks **1 Core Switch as the sole IGMP Querier**.
- **Audinate AES67 SAP Discovery (`239.255.255.255`) Recognition & Template Fixes**:
  - Recognizes `ip igmp static-group 239.255.255.255` (UDP 9875) as standard **Audinate AES67 SAP Discovery** (`📢 AES67 SAP` info badge instead of a false-positive static-group warning) and provides a 1-click Core Switch option (`ip igmp querier interval 30` + `ip igmp static-group 239.255.255.255`) inside Dante AV Profile.
  - Updated **Switch Templates & `.cfg` Exports** to preserve AOS-CX VLAN `description` lines, include `DSCP 8 → Queue 1`, and automatically emit `no ip igmp querier` on Aruba AOS-S access switches when Querier is unchecked so newly provisioned switches never conflict with the Core Querier.

## 1.0.35
- **1-Click NDI & Pro-AV Multicast Profile (`🎬 NDI Multicast Profile`)**:
  - Added a network-wide **NDI Multicast Profile** optimizer (available in the **VLANs Matrix** and per-switch **VLANs** tab) to roll out **IGMP Snooping** across every switch carrying an NDI / Multimedia / Audio VLAN, designate **1 Core Switch as the sole IGMP Querier**, automatically disable extra queriers on access switches (including AOS-S default `ip igmp` queriers), and optionally test on **2 pilot switches first** (`🧪 Pilih 2 Switch Uji Coba`).
- **Duplicate IGMP Querier & `ip igmp static-group` Health Warnings (0% SSH)**:
  - Parses `ip igmp static-group` / `ip igmp snooping static-group`, AOS-CX `ip igmp snooping querier`, and AOS-CX VLAN `description` lines (e.g. `description Multimedia`, `description Sound`) directly from cached `running-config` (including automatic startup enrichment of saved snapshots).
  - Warns when **more than one switch acts as IGMP Querier** on the same VLAN within an L2 domain (`Multiple IGMP queriers`), warns when `ip igmp static-group` forces continuous multicast forwarding, highlights partial IGMP coverage (`IGMP X/Y`) and missing-IGMP switch cells in amber on the **VLAN Matrix**, and supports 1-click `no ip igmp static-group` cleanup.

## 1.0.34
- **Native Switch PoE Scheduler (`⏰ PoE Schedule`)**:
  - Schedule automatic PoE power control directly inside **Aruba AOS-CX** (`job` + `schedule`) and **Aruba AOS-S / ProCurve** (`job ... at ... on ... config-save`) switches so schedules execute autonomously on the switch hardware even when MySwitch and the PC are powered off.
  - Supports **Window (`PoE ON` → `PoE OFF`, including overnight windows crossing midnight)**, **PoE ON Only**, **PoE OFF Only**, and **Scheduled PoE Power-Cycle / Restart**, with full custom recurrence: **any custom combination of days (`Minggu`–`Sabtu`, e.g. Saturday only, Weekdays, Weekend)**, **Daily**, **Monthly (`1–31`)**, or **One-Time Date (`YYYY-MM-DD`)**.
  - Zero-extra-SSH parser reads existing PoE schedules from `running-config`, surfaces them in **Switch Overview** (`⏰ PoE Schedules`) and per-port `⏰ Sched` badges, and supports **Create, Edit, Pause/Resume (`disable`/`enable`), and Delete** with full CLI preview.
- **Live Switch Clock, Weekday, Date & Timezone Verification + 1-Click Sync**:
  - Automatically checks the switch's live wall-clock date, day-of-week, time, and timezone (`show clock` / `show time`) against the local PC clock when opening the PoE Scheduler, catching unconfigured switches stuck in `1970`/`2016` or running on `UTC` instead of local timezone (e.g. `Asia/Jakarta` / `UTC+7`).
  - Provides both a **1-click `🕒 Sinkronkan Jam Sekarang`** action and an automatic checkbox to sync timezone (`clock timezone` / `time timezone`), wall-clock date/time, and optional **NTP Server** in the same SSH pass as the PoE schedule.

## 1.0.33
- **Export Switch Template to `.cfg` File & Copy Console CLI Script**:
  - Added **📤 Export .cfg / Console CLI** directly inside **🧩 Templates**, **💾 Save Template**, and **🧩 Apply Template** so engineers provisioning a brand-new unboxed switch via a serial Console cable (PuTTY / TeraTerm / Terminal) or web config upload can export a ready-to-use `.cfg` file or copy the full CLI script to clipboard in one click.
  - Supports choosing the target switch series (**Aruba AOS-CX** or **Aruba AOS-S / ProCurve**), target port count (`8`, `12`, `16`, `24`, `28`, `48`, `52` ports), optional new hostname, and optional new management IP / subnet / gateway (or leaving IP blank for a 100% IP-free `.cfg`).

## 1.0.32
- **Startup Network Adapter (NIC / Ethernet / Wi-Fi) Picker & Fast Subnet Discovery Scanner**:
  - Opens a quick **Network Adapter Picker** on startup (and via the clickable `🔌 NIC` pill in the bottom-left sidebar) listing all active Ethernet, Wi-Fi, and virtual adapters with their IP, CIDR subnet, scan range, and MAC address.
  - Binds outbound SSH, HTTPS/HTTP, and TCP probes to the selected adapter (`netbind.DialContext`) for multi-NIC / multi-Ethernet workstations, and provides a 1-click **Gunakan & Scan Subnet Ini** fast parallel scanner (ports `22`, `443`, `80` with automatic Aruba AOS-CX / AOS-S / Instant On detection).
- **IP-Free Switch Config Templates (Zero IP Conflict Provisioning)**:
  - Save any collected switch's setup as a reusable **Template** (`💾 Save Template`) or create one from pasted `running-config` text (`🧩 Templates`), automatically stripping all `ip address`, `ip default-gateway`, `hostname`, MACs, and credentials.
  - Apply templates (`🧩 Apply Template`) to new or replacement AOS-CX and AOS-S switches (even across families/models) with selectable sections (VLANs, IGMP Snooping, optional IGMP Querier, Dante QoS, Jumbo MTU, STP/NTP, Port VLANs, Port Names), uplink port protection (`SkipPorts`), optional new hostname, and full CLI preview.
- **Optional Jumbo Frames / MTU Toggle (`mtu 9198` / `jumbo`)**:
  - Added an optional **Enable Jumbo Frames / MTU** checkbox to both the **Aruba Dante AV Profile** modal and **Apply Config Template** modal for mixed Dante Audio + Video-over-IP (NDI / NAS) networks.

## 1.0.31
- **macOS Apple Silicon (M1/M2/M3/M4) & Safari/WKWebView Startup Fix**:
  - Avoids the Wails macOS `WindowStartState: Maximised` + `TitleBarHiddenInset` initial WebKit layer race condition that could leave the macOS window blank on first launch.
  - Replaced RegExp lookbehind (`(?<=...)`) and logical-assignment syntax in frontend scripts for full compatibility with older macOS `WKWebView` engines, and renders the shell/sidebar immediately while backend data loads.

## 1.0.30
- **Auto MAC Vendor / OUI Detection (Offline, 0% SSH)**:
  - Embedded offline IEEE OUI hardware database (40,500+ prefixes) with specialized Pro-AV & networking brand labels (`Audinate (Dante)`, `Yamaha`, `Shure`, `QSC / Q-SYS`, `Allen & Heath`, `Biamp`, `Crestron`, `Extron`, `Blackmagic Design`, `NovaStar`, `MA Lighting`, `Focusrite`, `Sennheiser`, `Neutrik`, `HPE / Aruba`, `Hikvision`, `Dahua`, `Axis`, `Apple`, `Dell`, plus randomized/private MAC detection).
  - Automatically displays vendor chips across **Clients** (with MAC path view & CSV export), **Switch Ports**, **Global Ports**, and **Network Map** endpoints (replacing raw MAC labels with brand names).
  - Search directly by brand name (e.g. `audinate`, `yamaha`, `shure`, `hikvision`, `apple`, `aruba`) inside **Clients** and **Ports** (both per-switch and global).
- **Highlight VLAN Path Overlay on Network Map (0% SSH)**:
  - Added a **Highlight VLAN** dropdown in the Network Map toolbar listing all VLANs across visible switches (site-aware).
  - Highlights switches, endpoints, and healthy trunks carrying the chosen VLAN in bright cyan while dimming unrelated topology, and calls out broken paths visually: **⚠ 1-side tag** (asymmetric trunk mismatch, including LAG/Trk aliases), **STP BLK** (Spanning Tree blocked), **LINK DOWN**, and **Not tagged** trunks, with live summary stats and per-link diagnostics in the switch detail card.

## 1.0.29
- **On-Demand Cable Diagnostics (TDR Test) per Port**:
  - Added copper RJ45 Time-Domain Reflectometer (TDR) testing directly from each switch's **Ports** tab (`🔬` per port / **🔬 Cable Test** when 1 port is selected), using `diag cable-diagnostic test`/`show` on AOS-CX and `test cable-diagnostics`/`show cable-diagnostics` on AOS-S.
  - Displays a 4-pair health table (`1-2`, `3-6`, `4-5`, `7-8`) with status pills (`good`/`OK`, `open`, `short`/`intra-short`/`inter-short`, impedance, MDI mode, and cable length / distance to fault in meters), automatic uplink warnings before disrupting a link, automatic fiber/SFP port detection, and raw CLI transcript.
  - Strictly on-demand (**0% idle SSH/CPU load**).

## 1.0.28
- **Global Config Search & Upgraded Visual Config Diff (0% SSH load)**:
  - New **Configs** sidebar view searches across every switch's cached `running-config` in RAM (substring or Regex, site-filtered, with quick Aruba operational presets, line numbers, highlighting, CSV export, and 1-click jump straight to the matching line in that switch's Config tab).
  - Upgraded **Config Diff** on each switch's Config tab with a 1-click **Diff vs previous** button, `+added / -removed` summary bar, **Changes only (±3 lines)** collapsed hunk view, and **Export diff** (`.patch`).
- **Zero-SSH Network Health Audits**:
  - **Trunk Uplink VLAN Mismatch**: Detects switch-to-switch uplinks (including LAG/Trk members) where both switches define a VLAN but only one side of the trunk carries it.
  - **Port Speed Downgrade & Half-Duplex Alerts**: Flags half-duplex ports (Warning), Gigabit uplink/AP ports downgraded to `100M/10M` (Warning), and Gigabit access ports at `100M/10M` (Info).
  - **Switch Power / PoE Budget Monitoring**: Parses PSU wattage usage (`PowerUsedW / PowerMaxW`) directly from already-collected power-supply output (plus Instant On PoE budgets), displays a **Power / PSU** meter in Switch Overview, and alerts at ≥80% (Warning) / ≥90% (Critical).
- **Excel-Ready CSV Export (UTF-8 BOM)**: One-click **Export CSV** buttons on **Switches**, **Ports** (global & per-switch), **VLAN Matrix**, **Clients**, and **Configs** search results.

## 1.0.27
- **Auto-Enable Dante QoS & Aruba Dante AV Profile**:
  - Selecting an audio/Dante VLAN (e.g. `Sound`, `Dante`, `Audio`, `AES67`) inside **Configure VLAN** now automatically selects **QoS Trust: DSCP** and **Disable EEE** (`no energy-efficient-ethernet`), while keeping full CLI transparency and manual override.
  - Zero-extra-SSH **Dante AV Readiness** audit parses global/per-port DSCP trust, DSCP 56/46 priority maps, Strict Priority schedule profiles, IGMP Snooping, and EEE directly from `running-config`, surfaced both in Issues and a dedicated **Dante AV Readiness** card on Switch Overview.
  - One-click **Aruba Dante AV Profile** modal (AOS-CX & AOS-S) previews and applies DSCP trust, DSCP 56 (PTP) → Queue 7 & DSCP 46 (Audio) → Queue 6 mappings, Strict Priority (`dante_strict`), IGMP Snooping / optional Querier, and `no energy-efficient-ethernet`.
- **Port Admin Enable / Disable & Link Bounce**: Enable (`no shutdown`/`enable`), disable (`shutdown`/`disable`), or bounce single or multiple ports directly from the Switch Ports tab with uplink neighbor warnings and CLI preview.

## 1.0.26
- **Direct Client MAC Search in Switches & Ports**: Search client MAC addresses (`aa:bb:cc`, `9abc`, etc.) directly from the **Switches** and global **Ports** search bars using zero-overhead in-memory MAC table matching, with clickable port jump pills (`MAC ... → port`).
- **Multicast / IGMP Snooping Audit & Configuration**: Zero-extra-SSH running-config audit flags audio/DANTE/video/DSCP VLANs with IGMP snooping disabled and detects L2 domains lacking an IGMP querier; displays per-VLAN and matrix IGMP badges (`IGMP On`, `IGMP + Querier`, `IGMP Off`) and lets you enable/disable **IGMP Snooping** and **IGMP Querier** per switch or in batch across VLANs.

## 1.0.25
- Accurate rolling **1-minute / 5-minute average CPU** telemetry (`show system resource-utilization` on AOS-CX and lightweight `show cpu` on AOS-S) without adding polling overhead, eliminating false instantaneous CLI spikes while preserving instant/1m/5m details on hover and switch overview.

## 1.0.24
- Improved **Network map** layout engine: attaches AP/phone/host leaf devices in compact clusters under their parent switch, prioritizes true core switches at the top, and prevents rate pills from overlapping switch cards or one another.

## 1.0.23
- Animated live bidirectional link traffic (`Tx`/`Rx` bps particles and rate badges) on **Network map** with a quick **Live traffic** toggle.
- Tidy hierarchical **Network map** auto-layout and non-overlapping **Arrange again** placement for large switch topologies.

## 1.0.22
- Live **Monitor** dashboard tracking per-switch CPU load, memory usage, aggregate Rx/Tx traffic sparklines, and top active ports.
- Per-port PoE control (On / Off / Bounce) and faster SSH command execution.
- **QoS Trust DSCP** (`qos trust dscp` / DANTE preset) option inside Port VLAN configuration.
- Search switches by port description with one-click port jump highlights.

## 1.0.21
- Redesigned MySwitch Cyber-NOC user interface, custom branding, and KPI dashboard cards.
- Interactive Port VLAN configuration (Access & Trunk) directly from the Ports faceplate and table.
- Port naming, LLDP auto-naming, global Ports view, sticky VLAN matrix pan, and safer bottom-up firmware batch updates.
