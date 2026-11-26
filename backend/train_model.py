"""
Training script for AgriSightAI Crop Disease Detection Model.

This script trains a MobileNetV2 model on the PlantVillage dataset
for three classes: Tomato Healthy, Tomato Early Blight, Tomato Late Blight.

DATASET SETUP:
1. Download the PlantVillage dataset from:
   https://www.kaggle.com/datasets/emmarex/plantdisease
   OR
   https://github.com/spMohanty/PlantVillage-Dataset

2. Organize the dataset folder structure:
   dataset/
   ├── train/
   │   ├── Tomato_Early_blight/
   │   ├── Tomato_healthy/
   │   └── Tomato_Late_blight/
   └── val/
       ├── Tomato_Early_blight/
       ├── Tomato_healthy/
       └── Tomato_Late_blight/

3. Place the dataset folder in the backend directory or update DATA_DIR below.

USAGE:
   python train_model.py
"""

import os
import numpy as np
import tensorflow as tf
from tensorflow.keras.applications import MobileNetV2
from tensorflow.keras.layers import Dense, GlobalAveragePooling2D, Dropout
from tensorflow.keras.models import Model
from tensorflow.keras.optimizers import Adam
from tensorflow.keras.callbacks import ModelCheckpoint, EarlyStopping, ReduceLROnPlateau
from tensorflow.keras.preprocessing.image import ImageDataGenerator
import json

# Configuration
DATA_DIR = os.path.join(os.path.dirname(__file__), "dataset")
MODEL_SAVE_PATH = os.path.join(os.path.dirname(__file__), "models", "crop_disease_model.h5")
CLASS_NAMES = ["Tomato_Early_blight", "Tomato_healthy", "Tomato_Late_blight"]
NUM_CLASSES = len(CLASS_NAMES)
IMG_SIZE = (224, 224)
BATCH_SIZE = 32
EPOCHS = 20
LEARNING_RATE = 0.0001

def check_dataset():
    """Verify dataset structure exists."""
    train_dir = os.path.join(DATA_DIR, "train")
    val_dir = os.path.join(DATA_DIR, "val")

    if not os.path.exists(train_dir):
        print(f"ERROR: Training directory not found: {train_dir}")
        print("\nPlease organize your dataset as follows:")
        print("dataset/")
        print("├── train/")
        print("│   ├── Tomato_Early_blight/")
        print("│   ├── Tomato_healthy/")
        print("│   └── Tomato_Late_blight/")
        print("└── val/")
        print("    ├── Tomato_Early_blight/")
        print("    ├── Tomato_healthy/")
        print("    └── Tomato_Late_blight/")
        return False

    # Check each class folder
    for class_name in CLASS_NAMES:
        train_class = os.path.join(train_dir, class_name)
        val_class = os.path.join(val_dir, class_name)

        if not os.path.exists(train_class):
            print(f"WARNING: Missing training folder: {train_class}")
        else:
            count = len([f for f in os.listdir(train_class) if f.lower().endswith(('.jpg', '.jpeg', '.png'))])
            print(f"  {class_name} (train): {count} images")

        if not os.path.exists(val_class):
            print(f"WARNING: Missing validation folder: {val_class}")
        else:
            count = len([f for f in os.listdir(val_class) if f.lower().endswith(('.jpg', '.jpeg', '.png'))])
            print(f"  {class_name} (val): {count} images")

    return True

def create_data_generators():
    """Create training and validation data generators with augmentation."""

    # Training data generator with augmentation
    train_datagen = ImageDataGenerator(
        rescale=1./255,
        rotation_range=20,
        width_shift_range=0.2,
        height_shift_range=0.2,
        shear_range=0.2,
        zoom_range=0.2,
        horizontal_flip=True,
        fill_mode='nearest'
    )

    # Validation data generator (only rescaling)
    val_datagen = ImageDataGenerator(rescale=1./255)

    train_generator = train_datagen.flow_from_directory(
        os.path.join(DATA_DIR, "train"),
        target_size=IMG_SIZE,
        batch_size=BATCH_SIZE,
        class_mode='categorical',
        classes=CLASS_NAMES,
        shuffle=True,
        seed=42
    )

    val_generator = val_datagen.flow_from_directory(
        os.path.join(DATA_DIR, "val"),
        target_size=IMG_SIZE,
        batch_size=BATCH_SIZE,
        class_mode='categorical',
        classes=CLASS_NAMES,
        shuffle=False,
        seed=42
    )

    return train_generator, val_generator

