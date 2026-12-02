
import numpy as np


def build_ybus(buses, lines):
    """
    Build the Bus Admittance Matrix (Y-Bus).

    Parameters
    ----------
    buses : list
        Bus objects containing bus_id.

    lines : list
        Transmission line objects containing:
        from_bus, to_bus, resistance, reactance.

    Returns
    -------
    numpy.ndarray
        Complex Y-Bus matrix in per-unit.
    """

    if not buses:
        raise ValueError("At least one bus is required")

    n = len(buses)

    # Preserve the exact bus ordering used by load_flow.py
    bus_index = {
        bus.bus_id: index
        for index, bus in enumerate(buses)
    }

    if len(bus_index) != n:
        raise ValueError("Duplicate bus IDs found")

    # Initialize complex Y-Bus matrix
    ybus = np.zeros((n, n), dtype=complex)

    for line in lines:

        from_bus = line.from_bus
        to_bus = line.to_bus

        if from_bus not in bus_index:
            raise ValueError(
                f"Unknown from_bus: {from_bus}"
            )

        if to_bus not in bus_index:
            raise ValueError(
                f"Unknown to_bus: {to_bus}"
            )

        if from_bus == to_bus:
            raise ValueError(
                "A transmission line cannot connect a bus to itself"
            )

        i = bus_index[from_bus]
        j = bus_index[to_bus]

        resistance = float(line.resistance)
        reactance = float(line.reactance)

        impedance = complex(resistance, reactance)

        if not np.isfinite(resistance) or not np.isfinite(reactance):
            raise ValueError("Invalid line impedance")

        if abs(impedance) == 0:
            raise ValueError(
                f"Zero impedance on line {from_bus}-{to_bus}"
            )

        # Series admittance
        admittance = 1 / impedance

        # Off-diagonal elements
        ybus[i, j] -= admittance
        ybus[j, i] -= admittance

        # Diagonal elements
        ybus[i, i] += admittance
        ybus[j, j] += admittance

    return ybus


def print_ybus(ybus):
    """
    Display the Y-Bus matrix in a readable format.
    """

    print("\nGRIDGUARD AI")
    print("BUS ADMITTANCE MATRIX (Y-BUS)")
    print("=" * 60)

    print(np.array2string(
        ybus,
        precision=4,
        suppress_small=True
    ))


def calculate_thevenin_impedance(ybus, buses, fault_bus):
    """Calculate the positive-sequence driving-point Zth with the slack bus fixed.

    The full bus-admittance matrix of an ungrounded series-only network is
    singular because it has no absolute voltage reference. Remove the slack
    bus row/column before solving. The slack bus itself is an ideal voltage
    reference in this demo, so its driving-point impedance is defined as 0 pu.
    """
    ybus = np.asarray(ybus, dtype=complex)
    bus_ids = [bus.bus_id for bus in buses]

    if fault_bus not in bus_ids:
        raise ValueError(f"Fault bus {fault_bus} is not present in the grid")

    slack_indices = [
        index for index, bus in enumerate(buses)
        if str(bus.bus_type).lower() == "slack"
    ]
    if len(slack_indices) != 1:
        raise ValueError("Exactly one slack bus is required for Thevenin calculation")

    slack_index = slack_indices[0]
    fault_index = bus_ids.index(fault_bus)

    if fault_index == slack_index:
        return 0.0 + 0.0j

    keep = [index for index in range(len(buses)) if index != slack_index]
    reduced_ybus = ybus[np.ix_(keep, keep)]
    reduced_fault_index = keep.index(fault_index)

    unit_vector = np.zeros(len(keep), dtype=complex)
    unit_vector[reduced_fault_index] = 1.0

    try:
        impedance_column = np.linalg.solve(reduced_ybus, unit_vector)
    except np.linalg.LinAlgError as error:
        raise ValueError("Reduced Y-Bus is singular; check network connectivity and line data") from error

    z_th = complex(impedance_column[reduced_fault_index])
    if not np.isfinite(z_th.real) or not np.isfinite(z_th.imag):
        raise ValueError("Thevenin impedance calculation produced a non-finite result")
    return z_th
