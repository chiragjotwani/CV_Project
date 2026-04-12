import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';
import { existsSync, mkdirSync } from 'fs';
import { exec } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Configuration
const UPLOAD_FOLDER = path.join(__dirname, 'uploads');
const HISTORY_FILE = path.join(__dirname, 'history.json');
const MODEL_PATH = path.join(__dirname, '..', 'final_best_leaf_model.h5');

// Ensure upload directory exists
if (!existsSync(UPLOAD_FOLDER)) {
  mkdirSync(UPLOAD_FOLDER, { recursive: true });
}

// Setup Multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_FOLDER);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}${path.extname(file.originalname).toLowerCase()}`;
    cb(null, uniqueName);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedExtensions = /png|jpg|jpeg|webp|bmp/;
  const extname = allowedExtensions.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedExtensions.test(file.mimetype);

  if (extname && mimetype) {
    return cb(null, true);
  }
  cb(new Error('Invalid file type. Allowed: PNG, JPG, JPEG, WEBP, BMP'));
};

const upload = multer({ storage, fileFilter });

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOAD_FOLDER));

// Constants (copied from Python)
const CLASS_NAMES = [
  'Apple___Apple_scab', 'Apple___Black_rot', 'Apple___Cedar_apple_rust',
  'Apple___healthy', 'Background_without_leaves', 'Blueberry___healthy',
  'Cherry___Powdery_mildew', 'Cherry___healthy',
  'Corn___Cercospora_leaf_spot Gray_leaf_spot', 'Corn___Common_rust',
  'Corn___Northern_Leaf_Blight', 'Corn___healthy', 'Grape___Black_rot',
  'Grape___Esca_(Black_Measles)', 'Grape___Leaf_blight_(Isariopsis_Leaf_Spot)',
  'Grape___healthy', 'Orange___Haunglongbing_(Citrus_greening)',
  'Peach___Bacterial_spot', 'Peach___healthy',
  'Pepper,_bell___Bacterial_spot', 'Pepper,_bell___healthy',
  'Potato___Early_blight', 'Potato___Late_blight', 'Potato___healthy',
  'Raspberry___healthy', 'Soybean___healthy', 'Squash___Powdery_mildew',
  'Strawberry___Leaf_scorch', 'Strawberry___healthy',
  'Tomato___Bacterial_spot', 'Tomato___Early_blight', 'Tomato___Late_blight',
  'Tomato___Leaf_Mold', 'Tomato___Septoria_leaf_spot',
  'Tomato___Spider_mites Two-spotted_spider_mite', 'Tomato___Target_Spot',
  'Tomato___Tomato_Yellow_Leaf_Curl_Virus', 'Tomato___Tomato_mosaic_virus',
  'Tomato___healthy'
];

const DISEASE_INFO = {
  healthy: { severity: 'none', color: '#22c55e', icon: '✅', description: 'The plant appears healthy with no visible signs of disease.' },
  Apple_scab: { severity: 'moderate', color: '#eab308', icon: '⚠️', description: 'Fungal disease causing dark, scabby lesions on leaves and fruit.' },
  Black_rot: { severity: 'high', color: '#ef4444', icon: '🔴', description: 'Serious fungal disease causing leaf spots and fruit rot.' },
  Cedar_apple_rust: { severity: 'moderate', color: '#eab308', icon: '⚠️', description: 'Fungal disease causing bright orange spots on apple leaves.' },
  Powdery_mildew: { severity: 'moderate', color: '#eab308', icon: '⚠️', description: 'White powdery fungal growth on leaf surfaces.' },
  Cercospora_leaf_spot: { severity: 'moderate', color: '#eab308', icon: '⚠️', description: 'Gray leaf spots caused by Cercospora fungi.' },
  Common_rust: { severity: 'moderate', color: '#eab308', icon: '⚠️', description: 'Pustules of rust-colored spores on leaf surfaces.' },
  Northern_Leaf_Blight: { severity: 'high', color: '#ef4444', icon: '🔴', description: 'Large cigar-shaped gray-green lesions on corn leaves.' },
  Esca: { severity: 'high', color: '#ef4444', icon: '🔴', description: 'Complex fungal disease also known as Black Measles.' },
  Leaf_blight: { severity: 'moderate', color: '#eab308', icon: '⚠️', description: 'Leaf tissue death caused by various pathogens.' },
  Haunglongbing: { severity: 'critical', color: '#dc2626', icon: '🚨', description: 'Citrus greening - devastating bacterial disease with no cure.' },
  Bacterial_spot: { severity: 'moderate', color: '#eab308', icon: '⚠️', description: 'Water-soaked spots on leaves caused by bacteria.' },
  Early_blight: { severity: 'moderate', color: '#eab308', icon: '⚠️', description: 'Concentric ring patterns (target spots) on lower leaves.' },
  Late_blight: { severity: 'critical', color: '#dc2626', icon: '🚨', description: 'Destructive water mold causing rapid plant death.' },
  Leaf_Mold: { severity: 'moderate', color: '#eab308', icon: '⚠️', description: 'Olive-green to brown fuzzy mold on leaf undersides.' },
  Septoria_leaf_spot: { severity: 'moderate', color: '#eab308', icon: '⚠️', description: 'Small circular spots with dark borders on leaves.' },
  Spider_mites: { severity: 'moderate', color: '#eab308', icon: '⚠️', description: 'Tiny pests causing stippled, yellowed leaves with fine webbing.' },
  Target_Spot: { severity: 'moderate', color: '#eab308', icon: '⚠️', description: 'Concentric rings forming target-like patterns on leaves.' },
  Yellow_Leaf_Curl_Virus: { severity: 'high', color: '#ef4444', icon: '🔴', description: 'Viral disease causing severe leaf curling and yellowing.' },
  Tomato_mosaic_virus: { severity: 'high', color: '#ef4444', icon: '🔴', description: 'Viral disease causing mottled green/yellow leaf patterns.' },
  Leaf_scorch: { severity: 'moderate', color: '#eab308', icon: '⚠️', description: 'Browning of leaf edges due to environmental stress or disease.' },
};

