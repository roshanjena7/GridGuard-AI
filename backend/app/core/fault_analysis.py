
import numpy as np


def calculate_fault_current(
    fault_type,
    positive_sequence,
    negative_sequence,
    zero_sequence,
    fault_impedance=0j,
    prefault_voltage=1.0
):
    """
    Calculate symmetrical short-circuit current.

    All impedances and voltages are in per-unit.
    Prefault voltage is the positive-sequence
    Thevenin voltage at the fault location.

    Assumes balanced prefault conditions.
    """

    z1 = complex(positive_sequence)
    z2 = complex(negative_sequence)
    z0 = complex(zero_sequence)
    zf = complex(fault_impedance)
    v = complex(prefault_voltage)

    fault_type = fault_type.upper()

    if fault_type == "LG":
        # Single line-to-ground fault
        denominator = z1 + z2 + z0 + 3 * zf

        if abs(denominator) == 0:
            raise ValueError("Total fault impedance cannot be zero")

        i1 = v / denominator
        i2 = i1
        i0 = i1

        fault_current = 3 * i0

    elif fault_type == "LL":
        # Line-to-line fault
        denominator = z1 + z2 + zf

        if abs(denominator) == 0:
            raise ValueError("Total fault impedance cannot be zero")

        i1 = v / denominator
        i2 = -i1
        i0 = 0j

        fault_current = np.sqrt(3) * abs(i1)

    elif fault_type == "LLG":
        # Double line-to-ground fault
        denominator = z2 + z0 + 3 * zf

        if abs(denominator) == 0:
            raise ValueError("Sequence impedance cannot be zero")

        i1 = v / (
            z1 + (z2 * (z0 + 3 * zf)) / denominator
        )

        i2 = -i1 * (z0 + 3 * zf) / denominator
        i0 = -i1 * z2 / denominator

        fault_current = abs(3 * i0)

    elif fault_type == "LLL":
        # Balanced three-phase fault
        denominator = z1 + zf

        if abs(denominator) == 0:
            raise ValueError("Total fault impedance cannot be zero")

        i1 = v / denominator
        i2 = 0j
        i0 = 0j

        fault_current = abs(i1)

    else:
        raise ValueError(
            "Unsupported fault type. Use LG, LL, LLG or LLL."
        )

    return {
        "fault_type": fault_type,
        "positive_sequence_current": abs(i1),
        "negative_sequence_current": abs(i2),
        "zero_sequence_current": abs(i0),
        "fault_current_pu": float(abs(fault_current)),
        "fault_impedance_pu": abs(zf)
    }


if __name__ == "__main__":

    # Example sequence impedances
    Z1 = 0.02 + 0.10j
    Z2 = 0.02 + 0.10j
    Z0 = 0.05 + 0.20j

    print("\nGRIDGUARD AI")
    print("SHORT-CIRCUIT FAULT ANALYSIS")
    print("=" * 50)

    for fault in ["LG", "LL", "LLG", "LLL"]:

        result = calculate_fault_current(
            fault_type=fault,
            positive_sequence=Z1,
            negative_sequence=Z2,
            zero_sequence=Z0
        )

        print(f"\nFault: {result['fault_type']}")
        print(
            "Fault Current:",
            round(result["fault_current_pu"], 4),
            "pu"
        )
