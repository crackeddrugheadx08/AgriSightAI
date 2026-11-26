# AgriSightAI - AI-Powered Crop Disease Detection

AgriSightAI is a web application that uses AI to detect tomato leaf diseases (Healthy, Early Blight, Late Blight) from uploaded images, provides treatment recommendations, and maintains scan history. Built for a college project exhibition.

## 🌟 Features

- **AI Disease Detection**: Upload tomato leaf images for instant disease classification
- **Three Disease Classes**: Tomato Healthy, Early Blight, Late Blight
- **Treatment Recommendations**: Detailed symptoms, causes, treatments, and prevention tips
- **Scan History**: Track all previous scans with images, results, and timestamps
- **Demo Mode**: Works without trained model using deterministic hash-based predictions
- **Responsive Design**: Works on desktop and mobile devices

## 🛠 Tech Stack

### Frontend
- **React 18** with Vite
- **React Router DOM** for navigation
- **CSS Variables** for theming (Dark Green `#174D32`, Light Green `#8BCB77`)
- **Drag-and-drop** image upload with validation

### Backend
- **FastAPI** with Uvicorn
- **SQLite** database for scan history
- **TensorFlow/Keras** with MobileNetV2 transfer learning
- **Python multipart** for file uploads

## 📁 Project Structure

```
AgriSightAI/
├── backend/
│   ├── main.py              # FastAPI application
│   ├── database.py          # SQLite database operations
│   ├── model.py             # Model loading & prediction
│   ├── train_model.py       # Training script
│   ├── requirements.txt     # Python dependencies
│   ├── models/              # Trained model storage
│   ├── uploads/             # Uploaded images
│   └── dataset/             # Training dataset (create manually)
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── public/
    │   └── placeholder-leaf.svg
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── App.css
        ├── components/
        │   ├── Navbar.jsx
        │   └── Footer.jsx
        └── pages/
            ├── Dashboard.jsx
            ├── Detection.jsx
            ├── Results.jsx
            └── History.jsx
```

## 🚀 Getting Started

### Prerequisites

- **Python 3.9+** (for backend)
- **Node.js 18+** (for frontend)
- **Git** (optional)

### Backend Setup

1. **Navigate to backend directory**
   ```bash
   cd backend
   ```

2. **Create Python virtual environment**
   ```bash
   python3 -m venv venv
   ```

3. **Activate virtual environment**
   - macOS/Linux:
     ```bash
     source venv/bin/activate
     ```
   - Windows (PowerShell):
     ```powershell
     venv\Scripts\Activate.ps1
     ```
   - Windows (CMD):
     ```cmd
     venv\Scripts\activate.bat
     ```

4. **Install Python dependencies**
   ```bash
   pip install -r requirements.txt
   ```

5. **Start the backend server**
   ```bash
   uvicorn main:app --reload --port 8000
   ```

   The backend will be available at: **http://localhost:8000**

   - API docs: http://localhost:8000/docs
   - Health check: http://localhost:8000/

### Frontend Setup

1. **Open a new terminal and navigate to frontend directory**
   ```bash
   cd frontend
   ```

2. **Install Node.js dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```

   The frontend will be available at: **http://localhost:5173**

### Access the Application

Open your browser and go to: **http://localhost:5173**

## 🔧 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Health check |
| POST | `/predict` | Upload image & get prediction |
| GET | `/history` | Get all scans |
| GET | `/history/{id}` | Get specific scan |
| DELETE | `/history/{id}` | Delete a scan |

## 🧪 Demo Mode

The application runs in **demo mode** by default (no trained model). Demo mode uses filename hashing for deterministic simulated predictions. Results are clearly labeled as "Demo Mode".

To use real AI predictions, you need to train the model (see below).

## 🏋️ Training the Model

### 1. Download PlantVillage Dataset

Download from one of these sources:
- **Kaggle**: https://www.kaggle.com/datasets/emmarex/plantdisease
- **GitHub**: https://github.com/spMohanty/PlantVillage-Dataset

### 2. Organize Dataset Structure

Create the following folder structure in `backend/dataset/`:

```
backend/dataset/
├── train/
│   ├── Tomato_Early_blight/
│   ├── Tomato_healthy/
│   └── Tomato_Late_blight/
└── val/
    ├── Tomato_Early_blight/
    ├── Tomato_healthy/
    └── Tomato_Late_blight/
```

Place images in the appropriate folders.

### 3. Run Training

```bash
cd backend
python train_model.py
```

Training uses:
- **MobileNetV2** with ImageNet weights
- **Two-phase training**: Frozen base (20 epochs) → Fine-tuning (20 epochs)
- **Data augmentation**: Rotation, shift, shear, zoom, horizontal flip
- **Callbacks**: ModelCheckpoint, EarlyStopping, ReduceLROnPlateau

### 4. Verify Model

After training, the model will be saved at:
```
backend/models/crop_disease_model.h5
```

Restart the backend server to use the trained model:
```bash
uvicorn main:app --reload --port 8000
```

## 📱 Usage

### Dashboard (`/`)
- Overview of features
- Quick access to detection and history
- List of detectable diseases

### Detection (`/detection`)
- Drag & drop or click to upload tomato leaf image
- Supports JPG, JPEG, PNG (max 10MB)
- Real-time image preview
- Click "Analyze Crop" to get prediction

### Results (`/results/:id`)
- View uploaded image
- Disease prediction with confidence score
- Detailed information:
  - Description
  - Symptoms
  - Causes
  - Treatment recommendations
  - Prevention tips
- Print report option

### History (`/history`)
- Grid view of all previous scans
- View details or delete scans
- Confidence indicators (High/Medium/Low)

## 🎨 Customization

### Color Theme (CSS Variables)

Edit `frontend/src/App.css` to customize:

```css
:root {
  --dark-green: #174D32;    /* Primary dark green */
  --light-green: #8BCB77;   /* Primary light green */
  --white: #FFFFFF;         /* White */
  --background: #F7F9F4;    /* Page background */
  /* ... more variables */
}
```

## 🐛 Troubleshooting

### Backend Issues

**Port 8000 already in use:**
```bash
# Find and kill process
lsof -i :8000
kill -9 <PID>
```

**Module not found errors:**
```bash
# Reinstall dependencies
pip install -r requirements.txt --force-reinstall
```

**Model loading error:**
- Ensure `backend/models/crop_disease_model.h5` exists
- Check TensorFlow version compatibility

### Frontend Issues

**Port 5173 already in use:**
```bash
# Vite will auto-suggest next port, or specify:
npm run dev -- --port 3000
```

**Proxy errors:**
- Ensure backend is running on port 8000
- Check `vite.config.js` proxy configuration

**Module not found:**
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Database Issues

**Database locked:**
- Close any other instances
- Delete `backend/scans.db` to reset (will lose history)

## 📝 License

This project is for educational purposes (college project exhibition).

## 🤝 Contributing

This is a student project. Feel free to fork and experiment!

## 📚 Resources

- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [React Documentation](https://react.dev/)
- [TensorFlow/Keras Guide](https://www.tensorflow.org/guide/keras)
- [MobileNetV2 Paper](https://arxiv.org/abs/1801.04381)
- [PlantVillage Dataset](https://www.kaggle.com/datasets/emmarex/plantdisease)

---

**Built with ❤️ for Agriculture & AI Education**