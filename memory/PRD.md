# SpeedyMap — Product Requirements Document

## Overview
Mobile app for delivery drivers operating in Palermo, Sicily. Helps drivers plan, scan and execute daily delivery routes while avoiding ZTL (Zona a Traffico Limitato) fines.

## Stack
- Frontend: Expo (SDK 54) / React Native, expo-router, @gorhom/bottom-sheet, react-native-webview + Leaflet (OpenStreetMap)
- Backend: FastAPI + Motor (MongoDB)
- Auth: Emergent-managed Google OAuth
- AI OCR: GPT-4o (vision) via Emergent LLM key + `emergentintegrations`
- Geocoding: Nominatim (OpenStreetMap), biased to Palermo bbox

## Core features
1. **Google login** (Emergent OAuth). Session token stored in expo-secure-store (mobile) / localStorage (web).
2. **Main dashboard**:
   - 70% interactive OpenStreetMap (Leaflet) centered on Palermo
   - ZTL Centro Storico polygon drawn in red
   - Markers for each delivery (orange normal, red when in ZTL & no pass)
   - Bottom sheet (@gorhom/bottom-sheet) listing today's deliveries with ZTL badges
3. **Chip row chrome** at top: Vehicle size (Small / Medium / Large) + ZTL Pass toggle (persisted on user profile)
4. **Add stop modal** (FAB +):
   - Address text input with Nominatim autocomplete (debounced 350ms, Palermo bbox)
   - Optional recipient & notes
   - OCR scan card → opens fullscreen camera framing UI → captures image → backend POST `/api/ocr/extract` (GPT-4o vision) → auto-fills address + recipient
5. **ZTL flag**: Each delivery is checked server-side against Palermo Centro Storico polygon. Cards show a red "ZTL — no pass" warning when the driver's `ztl_pass` is off.

## API surface (all under /api)
- POST /auth/session, GET /auth/me, POST /auth/logout
- PUT /profile  (vehicle_size, ztl_pass)
- GET /geocode/search?q=...
- GET /ztl/check?lat=&lon=, GET /ztl/polygon
- GET/POST /deliveries, PUT/DELETE /deliveries/{id}
- POST /ocr/extract  (image_base64 → { address, recipient, raw })

## Smart business enhancement
**ZTL fine prevention saves money.** Each Palermo ZTL violation is €83+. Surfacing ZTL badges *before* the driver leaves the depot turns SpeedyMap into a direct fine-avoidance ROI tool — a future paid "ZTL Insurance" subscription tier (premium nightly ZTL & limited-traffic alerts, Sundays/holidays calendar, pedestrian-only street updates) is a natural monetization path.
