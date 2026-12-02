from fastapi import APIRouter, HTTPException, Query

from pydantic import BaseModel, Field

from pathlib import Path

from datetime import datetime

import math

import joblib

import pandas as pd

import numpy as np

from app.core.power_system import create_sample_grid

from app.core.ybus import build_ybus, calculate_thevenin_impedance

from app.core.load_flow import solve_load_flow

from app.core.fault_analysis import calculate_fault_current

from app.core.database import (

    save_fault,

    get_fault_history,

    clear_fault_history,

)

from app.core.fault_severity import analyze_fault_severity

from app.core.protection_coordination import (

    calculate_relay_operating_time,

)

router = APIRouter(

    prefix="/api/power",

    tags=["Power System Analysis"],

)

# ---------------------------------------------------------

# AI MODEL PATH

# ---------------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parents[3]

MODEL_PATH = PROJECT_ROOT / "ml_models" / "fault_classifier.pkl"

# ---------------------------------------------------------

# AI FAULT PREDICTION INPUT

# ---------------------------------------------------------

class FaultPredictionInput(BaseModel):

    Va: float = Field(..., ge=0, le=2.0, description="Phase A voltage")

    Vb: float = Field(..., ge=0, le=2.0, description="Phase B voltage")

    Vc: float = Field(..., ge=0, le=2.0, description="Phase C voltage")

    Ia: float = Field(..., ge=0, le=100.0, description="Phase A current")

    Ib: float = Field(..., ge=0, le=100.0, description="Phase B current")

    Ic: float = Field(..., ge=0, le=100.0, description="Phase C current")

    Frequency: float = Field(
        ..., ge=45.0, le=55.0, description="System frequency in Hz"
    )

# ---------------------------------------------------------

class GridSimulationInput(BaseModel):
    load_scale: float = Field(1.0, ge=0.5, le=1.5, description="Scale the PQ bus load from 50% to 150%")
    fault_type: str | None = Field(None, description="Optional fault to calculate: LG, LL, LLG or LLL")


class RelayCoordinationInput(BaseModel):
    fault_current_a: float = Field(..., gt=0)
    primary_pickup_a: float = Field(..., gt=0)
    primary_tms: float = Field(0.1, ge=0.01, le=1.0)
    backup_pickup_a: float = Field(..., gt=0)
    backup_tms: float = Field(0.2, ge=0.01, le=1.0)
    curve: str = Field("standard_inverse")
    target_margin_seconds: float = Field(0.3, ge=0.0, le=2.0)


# HELPER: CONVERT NUMPY VALUES TO JSON-SAFE VALUES

# ---------------------------------------------------------

def make_json_safe(value):

    """

    Convert numpy arrays, numpy scalars, and complex numbers

    into values that can safely be returned as JSON.

    Complex numbers are represented as {"real": ..., "imag": ...}.

    """

    # Python complex values cannot be serialized directly as JSON.

    if isinstance(value, complex):

        return {

            "real": float(value.real),

            "imag": float(value.imag),

        }

    # Convert arrays to lists, then recursively process their contents.

    if hasattr(value, "tolist"):

        return make_json_safe(value.tolist())

    # Convert numpy scalar values to regular Python values.

    if hasattr(value, "item"):

        return make_json_safe(value.item())

    if isinstance(value, dict):

        return {

            key: make_json_safe(item)

            for key, item in value.items()

        }

    if isinstance(value, (list, tuple)):

        return [

            make_json_safe(item)

            for item in value

        ]

    return value

# ---------------------------------------------------------

# 1. NEWTON-RAPHSON LOAD FLOW ANALYSIS

# ---------------------------------------------------------

@router.get("/load-flow")

def get_load_flow():

    try:

        # solve_load_flow() creates the sample buses and lines internally.

        # Do not pass the grid tuple as the tolerance argument.

        results = solve_load_flow()

        return {

            "project": "GridGuard AI",

            "analysis": "Newton-Raphson Load Flow",

            "status": "Success",

            "results": make_json_safe(results),

        }

    except Exception as error:

        raise HTTPException(

            status_code=500,

            detail=str(error),

        )