function getDiseaseInfo(className) {
  const parts = className.split('___');
  const plant = parts.length > 0 ? parts[0] : 'Unknown';
  const disease = parts.length > 1 ? parts[1] : className;

  let info = { severity: 'unknown', color: '#6b7280', icon: '❓', description: 'Analysis complete.' };
  
  for (const [key, value] of Object.entries(DISEASE_INFO)) {
    if (disease.toLowerCase().includes(key.toLowerCase())) {
      info = value;
      break;
    }
  }

  const is_healthy = disease.toLowerCase().includes('healthy');

  return {
    plant: plant.replace(/_/g, ' ').replace(/,/g, ', '),
    disease: is_healthy ? 'Healthy' : disease.replace(/_/g, ' '),
    is_healthy,
    ...info
  };
}

// Logic to interface with Model (or simulated demo)
async function predictImage(imagePath) {
  return new Promise((resolve, reject) => {
    // Check if the model exists. If so, call predict.py
    if (existsSync(MODEL_PATH) && existsSync(path.join(__dirname, 'predict.py'))) {
      const pythonCommand = `python "${path.join(__dirname, 'predict.py')}" "${MODEL_PATH}" "${imagePath}"`;

      exec(pythonCommand, (error, stdout, stderr) => {
        if (error) {
          console.error("Python prediction failed:", stderr);
          return reject(error);
        }

        try {
          const rawResult = JSON.parse(stdout.trim());
          const diseaseInfo = getDiseaseInfo(rawResult.predicted_class);
          
          let top_predictions = rawResult.top_predictions.map(p => ({
            class: p.class,
            confidence: p.confidence,
            ...getDiseaseInfo(p.class)
          }));

          resolve({
            predicted_class: rawResult.predicted_class,
            confidence: rawResult.confidence,
            top_predictions,
            is_demo: false,
            ...diseaseInfo
          });
        } catch (parseError) {
          reject(new Error("Failed to parse Python model output."));
        }
      });
    } else {
      // Simulate (Demo Mode) when no model is found
      const predictedIdx = Math.floor(Math.random() * CLASS_NAMES.length);
      const predictedClass = CLASS_NAMES[predictedIdx];
      const confidence = Number((Math.random() * (98 - 75) + 75).toFixed(2));

      let top_predictions = [];
      let used = new Set();
      for (let i = 0; i < 3; i++) {
        let idx = i === 0 ? predictedIdx : Math.floor(Math.random() * CLASS_NAMES.length);
        while (used.has(idx)) {
          idx = Math.floor(Math.random() * CLASS_NAMES.length);
        }
        used.add(idx);
        const cls = CLASS_NAMES[idx];
        let conf = i === 0 ? confidence : confidence - (i * (Math.random() * (30 - 15) + 15));
        conf = Math.max(conf, 0.5);

        top_predictions.push({
          class: cls,
          confidence: Number(conf.toFixed(2)),
          ...getDiseaseInfo(cls)
        });
      }

      const diseaseInfo = getDiseaseInfo(predictedClass);

      // Simulate a small delay for demo
      setTimeout(() => {
        resolve({
          predicted_class: predictedClass,
          confidence: confidence,
          top_predictions,
          is_demo: true,
          ...diseaseInfo
        });
      }, 1500);
    }
  });
}

