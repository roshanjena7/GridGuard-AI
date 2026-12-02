
from math import isfinite


# IEC inverse-time overcurrent relay curves
IEC_CURVES = {
    "standard_inverse": {
        "k": 0.14,
        "alpha": 0.02,
        "description": "IEC Standard Inverse",
    },
    "very_inverse": {
        "k": 13.5,
        "alpha": 1.0,
        "description": "IEC Very Inverse",
    },
    "extremely_inverse": {
        "k": 80.0,
        "alpha": 2.0,
        "description": "IEC Extremely Inverse",
    },
}


def calculate_relay_operating_time(
    fault_current_a: float,
    pickup_current_a: float,
    time_multiplier: float,
    curve: str = "standard_inverse",
):
    """
    Calculate IEC inverse-time overcurrent relay operating time.

    Currents are primary-equivalent amperes.
    This is an educational calculation, not a certified
    protection setting or relay trip command.
    """

    # Validate input values
    values = [
        fault_current_a,
        pickup_current_a,
        time_multiplier,
    ]

    if not all(isfinite(value) for value in values):
        raise ValueError("Inputs must be finite numbers.")

    if fault_current_a <= 0:
        raise ValueError("Fault current must be greater than zero.")

    if pickup_current_a <= 0:
        raise ValueError("Pickup current must be greater than zero.")

    if not 0.01 <= time_multiplier <= 1.0:
        raise ValueError(
            "Time multiplier must be between 0.01 and 1.0."
        )

    if curve not in IEC_CURVES:
        raise ValueError(
            "Invalid curve. Choose standard_inverse, "
            "very_inverse or extremely_inverse."
        )

    # Multiple of pickup current
    current_multiple = fault_current_a / pickup_current_a

    if current_multiple <= 1:
        raise ValueError(
            "Fault current must be greater than pickup current "
            "for the relay to operate."
        )

    curve_data = IEC_CURVES[curve]

    k = curve_data["k"]
    alpha = curve_data["alpha"]

    # IEC inverse-time equation
    operating_time = (
        time_multiplier
        * k
        / (current_multiple ** alpha - 1)
    )

    return {
        "relay_curve": curve,
        "curve_description": curve_data["description"],
        "fault_current_a": round(fault_current_a, 4),
        "pickup_current_a": round(pickup_current_a, 4),
        "current_multiple": round(current_multiple, 4),
        "time_multiplier": round(time_multiplier, 4),
        "operating_time_seconds": round(
            operating_time, 6
        ),
        "status": "Success",
        "note": (
            "Educational IEC inverse-time calculation. "
            "Not a certified protection setting."
        ),
    }
