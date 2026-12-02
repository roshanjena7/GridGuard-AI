
from dataclasses import dataclass


@dataclass
class Bus:
    bus_id: int
    bus_type: str
    voltage: float
    angle: float
    p: float = 0.0
    q: float = 0.0


@dataclass
class TransmissionLine:
    from_bus: int
    to_bus: int
    resistance: float
    reactance: float


def create_sample_grid():
    """
    Three-bus example power system.
    All electrical quantities use per-unit values.
    Angles are in degrees.
    Positive P/Q represents net power injection.
    """

    buses = [
        Bus(1, "Slack", 1.06, 0.0),
        Bus(2, "PV", 1.04, 0.0, p=0.5),
        Bus(3, "PQ", 1.0, 0.0, p=-0.6, q=-0.25),
    ]

    lines = [
        TransmissionLine(1, 2, 0.02, 0.06),
        TransmissionLine(1, 3, 0.08, 0.24),
        TransmissionLine(2, 3, 0.06, 0.18),
    ]

    return buses, lines