// History helpers
async function loadHistory() {
  try {
    const data = await fs.readFile(HISTORY_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return [];
  }
}

async function saveHistory(history) {
  await fs.writeFile(HISTORY_FILE, JSON.stringify(history, null, 2));
}

async function addToHistory(entry) {
  let history = await loadHistory();
  history.unshift(entry);
  history = history.slice(0, 50); // Keep last 50
  await saveHistory(history);
  return history;
}

// Routes
app.post('/api/upload', (req, res) => {
  upload.single('image')(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No file selected' });

    const filepath = path.join(UPLOAD_FOLDER, req.file.filename);
    try {
      const result = await predictImage(filepath);
      
      const entry = {
        id: uuidv4(),
        filename: req.file.filename,
        original_name: req.file.originalname,
        timestamp: new Date().toISOString(),
        prediction: result
      };

      await addToHistory(entry);
      res.json({ success: true, entry });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: `Prediction failed: ${e.message}` });
    }
  });
});

app.get('/api/history', async (req, res) => {
  const history = await loadHistory();
  
  // Validate that files exist
  const validHistory = [];
  let changed = false;

  for (const entry of history) {
    const imgPath = path.join(UPLOAD_FOLDER, entry.filename || '');
    if (existsSync(imgPath)) {
      validHistory.push(entry);
    } else {
      changed = true;
    }
  }

  if (changed) await saveHistory(validHistory);
  res.json({ history: validHistory });
});

app.delete('/api/history/:id', async (req, res) => {
  const history = await loadHistory();
  const entryId = req.params.id;
  const entryIndex = history.findIndex(e => e.id === entryId);

  if (entryIndex !== -1) {
    const entry = history[entryIndex];
    const imgPath = path.join(UPLOAD_FOLDER, entry.filename || '');
    if (existsSync(imgPath)) {
      await fs.unlink(imgPath);
    }
    history.splice(entryIndex, 1);
    await saveHistory(history);
    res.json({ success: true });
  } else {
    res.status(404).json({ error: 'Entry not found' });
  }
});

app.delete('/api/history/clear', async (req, res) => {
  const history = await loadHistory();
  for (const entry of history) {
    const imgPath = path.join(UPLOAD_FOLDER, entry.filename || '');
    if (existsSync(imgPath)) {
      try { await fs.unlink(imgPath); } catch (e) {}
    }
  }
  await saveHistory([]);
  res.json({ success: true });
});

app.post('/api/reanalyze/:id', async (req, res) => {
  const history = await loadHistory();
  const entryId = req.params.id;
  const entryIndex = history.findIndex(e => e.id === entryId);

  if (entryIndex !== -1) {
    const entry = history[entryIndex];
    const filepath = path.join(UPLOAD_FOLDER, entry.filename || '');
    
    if (existsSync(filepath)) {
      try {
        const result = await predictImage(filepath);
        entry.prediction = result;
        entry.timestamp = new Date().toISOString();
        await saveHistory(history);
        res.json({ success: true, entry });
      } catch (e) {
        res.status(500).json({ error: `Re-analysis failed: ${e.message}` });
      }
    } else {
      res.status(404).json({ error: 'Image file not found' });
    }
  } else {
    res.status(404).json({ error: 'Entry not found' });
  }
});

app.listen(PORT, () => {
  console.log('\n=== LeafGuard AI Backend (Node.js) ===');
  console.log('='.repeat(50));
  console.log(`Upload folder: ${UPLOAD_FOLDER}`);
  console.log(`Starting server at http://localhost:${PORT}`);
  if (!existsSync(MODEL_PATH)) {
    console.log(`[WARN] Model file not found at ${MODEL_PATH}`);
    console.log("The API will run in demo mode with simulated predictions.");
  } else {
    console.log(`[OK] Model available at ${MODEL_PATH}. Inference enabled.`);
  }
  console.log('='.repeat(50) + '\n');
});
