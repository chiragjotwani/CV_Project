# LeafGuard AI 🌿

A plant leaf disease detection app using AI/Computer Vision.

## Tech Stack
- **Frontend:** React + Vite
- **Backend:** Node.js + Express
- **AI Model:** Python (TensorFlow/MobileNetV2) via child process

## Prerequisites
- [Node.js](https://nodejs.org/) (v18 or later)
- Python 3.x with `tensorflow` and `pillow` installed

## Project Structure
```
CV_Project/
├── backend/            ← Express API server
│   ├── server.js
│   ├── predict.py      ← Python inference script
│   ├── package.json
│   └── uploads/        ← Stored uploaded images
├── frontend/           ← React app (Vite)
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── final_best_leaf_model.h5  ← Place your model here
```

## Setup & Running

### Step 1 — Install backend dependencies
```bash
cd backend
npm install
```

### Step 2 — Install frontend dependencies
```bash
cd frontend
npm install
```

### Step 3 — Start the backend (in one terminal)
```bash
cd backend
npm run dev
```
> Backend will run at http://localhost:5000

### Step 4 — Start the frontend (in another terminal)
```bash
cd frontend
npm run dev
```
> Frontend will run at http://localhost:5173 — open this in your browser!

## Model (Real Predictions)
Download `final_best_leaf_model.h5` from your Google Drive and place it at:
```
CV_Project/final_best_leaf_model.h5
```
Without the model, the app runs in **demo mode** with simulated predictions.

## Features
- 🖼️ Drag & drop or click to upload leaf images
- 🔍 AI-powered disease detection (39 classes, 14 plant species)
- 📊 Confidence scores and top-3 predictions
- 🕐 Persistent image history stored on the server
- 🔁 Re-analyze previously uploaded images
- 📱 Fully responsive design