# ---------------------------------------------------------

# 2. Y-BUS MATRIX

# ---------------------------------------------------------

@router.get("/ybus")

def get_ybus_matrix():

    try:

        # build_ybus expects two arguments: buses and transmission lines.

        buses, lines = create_sample_grid()

        ybus = build_ybus(buses, lines)

        if isinstance(ybus, tuple):

            real_matrix, imag_matrix = ybus

            results = {

                "real": make_json_safe(real_matrix),

                "imag": make_json_safe(imag_matrix),

            }

        elif hasattr(ybus, "real") and hasattr(ybus, "imag"):

            # A complex Y-Bus matrix is returned as separate real and
            # imaginary matrices so the API response is valid JSON.

            results = {

                "real": make_json_safe(ybus.real),

                "imag": make_json_safe(ybus.imag),

            }

        else:

            results = make_json_safe(ybus)

        return {

            "project": "GridGuard AI",

            "analysis": "Y-Bus Matrix",

            "status": "Success",

            "results": results,

        }

    except Exception as error:

        raise HTTPException(

            status_code=500,

            detail=str(error),

        )

# ---------------------------------------------------------

# 3. SHORT-CIRCUIT FAULT ANALYSIS

# ---------------------------------------------------------

@router.get("/fault-analysis")

def get_fault_analysis(

    fault_type: str = Query(

        "LG",

        description="LG, LL, LLG or LLL",

    )

):

    try:

        valid_faults = ["LG", "LL", "LLG", "LLL"]

        fault_type = fault_type.upper()

        if fault_type not in valid_faults:

            raise HTTPException(

                status_code=400,

                detail=(

                    "Invalid fault type. "

                    "Choose LG, LL, LLG or LLL."

                ),

            )

        # Sequence Thevenin impedances for the sample grid, in per-unit.
        # These values match the example provided in fault_analysis.py.
        # Replace them with calculated network sequence equivalents when
        # those are available from the grid model.
        positive_sequence = 0.02 + 0.10j
        negative_sequence = 0.02 + 0.10j
        zero_sequence = 0.05 + 0.20j

        result = calculate_fault_current(
            fault_type=fault_type,
            positive_sequence=positive_sequence,
            negative_sequence=negative_sequence,
            zero_sequence=zero_sequence,
        )

        result = make_json_safe(result)

        # Save the fault event in the database.

        # The database function may accept the current

        # project-specific arguments.

        try:

            fault_current = result.get(

                "fault_current_pu",

                result.get("fault_current", 0),

            )

            save_fault(

                fault_type,

                fault_current,

            )

        except TypeError:

            # Some database implementations also accept

            # a timestamp as the third argument.

            save_fault(

                fault_type,

                fault_current,

                datetime.now().isoformat(),

            )

        return {

            "project": "GridGuard AI",

            "analysis": "Short-Circuit Fault Analysis",

            "status": "Success",

            "results": result,

        }

    except HTTPException:

        raise

    except Exception as error:

        raise HTTPException(

            status_code=500,

            detail=str(error),

        )

# ---------------------------------------------------------

# 4. FAULT SEVERITY ANALYSIS

# ---------------------------------------------------------

@router.get("/fault-severity")

def get_fault_severity(

    fault_current_pu: float = Query(

        ...,

        description="Fault current in per unit",

    )

):

    try:

        if not math.isfinite(fault_current_pu):

            raise HTTPException(

                status_code=400,

                detail="Fault current must be a finite number.",

            )

        if fault_current_pu < 0:

            raise HTTPException(

                status_code=400,

                detail="Fault current cannot be negative.",

            )

        result = analyze_fault_severity(

            fault_current_pu

        )

        return {

            "project": "GridGuard AI",

            "analysis": "Fault Severity Analysis",

            "status": "Success",

            "results": make_json_safe(result),

        }

    except HTTPException:

        raise

    except Exception as error:

        raise HTTPException(

            status_code=500,

            detail=str(error),

        )

