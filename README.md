# Nysa Biomed Pvt. Ltd. — Controlled BMR/BPR Document Issuance & Desktop System

An enterprise-grade, **21 CFR Part 11 / WHO-GMP aligned** Batch Manufacturing Record (BMR), Batch Packing Record (BPR), and QMS Controlled Document Issuance platform built with React, Express, `pdf-lib`, `pdfjs-dist`, Electron, and Cloudflare Quick Tunnel.

Available both as a **Full-Stack Web Application** and a **100% Standalone Windows Portable Desktop App (`.exe`)** with zero client IT setup.

---

## 🌟 Key Features

### 🖥️ 1. Standalone Windows Desktop App (`.exe`)
- **Zero Client Setup**: Bundled Chromium + Node.js runtime + React production build + Express backend inside a single portable `.exe` (`Nysa-Biomed-Controlled-BMR-BPR-Portable.exe`).
- **Auto-Managed Backend & Clean Teardown**: Starts the embedded server automatically and terminates background child processes cleanly on exit.
- **Responsive Compact UI**: Automatically maximizes and scales toolbars cleanly for standard laptop displays (`1366×768` / `1080p`).

### 🌐 2. Remote Sharing Across Any Wi-Fi / Network (Zero IT Setup)
- **Built-in Cloudflare Quick Tunnel (`cloudflared`)**: Automatically exposes a live public HTTPS link (`https://*.trycloudflare.com/?docId=...`) whenever the app starts — works across different networks, mobile hotspots, and remote departments without requiring the same Wi-Fi or router port forwarding.
- **1-Click Email Compose (`ShareDocumentModal`)**:
  - **Compose in Gmail (Web)** with pre-filled recipient, batch metadata, issuance number, compliance notice, and live remote link.
  - **Outlook Web** & **Desktop Mail App (`mailto:`)** support.
  - **Download Edited PDF** & **OS Native Share Sheet** (with PDF file attachment where supported).

### 🏭 3. Controlled Issuance, Requisition & QMS Workflows
- **Production Requisitions**: Production Officers submit BMR/BPR batch requests; QA Lead reviews, approves, assigns Issuance Numbers (`ISS-YYYY-MMDD-XXX`), and fulfills them.
- **QMS Document Issuance**: Issue controlled **FORM**, **INCIDENCE**, **CAPA**, or **+ Custom** categories directly for Production or QA Direct Print.
- **RBAC / Role Management**: Strict separation between `QA_ADMIN` and `PRODUCTION` roles.

### 📝 4. Interactive 3-Layer PDF Mapping & Stamping Engine
- **Auto-Preset Coordinate Mapping**: Automatically maps Batch Number, Mfg Date, Expiry Date, Issued By, Issued Date, and Received By across all pages of BMR/BPR PDFs.
- **Manual Field Mapping Mode**: Click anywhere on any page to place custom fields, drag, resize, adjust font family, font size (`A-`/`A+`), and **Bold** styling.
- **Rotation-Aware Stamping (`pdf-lib`)**: Accurately handles `0°`, `90°`, `180°`, and `270°` rotated scanned PDF pages and stamps controlled watermarks/stamps into the final PDF.

### 🖨️ 5. Controlled Single-Print Engine & Audit Trail
- **1/1 Print Lock**: Enforces single authorized printing per issuance and automatically locks further prints until QA approves a **Reprint Request**.
- **21 CFR Part 11 Audit Trail & Register Export**: Full chronological history of issuances, opens, prints, and reprints with **PDF** & **CSV** BMR/BPR Issuance Register export.

---

## 📦 Download & Run Desktop App (Windows `.exe`)

1. Go to the **[Releases](https://github.com/malhar2005web/NYSA_PDF/releases)** section of this repository.
2. Download `Nysa-Biomed-Controlled-BMR-BPR-Portable.exe`.
3. Double-click to launch — no Node.js, npm, or database installation required.

> **Build `.exe` from source:**
> ```bash
> cd frontend && npm install && npm run build
> cd ../backend && npm install
> cd .. && npm install
> npm run dist:portable
> ```
> Output executable will be generated in `release/Nysa-Biomed-Controlled-BMR-BPR-Portable.exe`.

---

## 💻 Running in Development Mode

### Prerequisites
- Node.js `v18+`
- PostgreSQL *(Optional — automatically falls back to local JSON store `backend/db/fallback_store.json`)*

### 1. Clone & Install
```bash
git clone https://github.com/malhar2005web/NYSA_PDF.git
cd NYSA_PDF

npm install
cd backend && npm install
cd ../frontend && npm install
```

### 2. Start Backend & Frontend
```bash
# Terminal 1 — Backend + Cloudflare Tunnel (Port 5000)
cd backend
node server.js

# Terminal 2 — Frontend Dev Server (Port 5173)
cd frontend
npm run dev
```

Open **`http://localhost:5173/`** in your browser, or run **`npm run start`** from root to launch the Electron Desktop window.

---

## 👥 Default Test Accounts

| Role | Username | Password | Capabilities |
|---|---|---|---|
| **QA / Admin Lead** | `qa_admin` | `admin123` | Fulfill requisitions, edit PDF coordinates & custom fields, issue QMS docs, share remote links, approve reprints, view audit logs & RBAC |
| **Production Officer** | `production_op` | `prod123` | Request BMR/BPR batches, open secure controlled links, execute single controlled print (`1/1`), request reprints |

---

## 📂 Project Structure

```text
NYSA_PDF/
├── electron/
│   └── main.js                 # Electron Desktop App entry, embedded server & download handler
├── backend/
│   ├── bin/                    # Bundled cloudflared binary directory (for Quick Tunnel)
│   ├── controllers/            # Auth, Document, Print, Audit, Notification & Requisition APIs
│   ├── db/                     # PostgreSQL pool + local JSON fallback store
│   ├── middleware/             # JWT & RBAC auth middleware
│   ├── routes/                 # Express REST endpoints
│   ├── services/
│   │   ├── auditService.js     # Audit logging engine
│   │   ├── pdfStamper.js       # Rotation-aware pdf-lib stamping & custom field baking
│   │   └── tunnelService.js    # Cloudflare Quick Tunnel lifecycle manager
│   └── server.js               # Express server + static frontend host
├── frontend/
│   ├── src/
│   │   ├── components/         # PDFSejdaEditor, PDFSejdaStage, DocumentViewerModal,
│   │   │                       # ShareDocumentModal, UploadModal, ExportRegisterModal, etc.
│   │   ├── context/            # AuthContext
│   │   ├── pages/              # QADashboard, ProductionDashboard, Login
│   │   ├── utils/              # Preset coordinates & register PDF/CSV exporters
│   │   └── App.jsx
│   └── vite.config.js
├── package.json                # Electron & electron-builder portable/NSIS packaging config
└── README.md
```

---

## 📄 License

Internal Controlled Document Software — **Nysa Biomed Private Limited, Satara**. All rights reserved.
