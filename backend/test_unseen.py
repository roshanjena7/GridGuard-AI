
import joblib
import pandas as pd

from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix
)

# Project paths
BASE_DIR = Path(__file__).resolve().parent.parent

DATASET_PATH = BASE_DIR / "datasets" / "fault_dataset.csv"
MODEL_PATH = BASE_DIR / "ml_models" / "fault_classifier.pkl"

print("\nGRIDGUARD AI - UNSEEN DATASET VALIDATION")
print("=" * 55)

# Check files
if not DATASET_PATH.exists():
    raise FileNotFoundError(f"Dataset not found: {DATASET_PATH}")

if not MODEL_PATH.exists():
    raise FileNotFoundError(f"Model not found: {MODEL_PATH}")

# Load dataset and trained model
df = pd.read_csv(DATASET_PATH)
model = joblib.load(MODEL_PATH)

# Separate features and target
X = df.drop("Fault_Type", axis=1)
y = df["Fault_Type"]

# Recreate the original training split
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

print("\nDATASET INFORMATION")
print("-" * 40)
print("Total samples:", len(df))
print("Training samples:", len(X_train))
print("Testing samples:", len(X_test))

# Predict using the already-trained model
predictions = model.predict(X_test)

# Calculate accuracy
accuracy = accuracy_score(y_test, predictions) * 100

print("\nMODEL PERFORMANCE")
print("-" * 40)
print("Unseen test accuracy:", round(accuracy, 2), "%")

print("\nCLASSIFICATION REPORT")
print("-" * 55)
print(classification_report(y_test, predictions, zero_division=0))

print("\nCONFUSION MATRIX")
print("-" * 55)

labels = list(model.classes_)

matrix = confusion_matrix(
    y_test,
    predictions,
    labels=labels
)

print("Class order:", labels)
print(matrix)

# Show incorrect predictions
wrong = X_test[predictions != y_test.to_numpy()].copy()
wrong["Actual"] = y_test[predictions != y_test.to_numpy()]
wrong["Predicted"] = predictions[predictions != y_test.to_numpy()]

print("\nINCORRECT PREDICTIONS")
print("-" * 40)

if wrong.empty:
    print("No incorrect predictions!")
else:
    print(wrong.to_string(index=False))

print("\nUNSEEN DATASET VALIDATION COMPLETED")
