
import joblib
import pandas as pd
import numpy as np
from pathlib import Path
from sklearn.metrics import confusion_matrix, classification_report, accuracy_score

BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = BASE_DIR / "ml_models" / "fault_classifier.pkl"

print("\nGRIDGUARD AI - RANDOM NOISE TEST")
print("=" * 50)

model = joblib.load(MODEL_PATH)
rng = np.random.default_rng(42)

test_samples = {
    "LG": [0.25, 1.0, 1.0, 6.0, 0.6, 0.6, 50.0],
    "LL": [1.0, 0.35, 0.35, 0.6, 5.5, 5.5, 50.0],
    "LLG": [1.0, 0.2, 0.2, 0.6, 7.0, 7.0, 50.0],
    "LLL": [0.3, 0.3, 0.3, 7.0, 7.0, 7.0, 50.0],
    "NO_FAULT": [1.0, 1.0, 1.0, 0.6, 0.6, 0.6, 50.0]
}

features = [
    "Va", "Vb", "Vc", "Ia", "Ib", "Ic", "Frequency"
]

actual = []
predicted = []

tests_per_class = 100

for fault_type, values in test_samples.items():

    for _ in range(tests_per_class):
        noisy_values = []

        for i, value in enumerate(values):
            if i < 6:
                # Independent measurement variation of +/- 5%
                factor = rng.uniform(0.95, 1.05)
                noisy_values.append(value * factor)
            else:
                # Frequency variation of +/- 0.2 Hz
                noisy_values.append(value + rng.uniform(-0.2, 0.2))

        input_data = pd.DataFrame(
            [noisy_values],
            columns=features
        )

        result = model.predict(input_data)[0]

        actual.append(fault_type)
        predicted.append(result)

accuracy = accuracy_score(actual, predicted) * 100

print("\nTOTAL TESTS:", len(actual))
print("CORRECT PREDICTIONS:", sum(
    a == p for a, p in zip(actual, predicted)
))
print("OVERALL ACCURACY:", round(accuracy, 2), "%")

print("\nCLASSIFICATION REPORT")
print("=" * 50)
print(classification_report(actual, predicted, zero_division=0))

print("\nCONFUSION MATRIX")
print("=" * 50)
print(confusion_matrix(
    actual,
    predicted,
    labels=list(test_samples.keys())
))

print("\nRANDOM NOISE TEST COMPLETED")
