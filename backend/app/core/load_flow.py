
import numpy as np

from app.core.power_system import create_sample_grid
from app.core.ybus import build_ybus


def calculate_power(ybus, voltage, angle):
    """
    Calculate bus active and reactive power injections.
    Angles are in radians.
    """

    voltage_complex = voltage * np.exp(1j * angle)

    current = ybus @ voltage_complex

    apparent_power = voltage_complex * np.conj(current)

    return apparent_power.real, apparent_power.imag


def calculate_line_flows(buses, lines, voltage, angle):
    """
    Calculate transmission-line active and reactive power flows.

    Power is calculated at both ends of every line.
    Positive values represent power entering the line
    from the corresponding bus.

    All values are in per-unit.
    """

    voltage_complex = voltage * np.exp(1j * angle)

    bus_index = {
        bus.bus_id: index
        for index, bus in enumerate(buses)
    }

    line_results = []

    total_active_loss = 0.0
    total_reactive_loss = 0.0

    for line in lines:

        i = bus_index[line.from_bus]
        j = bus_index[line.to_bus]

        resistance = line.resistance
        reactance = line.reactance

        impedance = complex(resistance, reactance)

        if abs(impedance) == 0:
            raise ValueError(
                f"Invalid impedance on line "
                f"{line.from_bus}-{line.to_bus}"
            )

        # Series line admittance
        admittance = 1 / impedance

        # Complex bus voltages
        voltage_from = voltage_complex[i]
        voltage_to = voltage_complex[j]

        # Current entering the line from each end
        current_from = (
            voltage_from - voltage_to
        ) * admittance

        current_to = (
            voltage_to - voltage_from
        ) * admittance

        # Complex power at both ends
        power_from = voltage_from * np.conj(current_from)
        power_to = voltage_to * np.conj(current_to)

        # Transmission-line losses
        power_loss = power_from + power_to

        active_loss = float(power_loss.real)
        reactive_loss = float(power_loss.imag)

        total_active_loss += active_loss
        total_reactive_loss += reactive_loss

        line_results.append({
            "from_bus": line.from_bus,
            "to_bus": line.to_bus,

            "resistance_pu": round(
                float(resistance), 6
            ),

            "reactance_pu": round(
                float(reactance), 6
            ),

            "from_bus_active_power_pu": round(
                float(power_from.real), 6
            ),

            "from_bus_reactive_power_pu": round(
                float(power_from.imag), 6
            ),

            "to_bus_active_power_pu": round(
                float(power_to.real), 6
            ),

            "to_bus_reactive_power_pu": round(
                float(power_to.imag), 6
            ),

            "active_power_loss_pu": round(
                active_loss, 6
            ),

            "reactive_power_loss_pu": round(
                reactive_loss, 6
            ),

            "current_from_pu": round(
                float(abs(current_from)), 6
            ),

            "current_to_pu": round(
                float(abs(current_to)), 6
            )
        })

    return {
        "lines": line_results,

        "total_active_loss_pu": round(
            total_active_loss, 6
        ),

        "total_reactive_loss_pu": round(
            total_reactive_loss, 6
        )
    }


