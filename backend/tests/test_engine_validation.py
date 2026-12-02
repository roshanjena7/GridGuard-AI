import unittest

from app.core.load_flow import solve_load_flow
from app.core.fault_analysis import calculate_fault_current


class GridGuardEngineValidation(unittest.TestCase):
    def test_base_load_flow_converges_and_matches_reference(self):
        result = solve_load_flow(load_scale=1.0)
        self.assertTrue(result["converged"])
        self.assertAlmostEqual(result["buses"][2]["voltage_pu"], 1.000959, places=5)
        self.assertAlmostEqual(result["total_active_loss_pu"], 0.018039, places=5)

    def test_load_scale_changes_solution(self):
        light = solve_load_flow(load_scale=0.75)
        heavy = solve_load_flow(load_scale=1.25)
        self.assertTrue(light["converged"])
        self.assertTrue(heavy["converged"])
        self.assertNotAlmostEqual(
            light["buses"][2]["voltage_pu"], heavy["buses"][2]["voltage_pu"], places=4
        )

    def test_fault_currents_match_demo_reference_cases(self):
        sequence = {
            "positive_sequence": 0.02 + 0.10j,
            "negative_sequence": 0.02 + 0.10j,
            "zero_sequence": 0.05 + 0.20j,
        }
        expected = {"LG": 7.317073, "LL": 8.492078, "LLG": 5.8343, "LLL": 9.805806}
        for fault_type, reference in expected.items():
            with self.subTest(fault_type=fault_type):
                result = calculate_fault_current(fault_type=fault_type, **sequence)
                self.assertAlmostEqual(result["fault_current_pu"], reference, places=4)


if __name__ == "__main__":
    unittest.main()