# ---------------------------------------------------------

# 5. GET SAVED FAULT HISTORY

# ---------------------------------------------------------

@router.get("/fault-history")

def get_saved_fault_history():

    try:

        history = get_fault_history()

        return {

            "project": "GridGuard AI",

            "analysis": "Fault History",

            "status": "Success",

            "results": make_json_safe(history),

        }

    except Exception as error:

        raise HTTPException(

            status_code=500,

            detail=str(error),

        )

# ---------------------------------------------------------

# 6. CLEAR SAVED FAULT HISTORY

# ---------------------------------------------------------

@router.delete("/fault-history")

def delete_fault_history():

    try:

        clear_fault_history()

        return {

            "project": "GridGuard AI",

            "analysis": "Clear Fault History",

            "status": "Success",

            "message": "Fault history cleared successfully.",

        }

    except Exception as error:

        raise HTTPException(

            status_code=500,

            detail=str(error),

        )

# ---------------------------------------------------------

# 7. AI FAULT CLASSIFICATION

# ---------------------------------------------------------

@router.post("/predict-fault")

def predict_fault(

    input_data: FaultPredictionInput,

):

    try:

        if not MODEL_PATH.exists():

            raise HTTPException(

                status_code=500,

                detail=(

                    "AI model file not found. "

                    f"Expected model at: {MODEL_PATH}"

                ),

            )

        model = joblib.load(MODEL_PATH)

        # Keep feature order consistent with training.

        feature_names = [

            "Va",

            "Vb",

            "Vc",

            "Ia",

            "Ib",

            "Ic",

            "Frequency",

        ]

        input_values = input_data.model_dump()

        dataframe = pd.DataFrame(

            [[input_values[name] for name in feature_names]],

            columns=feature_names,

        )

        prediction = model.predict(dataframe)[0]

        confidence = None
        class_probabilities = None

        if hasattr(model, "predict_proba"):
            probabilities = model.predict_proba(dataframe)[0]
            confidence = float(max(probabilities)) * 100
            class_probabilities = {
                str(label): round(float(probability) * 100, 2)
                for label, probability in zip(model.classes_, probabilities)
            }

        result = {
            "predicted_fault": str(prediction),
            "confidence_percent": round(confidence, 2) if confidence is not None else None,
            "class_probabilities": class_probabilities,
            "input": input_values,
        }

        return {

            "project": "GridGuard AI",

            "analysis": "AI Fault Classification",

            "status": "Success",

            "results": result,

        }

    except HTTPException:

        raise

    except Exception as error:

        raise HTTPException(

            status_code=500,

            detail=str(error),

        )

# ---------------------------------------------------------

# 8. PROTECTION COORDINATION & RELAY OPERATING TIME

# ---------------------------------------------------------

@router.get("/protection/relay-time")

def get_relay_operating_time(

    fault_current_a: float = Query(

        ...,

        gt=0,

        description="Fault current in amperes",

    ),

    pickup_current_a: float = Query(

        ...,

        gt=0,

        description="Relay pickup current in amperes",

    ),

    time_multiplier: float = Query(

        0.1,

        ge=0.01,

        le=1.0,

        description="Time multiplier setting (TMS)",

    ),

    curve: str = Query(

        "standard_inverse",

        description=(

            "standard_inverse, very_inverse "

            "or extremely_inverse"

        ),

    ),

):

    try:

        result = calculate_relay_operating_time(

            fault_current_a=fault_current_a,

            pickup_current_a=pickup_current_a,

            time_multiplier=time_multiplier,

            curve=curve,

        )

        return {

            "project": "GridGuard AI",

            "analysis": (

                "Protection Coordination - "

                "Relay Operating Time"

            ),

            "status": "Success",

            "results": make_json_safe(result),

        }

    except ValueError as error:

        raise HTTPException(

            status_code=400,

            detail=str(error),

        )

    except Exception as error:

        raise HTTPException(

            status_code=500,

            detail=str(error),

        )