def solve_load_flow(tolerance=1e-8, max_iterations=30, load_scale=1.0):

    buses, lines = create_sample_grid()

    ybus = build_ybus(buses, lines)

    n = len(buses)

    # Identify bus types
    slack = [
        i for i, b in enumerate(buses)
        if b.bus_type == "Slack"
    ]

    pv = [
        i for i, b in enumerate(buses)
        if b.bus_type == "PV"
    ]

    pq = [
        i for i, b in enumerate(buses)
        if b.bus_type == "PQ"
    ]

    if len(slack) != 1:
        raise ValueError(
            "Exactly one slack bus is required"
        )

    non_slack = pv + pq

    # Initialize voltage magnitudes and angles
    voltage = np.array(
        [b.voltage for b in buses],
        dtype=float
    )

    angle = np.radians(
        np.array(
            [b.angle for b in buses],
            dtype=float
        )
    )

    # Specified net power injections. Interactive simulation scales
    # the PQ-bus demand while leaving slack/PV setpoints unchanged.
    if not np.isfinite(load_scale) or not 0.5 <= load_scale <= 1.5:
        raise ValueError("Load scale must be between 0.5 and 1.5.")

    p_spec = np.array([b.p for b in buses], dtype=float)
    q_spec = np.array([b.q for b in buses], dtype=float)

    for index, bus in enumerate(buses):
        if bus.bus_type == "PQ":
            p_spec[index] *= load_scale
            q_spec[index] *= load_scale

    G = ybus.real
    B = ybus.imag

    converged = False

    for iteration in range(1, max_iterations + 1):

        p_calc, q_calc = calculate_power(
            ybus, voltage, angle
        )

        # Mismatch vector
        delta_p = (
            p_spec[non_slack] - p_calc[non_slack]
        )

        delta_q = (
            q_spec[pq] - q_calc[pq]
        )

        mismatch = np.concatenate([
            delta_p,
            delta_q
        ])

        max_error = np.max(np.abs(mismatch))

        if max_error < tolerance:
            converged = True
            break

        # Build Newton-Raphson Jacobian
        npv = len(non_slack)
        npq = len(pq)

        H = np.zeros((npv, npv))
        N = np.zeros((npv, npq))
        M = np.zeros((npq, npv))
        L = np.zeros((npq, npq))

        # H = dP / dAngle
        for a, i in enumerate(non_slack):
            for b, k in enumerate(non_slack):

                if i == k:
                    H[a, b] = (
                        -q_calc[i]
                        - B[i, i] * voltage[i] ** 2
                    )
                else:
                    d = angle[i] - angle[k]

                    H[a, b] = (
                        voltage[i] * voltage[k]
                        * (
                            G[i, k] * np.sin(d)
                            - B[i, k] * np.cos(d)
                        )
                    )

        # N = dP / dVoltage
        for a, i in enumerate(non_slack):
            for b, k in enumerate(pq):

                if i == k:
                    N[a, b] = (
                        p_calc[i] / voltage[i]
                        + G[i, i] * voltage[i]
                    )
                else:
                    d = angle[i] - angle[k]

                    N[a, b] = voltage[i] * (
                        G[i, k] * np.cos(d)
                        + B[i, k] * np.sin(d)
                    )

        # M = dQ / dAngle
        for a, i in enumerate(pq):
            for b, k in enumerate(non_slack):

                if i == k:
                    M[a, b] = (
                        p_calc[i]
                        - G[i, i] * voltage[i] ** 2
                    )
                else:
                    d = angle[i] - angle[k]

                    M[a, b] = (
                        -voltage[i] * voltage[k]
                        * (
                            G[i, k] * np.cos(d)
                            + B[i, k] * np.sin(d)
                        )
                    )

        # L = dQ / dVoltage
        for a, i in enumerate(pq):
            for b, k in enumerate(pq):

                if i == k:
                    L[a, b] = (
                        q_calc[i] / voltage[i]
                        - B[i, i] * voltage[i]
                    )
                else:
                    d = angle[i] - angle[k]

                    L[a, b] = voltage[i] * (
                        G[i, k] * np.sin(d)
                        - B[i, k] * np.cos(d)
                    )

        # Complete Jacobian matrix
        jacobian = np.block([
            [H, N],
            [M, L]
        ])

        try:
            correction = np.linalg.solve(
                jacobian,
                mismatch
            )

        except np.linalg.LinAlgError as exc:
            raise RuntimeError(
                "Load flow Jacobian is singular"
            ) from exc

        # Update voltage angles
        angle[non_slack] += correction[:npv]

        # Update PQ bus voltage magnitudes
        voltage[pq] += correction[npv:]

        if np.any(voltage[pq] <= 0):
            raise RuntimeError(
                "Invalid voltage encountered during iteration"
            )

    # Calculate final bus powers
    p_calc, q_calc = calculate_power(
        ybus, voltage, angle
    )

    if not converged:

        final_error = np.max(
            np.abs(
                np.concatenate([
                    p_spec[non_slack] - p_calc[non_slack],
                    q_spec[pq] - q_calc[pq]
                ])
            )
        )

        converged = final_error < tolerance

    # Prepare bus results
    results = []

    for i, bus in enumerate(buses):

        results.append({
            "bus": bus.bus_id,
            "type": bus.bus_type,

            "voltage_pu": round(
                float(voltage[i]), 6
            ),

            "angle_degree": round(
                float(np.degrees(angle[i])), 6
            ),

            "active_power_pu": round(
                float(p_calc[i]), 6
            ),

            "reactive_power_pu": round(
                float(q_calc[i]), 6
            )
        })

    # Calculate transmission-line power flows
    line_flow_results = calculate_line_flows(
        buses,
        lines,
        voltage,
        angle
    )

    return {
        "converged": converged,
        "iterations": iteration,
        "tolerance": tolerance,
        "buses": results,

        "line_flows": line_flow_results["lines"],

        "total_active_loss_pu":
            line_flow_results["total_active_loss_pu"],

        "total_reactive_loss_pu":
            line_flow_results["total_reactive_loss_pu"]
    }


if __name__ == "__main__":

    result = solve_load_flow()

    print("\nGRIDGUARD AI")
    print("NEWTON-RAPHSON LOAD FLOW ANALYSIS")
    print("=" * 55)

    print("Converged:", result["converged"])
    print("Iterations:", result["iterations"])

    print("\nBUS RESULTS")

    for bus in result["buses"]:

        print(
            f"Bus {bus['bus']} ({bus['type']}): "
            f"Voltage = {bus['voltage_pu']} pu, "
            f"Angle = {bus['angle_degree']} degrees, "
            f"P = {bus['active_power_pu']} pu, "
            f"Q = {bus['reactive_power_pu']} pu"
        )

    print("\nTRANSMISSION LINE POWER FLOWS")
    print("=" * 55)

    for line in result["line_flows"]:

        print(
            f"\nLine {line['from_bus']} -> {line['to_bus']}"
        )

        print(
            f"  From-end P = "
            f"{line['from_bus_active_power_pu']} pu"
        )

        print(
            f"  From-end Q = "
            f"{line['from_bus_reactive_power_pu']} pu"
        )

        print(
            f"  To-end P = "
            f"{line['to_bus_active_power_pu']} pu"
        )

        print(
            f"  To-end Q = "
            f"{line['to_bus_reactive_power_pu']} pu"
        )

        print(
            f"  Active Loss = "
            f"{line['active_power_loss_pu']} pu"
        )

        print(
            f"  Reactive Loss = "
            f"{line['reactive_power_loss_pu']} pu"
        )

    print("\nTOTAL TRANSMISSION LOSSES")
    print("=" * 55)

    print(
        "Active Power Loss:",
        result["total_active_loss_pu"],
        "pu"
    )

    print(
        "Reactive Power Loss:",
        result["total_reactive_loss_pu"],
        "pu"
    )
