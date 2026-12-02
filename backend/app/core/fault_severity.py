
def analyze_fault_severity(fault_current_pu: float):
    """
    Demonstration fault severity analyzer.

    Thresholds are illustrative only.
    They must be calibrated using actual system ratings,
    equipment limits and protection settings before real use.
    """

    if fault_current_pu < 0:
        raise ValueError("Fault current cannot be negative")

    if fault_current_pu < 2.0:
        severity = "MILD"
        level = 1
        recommendation = "Monitor electrical parameters."

    elif fault_current_pu < 4.0:
        severity = "MODERATE"
        level = 2
        recommendation = "Investigate the affected circuit."

    elif fault_current_pu < 7.0:
        severity = "SEVERE"
        level = 3
        recommendation = "Urgently investigate the fault and protection status."

    else:
        severity = "CRITICAL"
        level = 4
        recommendation = "Potentially dangerous fault current. Follow the approved protection and isolation procedures."

    return {
        "severity": severity,
        "severity_level": level,
        "fault_current_pu": round(float(fault_current_pu), 4),
        "threshold_type": "DEMONSTRATION_ONLY",
        "recommendation": recommendation
    }


if __name__ == "__main__":

    print("\nGRIDGUARD AI")
    print("FAULT SEVERITY ANALYZER")
    print("=" * 50)

    test_currents = [1.5, 3.0, 5.5, 8.5]

    for current in test_currents:
        result = analyze_fault_severity(current)

        print(f"\nFault Current: {current} pu")
        print("Severity:", result["severity"])
        print("Level:", result["severity_level"])
        print("Recommendation:", result["recommendation"])