# ---------------------------------------------------------
# 9. NETWORK-BASED POSITIVE-SEQUENCE EQUIVALENT

@router.get("/network-equivalent")
def get_network_equivalent(fault_bus: int = Query(3, ge=1, le=3)):
    """Return the positive-sequence Thevenin equivalent from the sample Y-Bus.

    The demonstration grid does not contain negative/zero-sequence line data;
    those sequence networks are explicitly reported as unavailable.
    """
    try:
        buses, lines = create_sample_grid()
        ybus = build_ybus(buses, lines)
        z1 = calculate_thevenin_impedance(ybus, buses, fault_bus)
        return {
            "project": "GridGuard AI",
            "analysis": "Network Thevenin Equivalent",
            "status": "Success",
            "results": {
                "fault_bus": fault_bus,
                "positive_sequence_thevenin_pu": {"real": float(z1.real), "imag": float(z1.imag)},
                "negative_sequence": "Not supplied by the current line model; Z2=Z1 may be used only as an approximation.",
                "zero_sequence": "Unavailable: zero-sequence line and grounding data are required.",
                "model_note": (
                    "Derived from the slack-reduced Y-Bus using series-only line models. "
                    "The slack bus is treated as an ideal voltage reference (Zth=0 at that bus)."
                ),
            },
        }
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


# 10. INTERACTIVE GRID SIMULATION
# ---------------------------------------------------------

