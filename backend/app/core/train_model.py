
import pandas as pd
import joblib

from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix
)

# Locate dataset
project_root = Path(__file__).resolve().parents[3]

dataset_path = project_root / "datasets" / "fault_dataset.csv"

# Load dataset
df = pd.read_csv(dataset_path)

# Separate input features and target
X = df.drop("Fault_Type", axis=1)
y = df["Fault_Type"]

# Split data: 80% training, 20% testing
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

# Create Random Forest model
model = RandomForestClassifier(
    n_estimators=100,
    random_state=42,
    class_weight="balanced"
)

# Train model
print("\nGRIDGUARD AI")
print("AI FAULT CLASSIFICATION")
print("=" * 45)

print("Training model...")

model.fit(X_train, y_train)

# Make predictions
predictions = model.predict(X_test)

# Evaluate model
accuracy = accuracy_score(y_test, predictions)

print("\nModel training completed!")

print("\nAccuracy:", round(accuracy * 100, 2), "%")

print("\nClassification Report:")
print(classification_report(y_test, predictions))

print("\nConfusion Matrix:")
print(confusion_matrix(y_test, predictions))

# Save trained model
model_path = project_root / "ml_models" / "fault_classifier.pkl"

model_path.parent.mkdir(parents=True, exist_ok=True)

joblib.dump(model, model_path)

print("\nModel saved successfully!")
print(model_path)
