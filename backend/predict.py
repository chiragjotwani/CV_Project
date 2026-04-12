import sys
import json
import numpy as np
import os

# Hide tensorflow warnings
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3' 

def predict(model_path, image_path):
    try:
        import tensorflow as tf
        from PIL import Image

        IMAGE_SIZE = (128, 128)
        CLASS_NAMES = [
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
        ]

        model = tf.keras.models.load_model(model_path)
        img = Image.open(image_path).convert('RGB')
        img = img.resize(IMAGE_SIZE)
        img_array = np.array(img) / 255.0
        img_array = np.expand_dims(img_array, axis=0)

        prediction = model.predict(img_array, verbose=0)
        predicted_idx = np.argmax(prediction[0])
        confidence = float(np.max(prediction[0])) * 100
        predicted_class = CLASS_NAMES[predicted_idx]

        top_indices = np.argsort(prediction[0])[::-1][:3]
        top_predictions = []
        for idx in top_indices:
            cls = CLASS_NAMES[idx]
            conf = float(prediction[0][idx]) * 100
            top_predictions.append({
                'class': cls,
                'confidence': round(conf, 2)
            })

        result = {
            'predicted_class': predicted_class,
            'confidence': round(confidence, 2),
            'top_predictions': top_predictions
        }

        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(json.dumps({"error": "Usage: python predict.py <model_path> <image_path>"}), file=sys.stderr)
        sys.exit(1)
    
    predict(sys.argv[1], sys.argv[2])
