# SafeMap 🛡️
### Women's safety map for anywhere in the world, with India in depth

**🌐 Live site:** https://safemap-beta.vercel.app
**🎬 Demo video:** https://youtu.be/2YnUV_yI1-Y

[![SafeMap demo video](https://img.youtube.com/vi/2YnUV_yI1-Y/hqdefault.jpg)](https://youtu.be/2YnUV_yI1-Y)

---

## 🌍 Works worldwide

- **Every country**: emergency numbers for 240 countries and territories, a women's-safety profile for 199 countries, and a link to a vetted helpline directory for each. The country is guessed from the device time zone, confirmed from GPS when the user shares location, and can be changed by hand.
- **World safety map**: countries coloured by the share of women who feel safe walking alone at night (Gallup, via the WPS Index 2025). Click a country for its profile: index rank, partner violence, legal equality, access to justice, women in parliament, maternal mortality, political violence against women. Values the index estimated from regional averages are marked "est.".
- **Street lighting, anywhere**: lit and unlit roads plus street lamps within 1.2 km, from OpenStreetMap. Roads without a lighting tag are unknown, not dark.
- **Official reported crime**: violent and sexual offences near a point from open police data, in England, Wales and Northern Ireland (data.police.uk), Chicago and San Francisco. Other places don't publish street-level data.
- **SOS**: loud alarm, GPS fix, and a WhatsApp / SMS / copy message that names that country's numbers.
- **Nearby help**: police stations and hospitals within 5 km, live from OpenStreetMap (Overpass API), with call and directions.
- **Search any place**: worldwide place search (Photon) alongside India's own datasets; a result shows that country's emergency numbers.
- **Community reports**: pin a dark street, deserted stop or harassment spot anywhere. Stored on the device only (no backend yet).
- **Languages**: English, हिन्दी, Español, Français, العربية (right-to-left), Português. Auto-detected, switchable in the header. Strings live in [src/locales/](src/locales/); add a language by copying `en.js` and registering it in [src/i18n.js](src/i18n.js).

No API keys are needed. Map data © OpenStreetMap contributors.

### Refreshing the country data

`python3 scripts/build_global_data.py` rebuilds `src/data/global-countries.json` and `public/data/world.geojson` from:
- Georgetown Institute for Women, Peace and Security, **WPS Index 2025**
- Wikipedia, **List of emergency telephone numbers** (CC BY-SA 4.0; each row cites its source)
- **Natural Earth** country boundaries (public domain)

Downloads are cached in `scripts/.cache/`; delete it to fetch fresh copies. Hand-checked numbers in [src/countries.js](src/countries.js) take priority over the generated ones.

## 🇮🇳 India in depth (SurakshaMap)

*Grounded in datasets from the National Crime Records Bureau (NCRB - Crime in India) and the Ministry of Home Affairs (MHA) Safe City Project under the Nirbhaya Fund.*

**SurakshaMap**, SafeMap's India section, is an interactive, high-detail women safety map designed to visualize, evaluate, and navigate public spaces, roads, and commute corridors across India with a special focus on road-level crimes against women:

1. **National Crime Records Bureau (NCRB) "Crime in India" Statistics**:
   - **Assault on Women with Intent to Outrage Modesty** (IPC Section 354 / BNS Section 74 & 75): Over 83,891 cases recorded nationwide.
   - **Stalking on Roads & Transit** (IPC Section 354D / BNS Section 78): 9,410+ registered cases.
   - **Insult to Modesty in Public Places / Eve-Teasing** (IPC Section 509 / BNS Section 79): 8,960+ registered cases.
   - **Kidnapping & Abduction from Roads/Transit** (IPC Section 363, 366 / BNS Section 137).
   - **Chargesheeting & Conviction Rates** across all 36 Indian States and Union Territories.
2. **19 Major Metropolitan Cities (Table 3A NCRB)**:
   - Delhi NCT, Mumbai, Bengaluru, Hyderabad, Kolkata, Chennai, Jaipur, Lucknow, Ahmedabad, Pune, Kanpur, Patna, Surat, Nagpur, Indore, Bhopal, Ghaziabad, Kochi, Coimbatore.
3. **MHA Safe City Project Infrastructure**:
   - Pink Police Booths & All-Women Police Outposts
   - Emergency Response Support System (ERSS 112) with average PCR dispatch response times
   - AI CCTV Surveillance Corridors & Video Panic SOS Islands
   - Street Lighting Audits identifying hazardous Dark Spots (<5 Lux)

---

## 🚀 Key Features

### 1. Interactive Multi-Layer Map (CartoDB Dark Matter / Night Vision)
- **State-Level Bubble Choropleths**: Visualizing per-capita crime rates and chargesheeting efficiency.
- **19 Metros Pulse Badges**: Color-coded risk tiers (*High Vigilance*, *Moderate Caution*, *Relatively Safer*) with composite safety scores (0-100).
- **High-Vulnerability Road Stretches**: Glowing highlighted polylines covering notorious transit corridors (e.g., Delhi Outer Ring Road, Mumbai Kurla-LBS link, Bengaluru Silk Board junction, Lucknow Charbagh perimeter).
- **Safe City Infrastructure**: Exact locations of Pink Booths, 112 Emergency SOS Poles, and Women Helpdesks.
- **Dark Spots Layer**: Flagged low-illumination areas (<5 Lux) requiring municipal streetlight remediation.

### 2. 🛣️ Safe Commute Route Inspector
- Select or evaluate high-traffic commute corridors (e.g. Gurugram Cyber City to Saket, Andheri East to BKC, Electronic City to Koramangala, Hazratganj to Gomti Nagar).
- Turn-by-turn safety analysis rating illumination, CCTV coverage, and police pickets.
- Directly plot highlighted safe corridors onto the live map.

### 3. 🚨 National Emergency SOS Dispatch
- **Synthesized Audio Distress Siren**: Web Audio API two-tone acoustic alert to deter perpetrators and attract public attention.
- **High-Precision GPS Location Fix**: Automatically detects device coordinates.
- **1-Click WhatsApp & SMS Alert**: Formats an instant emergency dispatch message with a live Google Maps pin.
- **One-Tap Direct Dialing**:
  - `112`: National Emergency (ERSS)
  - `1091`: National Women Helpline
  - `181`: Women in Distress (Ministry of WCD)
  - `1090`: UP Police Women Power Line
  - `103`: Mumbai Police Nirbhaya Squad

### 4. ⚖️ Legal Protections Guide (BNS / IPC & CrPC)
- **Zero FIR Right** (Sec 173 BNSS / 154 CrPC): Mandatory registration regardless of jurisdiction.
- **Right Against Arrest After Sunset** (Sec 43(5) BNSS / 46(4) CrPC).
- **Free Legal Aid** under Article 39A & NALSA.
- **In-Camera Statement Recording** by female magistrates.

### 5. 👥 Crowdsourced Safety Audit ("Report a Dark Spot")
- Citizens can report broken streetlights, deserted bus stops, or eve-teasing hangout spots.
- Pinpoint coordinates by clicking directly on the map.
- Reports are persisted to browser local storage and rendered dynamically.

---

## 🛠️ Technology Stack & Running Locally

- **Runtime**: Node.js & Vite
- **Mapping Engine**: Leaflet.js with CartoDB Dark Matter / Voyager & Esri Satellite tiles
- **Audio Engine**: Web Audio API (real-time frequency synthesis)
- **Styling**: Pure Modern Vanilla CSS (tokens, glassmorphism, responsive drawer, CSS animations)

### To start the local server:
```bash
npm run dev
```
Open [http://localhost:5173/](http://localhost:5173/) in your web browser.

## 🎬 Demo video

`video/safemap-demo.mp4` is a 3-minute narrated demo built from real screenshots of the app (`video/shots/`).
Rebuild it with:
```bash
python3 -m venv video/.venv && video/.venv/bin/pip install kokoro-onnx soundfile numpy matplotlib pillow
video/.venv/bin/python video/make_video.py
```
It needs ffmpeg and the Kokoro TTS model files in `~/.cache/kokoro-onnx` (see the comments in `video/narrated_video.py`).
Statistics used in the opening:
- World Health Organization, Nov 2025: about 840 million women, nearly 1 in 3, have faced partner or sexual violence in their lifetime ([source](https://www.who.int/news/item/19-11-2025-lifetime-toll--840-million-women-faced-partner-or-sexual-violence)).
- WPS Index 2025 (Gallup): in 52 of the 199 countries with data, fewer than half of women feel safe walking alone at night (computed from `src/data/global-countries.json`).
