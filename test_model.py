#!/usr/local/bin/python3.11
import tensorflow as tf
import os
import json

model_path = '/Users/hariomvatschip/AgriSightAI/backend/models/crop_disease_model.keras'
print(f'Model path: {model_path}')
print(f'Exists: {os.path.exists(model_path)}')

model = tf.keras.models.load_model(model_path, compile=False)
print(f'Model loaded successfully!')
print(f'Model type: {type(model)}')
print(f'Class names attr: {getattr(model, "class_names", None)}')

# Load class_names.json
class_names_path = '/Users/hariomvatschip/AgriSightAI/backend/models/class_names.json'
with open(class_names_path, 'r') as f:
    class_names = json.load(f)
print(f'Class names from JSON: {class_names}')