@router.post("/simulation/run")
def run_grid_simulation(input_data: GridSimulationInput):
    try:
        if not math.isfinite(input_data.load_scale):
            raise HTTPException(status_code=400, detail="Load scale must be finite.")
        if input_data.fault_type and input_data.fault_type.upper() not in {"LG", "LL", "LLG", "LLL"}:
            raise HTTPException(status_code=400, detail="Fault type must be LG, LL, LLG or LLL.")

        load_flow_result = solve_load_flow(load_scale=input_data.load_scale)
        fault_result = None
        if input_data.fault_type:
            fault_type = input_data.fault_type.upper()
            fault_result = calculate_fault_current(
                fault_type=fault_type,
                positive_sequence=0.02 + 0.10j,
                negative_sequence=0.02 + 0.10j,
                zero_sequence=0.05 + 0.20j,
            )

        simulation_buses, simulation_lines = create_sample_grid()
        simulation_ybus = build_ybus(simulation_buses, simulation_lines)
        network_z1 = calculate_thevenin_impedance(
            simulation_ybus, simulation_buses, 3
        )

        return {
            "project": "GridGuard AI",
            "analysis": "Interactive Grid Simulation",
            "status": "Success",
            "results": {
                "load_scale": input_data.load_scale,
                "load_flow": make_json_safe(load_flow_result),
                "fault": make_json_safe(fault_result) if fault_result else None,
                "network_equivalent": make_json_safe(network_z1),
                "model_note": (
                    "Three-bus demonstration model. The positive-sequence Thevenin equivalent "
                    "is derived from Y-Bus; fault-current calculations still use the "
                    "configured illustrative sequence impedances because Z0 data are absent."
                ),
            },
        }
    except HTTPException:
        raise
    except (ValueError, RuntimeError) as error:
        raise HTTPException(status_code=422, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


# ---------------------------------------------------------
# 10. AI MODEL HOLD-OUT EVALUATION
# ---------------------------------------------------------

@router.get("/ai/evaluation")
def evaluate_ai_model():
    try:
        if not MODEL_PATH.exists():
            raise HTTPException(status_code=500, detail="Trained fault classifier file was not found.")

        dataset_path = PROJECT_ROOT / "datasets" / "fault_dataset.csv"
        if not dataset_path.exists():
            raise HTTPException(status_code=500, detail="Fault dataset file was not found.")

        from sklearn.model_selection import train_test_split
        from sklearn.metrics import accuracy_score, classification_report, confusion_matrix

        dataframe = pd.read_csv(dataset_path)
        if "Fault_Type" not in dataframe.columns:
            raise HTTPException(status_code=500, detail="Dataset is missing Fault_Type target column.")

        feature_names = ["Va", "Vb", "Vc", "Ia", "Ib", "Ic", "Frequency"]
        missing = [name for name in feature_names if name not in dataframe.columns]
        if missing:
            raise HTTPException(status_code=500, detail=f"Dataset is missing features: {', '.join(missing)}")

        x = dataframe[feature_names]
        y = dataframe["Fault_Type"]
        _, x_test, _, y_test = train_test_split(
            x, y, test_size=0.20, random_state=42, stratify=y
        )

        model = joblib.load(MODEL_PATH)
        predicted = model.predict(x_test)
        labels = [str(label) for label in model.classes_]
        report = classification_report(
            y_test, predicted, labels=model.classes_, output_dict=True, zero_division=0
        )
        matrix = confusion_matrix(y_test, predicted, labels=model.classes_).tolist()

        return {
            "project": "GridGuard AI",
            "analysis": "AI Model Hold-out Evaluation",
            "status": "Success",
            "results": {
                "accuracy_percent": round(float(accuracy_score(y_test, predicted)) * 100, 2),
                "test_samples": int(len(y_test)),
                "class_labels": labels,
                "classification_report": {
                    label: {
                        "precision": round(float(report[label]["precision"]) * 100, 2),
                        "recall": round(float(report[label]["recall"]) * 100, 2),
                        "f1_score": round(float(report[label]["f1-score"]) * 100, 2),
                        "support": int(report[label]["support"]),
                    } for label in labels
                },
                "macro_average": {
                    "precision": round(float(report["macro avg"]["precision"]) * 100, 2),
                    "recall": round(float(report["macro avg"]["recall"]) * 100, 2),
                    "f1_score": round(float(report["macro avg"]["f1-score"]) * 100, 2),
                },
                "confusion_matrix": matrix,
                "dataset_note": "Metrics use a reproducible held-out split of the project's generated synthetic dataset; they are not field validation.",
            },
        }
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


# ---------------------------------------------------------
# 11. PRIMARY / BACKUP RELAY COORDINATION
# ---------------------------------------------------------

@router.post("/protection/coordination")
def compare_relay_coordination(input_data: RelayCoordinationInput):
    try:
        values = [
            input_data.fault_current_a,
            input_data.primary_pickup_a,
            input_data.primary_tms,
            input_data.backup_pickup_a,
            input_data.backup_tms,
            input_data.target_margin_seconds,
        ]
        if not all(math.isfinite(value) for value in values):
            raise HTTPException(status_code=400, detail="All relay settings must be finite numbers.")

        primary = calculate_relay_operating_time(
            fault_current_a=input_data.fault_current_a,
            pickup_current_a=input_data.primary_pickup_a,
            time_multiplier=input_data.primary_tms,
            curve=input_data.curve,
        )
        backup = calculate_relay_operating_time(
            fault_current_a=input_data.fault_current_a,
            pickup_current_a=input_data.backup_pickup_a,
            time_multiplier=input_data.backup_tms,
            curve=input_data.curve,
        )
        margin = backup["operating_time_seconds"] - primary["operating_time_seconds"]
        coordinated = margin >= input_data.target_margin_seconds

        return {
            "project": "GridGuard AI",
            "analysis": "Primary and Backup Relay Coordination",
            "status": "Success",
            "results": {
                "primary": primary,
                "backup": backup,
                "coordination_margin_seconds": round(margin, 6),
                "target_margin_seconds": input_data.target_margin_seconds,
                "coordination_status": "Coordinated" if coordinated else "Margin below target",
                "educational_note": "Simplified IEC inverse-time comparison for a demonstration. Not a certified protection study or trip command.",
            },
        }
    except HTTPException:
        raise
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))
