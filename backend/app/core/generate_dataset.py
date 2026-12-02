
import numpy as np
import pandas as pd
from pathlib import Path

# Reproducible dataset
np.random.seed(42)

SAMPLES_PER_CLASS = 500

fault_types = ["NO_FAULT", "LG", "LL", "LLG", "LLL"]

data = []


def add_noise(value, variation=0.05):
    return value + np.random.normal(0, variation)


for fault in fault_types:

    for _ in range(SAMPLES_PER_CLASS):

        # Normal operating conditions
        va = add_noise(1.0)
        vb = add_noise(1.0)
        vc = add_noise(1.0)

        ia = add_noise(0.6)
        ib = add_noise(0.6)
        ic = add_noise(0.6)

        frequency = add_noise(50, 0.1)

        # Single Line-to-Ground fault
        if fault == "LG":
            va = add_noise(0.25)
            ia = add_noise(6.0, 0.5)

        # Line-to-Line fault
        elif fault == "LL":
            vb = add_noise(0.35)
            vc = add_noise(0.35)
            ib = add_noise(5.5, 0.5)
            ic = add_noise(5.5, 0.5)

        # Double Line-to-Ground fault
        elif fault == "LLG":
            vb = add_noise(0.2)
            vc = add_noise(0.2)
            ib = add_noise(7.0, 0.5)
            ic = add_noise(7.0, 0.5)

        # Three-phase fault
        elif fault == "LLL":
            va = add_noise(0.3)
            vb = add_noise(0.3)
            vc = add_noise(0.3)

            ia = add_noise(7.0, 0.5)
            ib = add_noise(7.0, 0.5)
            ic = add_noise(7.0, 0.5)

        data.append({
            "Va": va,
            "Vb": vb,
            "Vc": vc,
            "Ia": ia,
            "Ib": ib,
            "Ic": ic,
            "Frequency": frequency,
            "Fault_Type": fault
        })


# Convert data into a DataFrame
df = pd.DataFrame(data)

# Shuffle all samples
df = df.sample(frac=1, random_state=42).reset_index(drop=True)

# Save dataset in the project's datasets folder
project_root = Path(__file__).resolve().parents[3]
output_path = project_root / "datasets" / "fault_dataset.csv"

output_path.parent.mkdir(parents=True, exist_ok=True)
df.to_csv(output_path, index=False)

print("\nGRIDGUARD AI")
print("FAULT DATASET GENERATION")
print("=" * 45)

print("Total samples:", len(df))
print("Features:", len(df.columns) - 1)

print("\nFault distribution:")
print(df["Fault_Type"].value_counts())

print("\nDataset saved successfully:")
print(output_path)

print("\nFirst five samples:")
print(df.head())