def build_model():
    """Build the MobileNetV2 model with custom classification head."""

    # Load pre-trained MobileNetV2 without top layers
    base_model = MobileNetV2(
        weights='imagenet',
        include_top=False,
        input_shape=(IMG_SIZE[0], IMG_SIZE[1], 3)
    )

    # Freeze base model layers
    base_model.trainable = False

    # Add custom classification head
    x = base_model.output
    x = GlobalAveragePooling2D()(x)
    x = Dropout(0.3)(x)
    x = Dense(128, activation='relu')(x)
    x = Dropout(0.2)(x)
    predictions = Dense(NUM_CLASSES, activation='softmax')(x)

    model = Model(inputs=base_model.input, outputs=predictions)

    # Compile model
    model.compile(
        optimizer=Adam(learning_rate=LEARNING_RATE),
        loss='categorical_crossentropy',
        metrics=['accuracy']
    )

    return model, base_model

def train():
    """Main training function."""

    print("=" * 60)
    print("AgriSightAI - Crop Disease Detection Model Training")
    print("=" * 60)

    # Check dataset
    print("\nChecking dataset...")
    if not check_dataset():
        return

    # Create models directory
    os.makedirs(os.path.dirname(MODEL_SAVE_PATH), exist_ok=True)

    # Create data generators
    print("\nCreating data generators...")
    train_generator, val_generator = create_data_generators()

    print(f"Training samples: {train_generator.samples}")
    print(f"Validation samples: {val_generator.samples}")
    print(f"Classes: {train_generator.class_indices}")

    # Build model
    print("\nBuilding model...")
    model, base_model = build_model()
    model.summary()

    # Callbacks
    callbacks = [
        ModelCheckpoint(
            MODEL_SAVE_PATH,
            monitor='val_accuracy',
            save_best_only=True,
            mode='max',
            verbose=1
        ),
        EarlyStopping(
            monitor='val_accuracy',
            patience=5,
            restore_best_weights=True,
            mode='max',
            verbose=1
        ),
        ReduceLROnPlateau(
            monitor='val_loss',
            factor=0.5,
            patience=3,
            min_lr=1e-7,
            verbose=1
        )
    ]

    # Phase 1: Train only the top layers (frozen base)
    print("\n" + "=" * 60)
    print("Phase 1: Training classification head (frozen base)")
    print("=" * 60)

    history1 = model.fit(
        train_generator,
        validation_data=val_generator,
        epochs=EPOCHS,
        callbacks=callbacks,
        verbose=1
    )

    # Phase 2: Fine-tune the base model
    print("\n" + "=" * 60)
    print("Phase 2: Fine-tuning (unfreeze base model)")
    print("=" * 60)

    # Unfreeze base model for fine-tuning
    base_model.trainable = True

    # Freeze early layers, only fine-tune later layers
    for layer in base_model.layers[:-30]:
        layer.trainable = False

    # Recompile with lower learning rate
    model.compile(
        optimizer=Adam(learning_rate=LEARNING_RATE / 10),
        loss='categorical_crossentropy',
        metrics=['accuracy']
    )

    # Continue training
    history2 = model.fit(
        train_generator,
        validation_data=val_generator,
        epochs=EPOCHS,
        callbacks=callbacks,
        verbose=1
    )

    # Save final model
    model.save(MODEL_SAVE_PATH)
    print(f"\nModel saved to: {MODEL_SAVE_PATH}")

    # Save class indices for reference
    class_indices_path = os.path.join(os.path.dirname(MODEL_SAVE_PATH), "class_indices.json")
    with open(class_indices_path, 'w') as f:
        json.dump(train_generator.class_indices, f)
    print(f"Class indices saved to: {class_indices_path}")

    # Print final results
    print("\n" + "=" * 60)
    print("Training Complete!")
    print("=" * 60)

    # Evaluate on validation set
    val_loss, val_acc = model.evaluate(val_generator, verbose=0)
    print(f"Final Validation Accuracy: {val_acc * 100:.2f}%")
    print(f"Final Validation Loss: {val_loss:.4f}")

    # Test prediction on a sample
    print("\nTesting prediction on validation sample...")
    test_batch, test_labels = next(val_generator)
    predictions = model.predict(test_batch[:5], verbose=0)

    for i in range(min(5, len(test_batch))):
        pred_class = CLASS_NAMES[np.argmax(predictions[i])]
        true_class = CLASS_NAMES[np.argmax(test_labels[i])]
        confidence = np.max(predictions[i]) * 100
        print(f"  Sample {i+1}: Predicted={pred_class} ({confidence:.1f}%), True={true_class}")

if __name__ == "__main__":
    train()