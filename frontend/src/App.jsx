
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Zap,
  Gauge,
  ShieldCheck,
  AlertTriangle,
  LayoutDashboard,
  BrainCircuit,
  Bell,
  Search,
  RefreshCw,
  Network,
  Download,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const COLORS = ["#06b6d4", "#3b82f6", "#a78bfa", "#f59e0b"];

const chartData = [
  { time: "09:00", voltage: 220 },
  { time: "10:00", voltage: 224 },
  { time: "11:00", voltage: 219 },
  { time: "12:00", voltage: 228 },
  { time: "13:00", voltage: 226 },
  { time: "14:00", voltage: 232 },
  { time: "15:00", voltage: 225 },
  { time: "16:00", voltage: 230 },
];

const faultOptions = [
  { value: "LG", label: "LG - Line to Ground" },
  { value: "LL", label: "LL - Line to Line" },
  { value: "LLG", label: "LLG - Double Line to Ground" },
  { value: "LLL", label: "LLL - Three Phase Fault" },
];

const aiSamples = {
  LG: { Va: 0.25, Vb: 1, Vc: 1, Ia: 6, Ib: 0.6, Ic: 0.6, Frequency: 50 },
  LL: { Va: 1, Vb: 0.35, Vc: 0.35, Ia: 0.6, Ib: 5.5, Ic: 5.5, Frequency: 50 },
  LLG: { Va: 1, Vb: 0.2, Vc: 0.2, Ia: 0.6, Ib: 7, Ic: 7, Frequency: 50 },
  LLL: { Va: 0.3, Vb: 0.3, Vc: 0.3, Ia: 7, Ib: 7, Ic: 7, Frequency: 50 },
  NO_FAULT: { Va: 1, Vb: 1, Vc: 1, Ia: 0.6, Ib: 0.6, Ic: 0.6, Frequency: 50 },
};

function App() {
  const [activePage, setActivePage] = useState("Overview");
  const [backendStatus, setBackendStatus] = useState("Checking");

  const [loadFlow, setLoadFlow] = useState(null);
  const [loadFlowLoading, setLoadFlowLoading] = useState(false);
  const [loadFlowError, setLoadFlowError] = useState("");

  const [ybusData, setYbusData] = useState(null);
  const [ybusLoading, setYbusLoading] = useState(false);
  const [ybusError, setYbusError] = useState("");

  const [selectedFault, setSelectedFault] = useState("LG");
  const [faultResult, setFaultResult] = useState(null);
  const [faultLoading, setFaultLoading] = useState(false);
  const [faultError, setFaultError] = useState("");
  const [severityResult, setSeverityResult] = useState(null);
  const [severityError, setSeverityError] = useState("");
   
const [faultTypeFilter, setFaultTypeFilter] = useState("ALL");
const [severityFilter, setSeverityFilter] = useState("ALL");
// Applied date range filters (used by the table)
const [startDateFilter, setStartDateFilter] = useState("");
const [endDateFilter, setEndDateFilter] = useState("");

// Date selector drafts. The user chooses day, month and year separately,
// then clicks Execute Filters to apply the selected range.
const [startDayDraft, setStartDayDraft] = useState("");
const [startMonthDraft, setStartMonthDraft] = useState("");
const [startYearDraft, setStartYearDraft] = useState("");
const [endDayDraft, setEndDayDraft] = useState("");
const [endMonthDraft, setEndMonthDraft] = useState("");
const [endYearDraft, setEndYearDraft] = useState("");
const [dateFilterError, setDateFilterError] = useState("");

function buildISODate(day, month, year) {
  if (!day || !month || !year) return "";
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function isValidISODate(value) {
  if (!value) return true;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function applyDateFilters() {
  const start = buildISODate(startDayDraft, startMonthDraft, startYearDraft);
  const end = buildISODate(endDayDraft, endMonthDraft, endYearDraft);

  const startPartiallySelected = Boolean(startDayDraft || startMonthDraft || startYearDraft);
  const endPartiallySelected = Boolean(endDayDraft || endMonthDraft || endYearDraft);

  if (startPartiallySelected && !start) {
    setDateFilterError("Please select the day, month and year for Start Date.");
    return;
  }
  if (endPartiallySelected && !end) {
    setDateFilterError("Please select the day, month and year for End Date.");
    return;
  }
  if (!isValidISODate(start) || !isValidISODate(end)) {
    setDateFilterError("Please choose a valid calendar date.");
    return;
  }
  if (start && end && start > end) {
    setDateFilterError("Start Date must be on or before End Date.");
    return;
  }

  setDateFilterError("");
  setStartDateFilter(start);
  setEndDateFilter(end);
}

// Reset every Fault Analytics filter in one place.
function resetFaultFilters() {
  setFaultTypeFilter("ALL");
  setSeverityFilter("ALL");
  setStartDateFilter("");
  setEndDateFilter("");
  setStartDayDraft("");
  setStartMonthDraft("");
  setStartYearDraft("");
  setEndDayDraft("");
  setEndMonthDraft("");
  setEndYearDraft("");
  setDateFilterError("");
}

  const [faultHistory, setFaultHistory] = useState([]);
  const [faultHistoryError, setFaultHistoryError] = useState("");

  const [aiFault, setAiFault] = useState("LG");
  const [prediction, setPrediction] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  // IEC protection coordination relay calculator
  const [relayFaultCurrent, setRelayFaultCurrent] = useState("1000");
  const [relayPickupCurrent, setRelayPickupCurrent] = useState("200");
  const [relayTMS, setRelayTMS] = useState("0.1");
  const [relayCurve, setRelayCurve] = useState("standard_inverse");
  const [relayResult, setRelayResult] = useState(null);
  const [relayLoading, setRelayLoading] = useState(false);
  const [relayError, setRelayError] = useState("");

  // Interactive simulation controls and results
  const [simulationLoad, setSimulationLoad] = useState(1.0);
  const [simulationFault, setSimulationFault] = useState("LG");
  const [simulationResult, setSimulationResult] = useState(null);
  const [simulationLoading, setSimulationLoading] = useState(false);
  const [simulationError, setSimulationError] = useState("");

  // Primary / backup relay coordination
  const [coordFaultCurrent, setCoordFaultCurrent] = useState("1000");
  const [coordPrimaryPickup, setCoordPrimaryPickup] = useState("200");
  const [coordPrimaryTms, setCoordPrimaryTms] = useState("0.1");
  const [coordBackupPickup, setCoordBackupPickup] = useState("150");
  const [coordBackupTms, setCoordBackupTms] = useState("0.22");
  const [coordTargetMargin, setCoordTargetMargin] = useState("0.3");
  const [coordinationResult, setCoordinationResult] = useState(null);
  const [coordinationLoading, setCoordinationLoading] = useState(false);
  const [coordinationError, setCoordinationError] = useState("");

  // Hold-out evaluation for the trained AI classifier
  const [aiEvaluation, setAiEvaluation] = useState(null);
  const [aiEvaluationLoading, setAiEvaluationLoading] = useState(false);
  const [aiEvaluationError, setAiEvaluationError] = useState("");

  const navigation = [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Power Analysis", icon: Activity },
    { name: "Fault Detection", icon: AlertTriangle },
    { name: "Fault Analytics", icon: Gauge },
    { name: "AI Intelligence", icon: BrainCircuit },
    { name: "Grid Simulation", icon: Network },
    { name: "Relay Coordination", icon: ShieldCheck },
  ];

  async function checkBackend() {
    try {
      const response = await fetch(`${API}/api/health`);
      if (!response.ok) throw new Error("Backend unavailable");
      setBackendStatus("Online");
    } catch {
      setBackendStatus("Offline");
    }
  }

  // Load permanent fault history from SQLite
  async function fetchFaultHistory() {
    try {
      setFaultHistoryError("");

      const response = await fetch(`${API}/api/power/fault-history`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load fault history");
      }

      setFaultHistory(
        (data.results || []).map((event) => ({
          id: event.id,
          faultType: event.fault_type,
          faultCurrent: Number(event.fault_current),
          timestamp: event.timestamp,
        }))
      );
    } catch (error) {
      setFaultHistoryError(error.message);
    }
  }

  useEffect(() => {
    checkBackend();
    fetchFaultHistory();
    fetchLoadFlow(); // Load live bus voltage results on dashboard startup
  }, []);

  async function fetchLoadFlow() {
    setLoadFlowLoading(true);
    setLoadFlowError("");

    try {
      const response = await fetch(`${API}/api/power/load-flow`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Load flow request failed");
      }

      setLoadFlow(data.results);
    } catch (error) {
      setLoadFlowError(error.message);
    } finally {
      setLoadFlowLoading(false);
    }
  }

  
async function fetchYbusMatrix() {
  setYbusLoading(true);
  setYbusError("");
  try {
    const response = await fetch(`${API}/api/power/ybus`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Y-Bus request failed");
    setYbusData(data);
  } catch (error) {
    setYbusError(error.message);
  } finally {
    setYbusLoading(false);
  }
}

function exportPowerAnalysisPDF() {
  if (!loadFlow || !ybusData) {
    window.alert("Please run Load Flow and load the Y-Bus matrix before exporting.");
    return;
  }

  const reportWindow = window.open("", "_blank");
  if (!reportWindow) {
    window.alert("Please allow pop-ups for this site, then try again.");
    return;
  }

  const escapeHTML = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);

  const generatedAt = new Date();
  const reportId = `GGAI-PS-${generatedAt.getFullYear()}${String(generatedAt.getMonth() + 1).padStart(2, "0")}${String(generatedAt.getDate()).padStart(2, "0")}-${String(generatedAt.getHours()).padStart(2, "0")}${String(generatedAt.getMinutes()).padStart(2, "0")}${String(generatedAt.getSeconds()).padStart(2, "0")}`;

  const busRows = (loadFlow.buses || []).map((bus) => `
    <tr><td>${escapeHTML(bus.bus)}</td><td>${escapeHTML(bus.type)}</td>
    <td>${Number(bus.voltage_pu).toFixed(6)}</td><td>${Number(bus.angle_degree).toFixed(6)}</td>
    <td>${Number(bus.active_power_pu).toFixed(6)}</td><td>${Number(bus.reactive_power_pu).toFixed(6)}</td></tr>
  `).join("");

  const lineRows = (loadFlow.line_flows || []).map((line) => `
    <tr><td>${escapeHTML(line.from_bus)} → ${escapeHTML(line.to_bus)}</td>
    <td>${Number(line.resistance_pu).toFixed(6)}</td><td>${Number(line.reactance_pu).toFixed(6)}</td>
    <td>${Number(line.from_bus_active_power_pu).toFixed(6)}</td><td>${Number(line.to_bus_active_power_pu).toFixed(6)}</td>
    <td>${Number(line.active_power_loss_pu).toFixed(6)}</td><td>${Number(line.reactive_power_loss_pu).toFixed(6)}</td></tr>
  `).join("");

  const ybusRows = (ybusData.formatted_matrix || []).map((row, index) => `
    <tr><th>Bus ${escapeHTML(ybusData.bus_order?.[index] ?? index + 1)}</th>
    ${row.map((value) => `<td>${escapeHTML(value)}</td>`).join("")}</tr>
  `).join("");

  reportWindow.document.write(`<!DOCTYPE html>
  <html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>GridGuard AI - Power System Analysis Report</title>
  <style>
    *{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#172033;margin:28px}
    header{border-bottom:3px solid #0891b2;padding-bottom:16px;margin-bottom:22px}
    .brand{display:flex;align-items:center;gap:12px}.mark{width:42px;height:42px;display:grid;place-items:center;border-radius:9px;background:#0891b2;color:white;font-weight:bold}
    h1{margin:0;font-size:24px;letter-spacing:1px}.tag{font-size:9px;color:#64748b;letter-spacing:1.5px;margin-top:4px}
    h2{font-size:17px;color:#087e99;margin:20px 0 10px}.meta{font-size:10px;color:#64748b;margin-top:10px}
    .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:18px 0}
    .card{border:1px solid #cbd5e1;border-radius:7px;padding:12px}.card small{display:block;color:#64748b;font-size:10px}.card strong{display:block;margin-top:6px;color:#087e99;font-size:19px}
    table{width:100%;border-collapse:collapse;font-size:9px;margin:8px 0 18px}th,td{border:1px solid #cbd5e1;padding:7px;text-align:left}
    th{background:#e2e8f0}.matrix td{font-family:Consolas,monospace;white-space:nowrap}
    .note{font-size:10px;line-height:1.5;background:#fff7ed;border-left:3px solid #f59e0b;padding:10px;margin-top:20px}
    footer{border-top:1px solid #cbd5e1;padding-top:10px;margin-top:24px;color:#64748b;font-size:9px}
    @media print{body{margin:14mm}.no-print{display:none}thead{display:table-header-group}tr{page-break-inside:avoid}}
  </style></head><body>
  <header><div class="brand"><div class="mark">GG</div><div><h1>GRIDGUARD AI</h1><div class="tag">POWER GRID INTELLIGENCE PLATFORM</div></div></div>
  <h2>Power System Analysis Report</h2><div class="meta">Generated: ${escapeHTML(generatedAt.toLocaleString())} · Report ID: ${escapeHTML(reportId)}</div></header>
  <div class="cards">
    <div class="card"><small>Load Flow Convergence</small><strong>${loadFlow.converged ? "Successful" : "Not converged"}</strong></div>
    <div class="card"><small>Newton-Raphson Iterations</small><strong>${escapeHTML(loadFlow.iterations)}</strong></div>
    <div class="card"><small>Y-Bus Matrix Size</small><strong>${escapeHTML(ybusData.matrix_size?.join(" × "))}</strong></div>
    <div class="card"><small>Total Active Loss</small><strong>${Number(loadFlow.total_active_loss_pu).toFixed(6)} pu</strong></div>
    <div class="card"><small>Total Reactive Loss</small><strong>${Number(loadFlow.total_reactive_loss_pu).toFixed(6)} pu</strong></div>
    <div class="card"><small>Convergence Tolerance</small><strong>${escapeHTML(loadFlow.tolerance)}</strong></div>
  </div>
  <h2>Bus Admittance Matrix (Y-Bus)</h2>
  <table class="matrix"><thead><tr><th>Bus</th>${(ybusData.bus_order || []).map((bus) => `<th>Bus ${escapeHTML(bus)}</th>`).join("")}</tr></thead><tbody>${ybusRows}</tbody></table>
  <h2>Newton-Raphson Bus Results</h2>
  <table><thead><tr><th>Bus</th><th>Type</th><th>Voltage (pu)</th><th>Angle (°)</th><th>Active P (pu)</th><th>Reactive Q (pu)</th></tr></thead><tbody>${busRows}</tbody></table>
  <h2>Transmission Line Power Flow and Losses</h2>
  <table><thead><tr><th>Line</th><th>R (pu)</th><th>X (pu)</th><th>From P (pu)</th><th>To P (pu)</th><th>Active Loss (pu)</th><th>Reactive Loss (pu)</th></tr></thead><tbody>${lineRows}</tbody></table>
  <div class="note"><strong>Engineering note:</strong> This report reflects the configured three-bus demonstration network and its model assumptions. It is not a certified assessment of a live electrical grid. Verify system data, base values, line models and protection settings before engineering use.</div>
  <footer>GRIDGUARD AI · POWER GRID INTELLIGENCE PLATFORM · DEMONSTRATION REPORT</footer>
  <div class="no-print" style="margin-top:20px"><button onclick="window.print()">Print / Save as PDF</button></div>
  </body></html>`);

  reportWindow.document.close();
  reportWindow.focus();
}

async function fetchFaultAnalysis() {
  setFaultLoading(true);
  setFaultError("");
  setFaultResult(null);
  setSeverityResult(null);
  setSeverityError("");

  try {
    // First: calculate short-circuit fault current
    const response = await fetch(
      `${API}/api/power/fault-analysis?fault_type=${selectedFault}`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Fault analysis failed");
    }

    const result = data.results;
    setFaultResult(result);

    // Second: analyze the severity using the calculated current
    try {
      const severityResponse = await fetch(
        `${API}/api/power/fault-severity?fault_current_pu=${encodeURIComponent(
          result.fault_current_pu
        )}`
      );

      const severityData = await severityResponse.json();

      if (!severityResponse.ok) {
        throw new Error(
          severityData.detail || "Severity analysis failed"
        );
      }

      setSeverityResult(severityData.results);
    } catch (error) {
      setSeverityError(error.message);
    }

    // Refresh permanent fault history
    await fetchFaultHistory();

  } catch (error) {
    setFaultError(error.message);
  } finally {
    setFaultLoading(false);
  }
}

  // Delete permanent database history
  async function clearFaultHistory() {
    if (!window.confirm("Delete all saved fault history? This cannot be undone.")) {
      return;
    }

    try {
      setFaultHistoryError("");

      const response = await fetch(`${API}/api/power/fault-history`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not clear fault history");
      }

      setFaultHistory([]);
    } catch (error) {
      setFaultHistoryError(error.message);
    }
  }

  async function calculateRelayTime() {
    setRelayLoading(true);
    setRelayError("");
    setRelayResult(null);

    const faultCurrent = Number(relayFaultCurrent);
    const pickupCurrent = Number(relayPickupCurrent);
    const tms = Number(relayTMS);

    if (
      !Number.isFinite(faultCurrent) || faultCurrent <= 0 ||
      !Number.isFinite(pickupCurrent) || pickupCurrent <= 0 ||
      !Number.isFinite(tms) || tms <= 0
    ) {
      setRelayError("Enter positive numeric values for fault current, pickup current and TMS.");
      setRelayLoading(false);
      return;
    }

    if (faultCurrent <= pickupCurrent) {
      setRelayError("Fault current must be greater than pickup current for the relay to operate. Increase fault current or reduce pickup current.");
      setRelayLoading(false);
      return;
    }

    try {
      const params = new URLSearchParams({
        fault_current_a: String(faultCurrent),
        pickup_current_a: String(pickupCurrent),
        time_multiplier: String(tms),
        curve: relayCurve,
      });
      const response = await fetch(
        `${API}/api/power/protection/relay-time?${params.toString()}`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Relay operating-time calculation failed.");
      }

      setRelayResult(data.results || data);
    } catch (error) {
      setRelayError(error.message || "Could not calculate relay operating time.");
    } finally {
      setRelayLoading(false);
    }
  }

  async function predictFault() {
    setAiLoading(true);
    setPrediction(null);

    try {
      const response = await fetch(`${API}/api/power/predict-fault`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(aiSamples[aiFault]),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Prediction failed");
      }

      setPrediction(data.results);
    } catch (error) {
      setPrediction({ error: error.message });
    } finally {
      setAiLoading(false);
    }
  }

 
async function runGridSimulation() {
  setSimulationLoading(true);
  setSimulationError("");
  setSimulationResult(null);
  try {
    const response = await fetch(`${API}/api/power/simulation/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        load_scale: Number(simulationLoad),
        fault_type: simulationFault || null,
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Simulation failed");
    setSimulationResult(data.results);
  } catch (error) {
    setSimulationError(error.message);
  } finally {
    setSimulationLoading(false);
  }
}

async function runRelayCoordination() {
  setCoordinationLoading(true);
  setCoordinationError("");
  setCoordinationResult(null);
  try {
    const response = await fetch(`${API}/api/power/protection/coordination`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fault_current_a: Number(coordFaultCurrent),
        primary_pickup_a: Number(coordPrimaryPickup),
        primary_tms: Number(coordPrimaryTms),
        backup_pickup_a: Number(coordBackupPickup),
        backup_tms: Number(coordBackupTms),
        curve: relayCurve,
        target_margin_seconds: Number(coordTargetMargin),
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Relay coordination failed");
    setCoordinationResult(data.results);
  } catch (error) {
    setCoordinationError(error.message);
  } finally {
    setCoordinationLoading(false);
  }
}

async function fetchAIEvaluation() {
  setAiEvaluationLoading(true);
  setAiEvaluationError("");
  setAiEvaluation(null);
  try {
    const response = await fetch(`${API}/api/power/ai/evaluation`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Could not evaluate AI model");
    setAiEvaluation(data.results);
  } catch (error) {
    setAiEvaluationError(error.message);
  } finally {
    setAiEvaluationLoading(false);
  }
}

// Calculate analytics from actual saved events
  const analytics = useMemo(() => {
    const types = ["LG", "LL", "LLG", "LLL"];

    const distribution = types.map((type) => ({
      name: type,
      count: faultHistory.filter(
        (event) => event.faultType === type
      ).length,
    }));

    const currents = faultHistory
      .map((event) => Number(event.faultCurrent))
      .filter(Number.isFinite);

    const total = faultHistory.length;

    const average = currents.length
      ? currents.reduce((sum, value) => sum + value, 0) / currents.length
      : 0;

    const highest = currents.length
      ? Math.max(...currents)
      : 0;

    // Classify saved events using demonstration thresholds
    const severityTypes = [
      { name: "MILD", count: 0 },
      { name: "MODERATE", count: 0 },
      { name: "SEVERE", count: 0 },
      { name: "CRITICAL", count: 0 },
    ];

    faultHistory.forEach((event) => {
      const current = Number(event.faultCurrent);

      if (!Number.isFinite(current) || current < 0) return;

      if (current < 2) {
        severityTypes[0].count++;
      } else if (current < 4) {
        severityTypes[1].count++;
      } else if (current < 7) {
        severityTypes[2].count++;
      } else {
        severityTypes[3].count++;
      }
    });

    // Count fault events by date
    const byDay = {};

    faultHistory.forEach((event) => {
      const date = new Date(event.timestamp);

      if (Number.isNaN(date.getTime())) return;

      const key = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");

      byDay[key] = (byDay[key] || 0) + 1;
    });

    // Sort dates from oldest to newest and keep the latest seven dates
    const trend = Object.entries(byDay)
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .slice(-7)
      .map(([date, count]) => ({
        date: new Date(`${date}T00:00:00`).toLocaleDateString(),
        count,
      }));

    return {
      distribution,
      severityTypes,
      total,
      average,
      highest,
      trend,
    };
  }, [faultHistory]);

 
  // Filter fault history by type, severity and date range
  const filteredFaultHistory = useMemo(() => {
    return faultHistory.filter((event) => {
      // Fault type filter
      const typeMatches =
        faultTypeFilter === "ALL" ||
        event.faultType === faultTypeFilter;

      // Severity filter
      const current = Number(event.faultCurrent);
      let severity = "";

      if (Number.isFinite(current) && current >= 0) {
        if (current < 2) {
          severity = "MILD";
        } else if (current < 4) {
          severity = "MODERATE";
        } else if (current < 7) {
          severity = "SEVERE";
        } else {
          severity = "CRITICAL";
        }
      }

      const severityMatches =
        severityFilter === "ALL" ||
        severity === severityFilter;

      // Date range filter
      // SQLite timestamps may arrive as ISO strings or as
      // "YYYY-MM-DD HH:MM:SS". Normalize the latter for reliable parsing.
      const timestamp = String(event.timestamp ?? "").replace(" ", "T");
      const eventDate = new Date(timestamp);
      const validDate = !Number.isNaN(eventDate.getTime());

      const startDate = startDateFilter
        ? new Date(`${startDateFilter}T00:00:00`)
        : null;

      const endDate = endDateFilter
        ? new Date(`${endDateFilter}T23:59:59.999`)
        : null;

      // With no date range selected, do not exclude an event just because
      // its timestamp format cannot be parsed by this browser.
      const noDateFilter = !startDateFilter && !endDateFilter;
      const dateMatches =
        noDateFilter ||
        (validDate &&
          (!startDate || eventDate >= startDate) &&
          (!endDate || eventDate <= endDate));

      return typeMatches && severityMatches && dateMatches;
    });
  }, [
    faultHistory,
    faultTypeFilter,
    severityFilter,
    startDateFilter,
    endDateFilter,
  ]);

  // Export saved events as CSV
 
function exportCSV() {
  const rows = [
    ["ID", "Fault Type", "Fault Current (pu)", "Timestamp"],
    ...filteredFaultHistory.map((event) => [
      event.id,
      event.faultType,
      Number(event.faultCurrent).toFixed(4),
      event.timestamp,
    ]),
  ];

  const csv = rows
    .map((row) =>
      row
        .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
        .join(",")
    )
    .join("\r\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "gridguard_filtered_fault_history.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

  // Create a print-ready PDF report from the currently filtered events.
  // The browser's print dialog lets the user save the report as a PDF
  // without adding another package to the project.
  function exportPDF() {
    const reportWindow = window.open("", "_blank");

    if (!reportWindow) {
      window.alert("Please allow pop-ups for this site, then click Export PDF again.");
      return;
    }

    const escapeHTML = (value) =>
      String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character]);

    const events = filteredFaultHistory;
    const currents = events
      .map((event) => Number(event.faultCurrent))
      .filter((value) => Number.isFinite(value));

    const total = events.length;
    const average = currents.length
      ? currents.reduce((sum, value) => sum + value, 0) / currents.length
      : 0;
    const highest = currents.length ? Math.max(...currents) : 0;

    const faultTypes = ["LG", "LL", "LLG", "LLL"].map((type) => ({
      name: type,
      count: events.filter((event) => event.faultType === type).length,
    }));

    const severityFor = (current) => {
      if (!Number.isFinite(current) || current < 0) return "Unclassified";
      if (current < 2) return "MILD";
      if (current < 4) return "MODERATE";
      if (current < 7) return "SEVERE";
      return "CRITICAL";
    };

    const severityTypes = ["MILD", "MODERATE", "SEVERE", "CRITICAL"].map((name) => ({
      name,
      count: events.filter(
        (event) => severityFor(Number(event.faultCurrent)) === name
      ).length,
    }));

    const formatDate = (value) => {
      if (!value) return "Not set";
      const [year, month, day] = value.split("-");
      return `${day}-${month}-${year}`;
    };

    const generatedAt = new Date();
    const reportDate = generatedAt.toLocaleString();
    const reportId = `GGAI-${generatedAt.getFullYear()}${String(generatedAt.getMonth() + 1).padStart(2, "0")}${String(generatedAt.getDate()).padStart(2, "0")}-${String(generatedAt.getHours()).padStart(2, "0")}${String(generatedAt.getMinutes()).padStart(2, "0")}${String(generatedAt.getSeconds()).padStart(2, "0")}`;
    const dateRange = startDateFilter || endDateFilter
      ? `${formatDate(startDateFilter)} to ${formatDate(endDateFilter)}`
      : "All dates";

    const eventRows = events.length
      ? events.map((event) => `
          <tr>
            <td>${escapeHTML(event.id)}</td>
            <td>${escapeHTML(event.faultType)}</td>
            <td>${Number(event.faultCurrent).toFixed(4)} pu</td>
            <td>${escapeHTML(new Date(String(event.timestamp).replace(" ", "T")).toLocaleString())}</td>
            <td>${severityFor(Number(event.faultCurrent))}</td>
          </tr>
        `).join("")
      : '<tr><td colspan="5" class="empty">No events match the selected filters.</td></tr>';

    const filterSummary = `
      <div class="filters">
        <strong>Applied filters</strong>
        <span>Fault type: ${escapeHTML(faultTypeFilter === "ALL" ? "All types" : faultTypeFilter)}</span>
        <span>Severity: ${escapeHTML(severityFilter === "ALL" ? "All levels" : severityFilter)}</span>
        <span>Date range: ${escapeHTML(dateRange)}</span>
      </div>
    `;

    reportWindow.document.write(`<!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>GridGuard AI - Fault Analytics Report</title>
        <style>
          * { box-sizing: border-box; }
          body { font-family: Arial, Helvetica, sans-serif; color: #172033; margin: 32px; }
          header { border-bottom: 3px solid #0891b2; padding-bottom: 16px; margin-bottom: 22px; }
          .brand { display: flex; align-items: center; gap: 12px; }
          .brand-mark { width: 42px; height: 42px; display: grid; place-items: center; border-radius: 10px; color: white; background: linear-gradient(135deg, #0e7490, #06b6d4); font-weight: 800; font-size: 17px; letter-spacing: -1px; }
          h1 { margin: 0; font-size: 25px; letter-spacing: 1px; }
          .tagline { margin-top: 3px; color: #64748b; font-size: 9px; letter-spacing: 1.5px; font-weight: 700; }
          h2 { margin: 13px 0 0; color: #087e99; font-size: 17px; font-weight: 600; }
          .meta { color: #64748b; font-size: 11px; margin-top: 8px; display: flex; flex-wrap: wrap; gap: 6px 18px; }
          .report-id { font-family: Consolas, monospace; color: #334155; }
          .filters { display: flex; flex-wrap: wrap; gap: 10px 18px; background: #f1f5f9; padding: 12px; border-radius: 6px; font-size: 11px; margin-bottom: 20px; }
          .filters strong { width: 100%; }
          .cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 18px 0 24px; }
          .card { border: 1px solid #cbd5e1; border-radius: 7px; padding: 14px; }
          .card small { display: block; color: #64748b; font-size: 10px; }
          .card strong { display: block; margin-top: 7px; font-size: 22px; color: #087e99; }
          h3 { font-size: 14px; margin: 24px 0 10px; }
          .breakdown { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
          table { width: 100%; border-collapse: collapse; font-size: 10px; }
          th { background: #e2e8f0; text-align: left; }
          th, td { border: 1px solid #cbd5e1; padding: 8px; }
          .empty { text-align: center; color: #64748b; padding: 18px; }
          .note { margin-top: 24px; padding: 12px; background: #fff7ed; border-left: 3px solid #f59e0b; font-size: 10px; line-height: 1.5; }
          footer { margin-top: 28px; border-top: 1px solid #cbd5e1; padding-top: 10px; color: #64748b; font-size: 9px; }
          @media print { body { margin: 14mm; } .no-print { display: none; } }
        </style>
      </head>
      <body>
        <header>
          <div class="brand">
            <div class="brand-mark">GG</div>
            <div>
              <h1>GRIDGUARD AI</h1>
              <div class="tagline">POWER GRID INTELLIGENCE PLATFORM</div>
            </div>
          </div>
          <h2>Fault Analytics Report</h2>
          <div class="meta">
            <span>Generated: ${escapeHTML(reportDate)}</span>
            <span>Records included: ${total}</span>
            <span class="report-id">Report ID: ${escapeHTML(reportId)}</span>
          </div>
        </header>
        ${filterSummary}
        <section class="cards">
          <div class="card"><small>Total Fault Events</small><strong>${total}</strong></div>
          <div class="card"><small>Average Fault Current</small><strong>${average.toFixed(4)} pu</strong></div>
          <div class="card"><small>Highest Fault Current</small><strong>${highest.toFixed(4)} pu</strong></div>
        </section>
        <section class="breakdown">
          <div>
            <h3>Fault Type Distribution</h3>
            <table><thead><tr><th>Fault Type</th><th>Events</th></tr></thead>
              <tbody>${faultTypes.map((item) => `<tr><td>${item.name}</td><td>${item.count}</td></tr>`).join("")}</tbody>
            </table>
          </div>
          <div>
            <h3>Severity Distribution</h3>
            <table><thead><tr><th>Severity</th><th>Events</th></tr></thead>
              <tbody>${severityTypes.map((item) => `<tr><td>${item.name}</td><td>${item.count}</td></tr>`).join("")}</tbody>
            </table>
          </div>
        </section>
        <h3>Filtered Fault Event Details</h3>
        <table>
          <thead><tr><th>ID</th><th>Fault Type</th><th>Fault Current</th><th>Timestamp</th><th>Severity</th></tr></thead>
          <tbody>${eventRows}</tbody>
        </table>
        <div class="note">
          <strong>Engineering note:</strong> Fault currents are reported in per-unit (pu).
          Severity categories use demonstration thresholds only; they are not validated
          protection settings or a certified assessment for live electrical systems.
        </div>
        <footer>GRIDGUARD AI · POWER GRID INTELLIGENCE PLATFORM · DEMONSTRATION REPORT</footer>
        <div class="no-print" style="margin-top:20px;">
          <button onclick="window.print()" style="padding:10px 18px;background:#0891b2;color:white;border:0;border-radius:5px;cursor:pointer;">Print / Save as PDF</button>
        </div>
      </body>
      </html>`);

    reportWindow.document.close();
    reportWindow.focus();
  }

  const stats = [
    {
      title: "Total Fault Events",
      value: analytics.total,
      unit: "Events",
      description: "Saved in SQLite database",
      icon: AlertTriangle,
      color: "text-cyan-400",
    },
    {
      title: "Average Fault Current",
      value: analytics.average.toFixed(4),
      unit: "pu",
      description: "Calculated from saved events",
      icon: Activity,
      color: "text-blue-400",
    },
    {
      title: "Highest Fault Current",
      value: analytics.highest.toFixed(4),
      unit: "pu",
      description: "Maximum recorded fault current",
      icon: Zap,
      color: "text-purple-400",
    },
    {
      title: "Fault Types Recorded",
      value: analytics.distribution.filter(
        (item) => item.count > 0
      ).length,
      unit: "Types",
      description: "Distinct recorded fault categories",
      icon: Gauge,
      color: "text-emerald-400",
    },
  ];

  // POWER GRID HEALTH CALCULATION
  const gridHealth = useMemo(() => {
    if (!loadFlow?.buses?.length) return null;

    const buses = loadFlow.buses;

    const voltageLimits = {
      minimum: 0.95,
      maximum: 1.05,
      criticalMinimum: 0.90,
      criticalMaximum: 1.10,
    };

    const voltageChecks = buses.map((bus) => {
      const voltage = Number(bus.voltage_pu);

      let status = "Normal";

      if (
        voltage < voltageLimits.criticalMinimum ||
        voltage > voltageLimits.criticalMaximum
      ) {
        status = "Critical";
      } else if (
        voltage < voltageLimits.minimum ||
        voltage > voltageLimits.maximum
      ) {
        status = "Warning";
      }

      return {
        bus: bus.bus,
        voltage,
        status,
      };
    });

    const warningBuses = voltageChecks.filter(
      (bus) => bus.status === "Warning"
    ).length;

    const criticalBuses = voltageChecks.filter(
      (bus) => bus.status === "Critical"
    ).length;

    const convergence = Boolean(loadFlow.converged);

    // Demonstration-only heuristic score
    const score = Math.max(
      0,
      100 -
        (convergence ? 0 : 40) -
        warningBuses * 15 -
        criticalBuses * 30
    );

    const overallStatus =
      !convergence || criticalBuses > 0
        ? "Critical"
        : warningBuses > 0
        ? "Warning"
        : "Normal";

    return {
      score,
      overallStatus,
      convergence,
      voltageChecks,
      warningBuses,
      criticalBuses,
      activeLoss: Number(loadFlow.total_active_loss_pu ?? 0),
      reactiveLoss: Number(loadFlow.total_reactive_loss_pu ?? 0),
      lineCount: loadFlow.line_flows?.length ?? 0,
    };
  }, [loadFlow]);

  function SectionTitle({ title, subtitle }) {
    return (
      <div>
        <h2 className="text-2xl font-bold text-white">{title}</h2>
        <p className="mt-2 text-sm text-slate-400">{subtitle}</p>
      </div>
    );
  }

  function ErrorMessage({ children }) {
    return (
      <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
        {children}
      </div>
    );
  }

  function ResultCard({ label, value, unit = "pu" }) {
    return (
      <div className="rounded-xl border border-slate-700 bg-[#080d18] p-4">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="mt-3 text-xl font-bold text-white">
          {Number(value).toFixed(4)}
          <span className="ml-1 text-xs font-normal text-slate-500">
            {unit}
          </span>
        </p>
      </div>
    );
  }

 
function FaultHistoryTable({ showFilters = false }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-white">
            Fault Event History
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Permanently saved fault calculations from SQLite
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-cyan-500/10 px-3 py-2 text-xs text-cyan-400">
            {showFilters
              ? `${filteredFaultHistory.length} of ${faultHistory.length} events`
              : `${faultHistory.length} events`}
          </span>

          <button
            onClick={fetchFaultHistory}
            className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
          >
            Refresh
          </button>

          <button
            onClick={clearFaultHistory}
            className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
          >
            Clear history
          </button>
        </div>
      </div>

      {faultHistoryError && (
        <p className="mb-3 text-sm text-red-400">
          History error: {faultHistoryError}
        </p>
      )}

      {showFilters && (
        <div className="mb-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm text-slate-400">
              Filter by Fault Type
            </label>

            <select
              value={faultTypeFilter}
              onChange={(e) => setFaultTypeFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] p-3 text-white"
            >
              <option value="ALL">All Fault Types</option>
              <option value="LG">LG - Line to Ground</option>
              <option value="LL">LL - Line to Line</option>
              <option value="LLG">LLG - Double Line to Ground</option>
              <option value="LLL">LLL - Three Phase</option>
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-400">
              Filter by Severity
            </label>

            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] p-3 text-white"
            >
              <option value="ALL">All Severity Levels</option>
              <option value="MILD">Mild</option>
              <option value="MODERATE">Moderate</option>
              <option value="SEVERE">Severe</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>

{/* Start date selector */}
<div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3">
  <label className="mb-2 block text-sm font-medium text-slate-300">
    Start Date
  </label>
  <div className="grid grid-cols-3 gap-2">
    <select value={startDayDraft} onChange={(e) => setStartDayDraft(e.target.value)} className="min-w-0 rounded-lg border border-slate-700 bg-[#080d18] p-2 text-sm text-white">
      <option value="">Day</option>
      {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => <option key={day} value={String(day)}>{String(day).padStart(2, "0")}</option>)}
    </select>
    <select value={startMonthDraft} onChange={(e) => setStartMonthDraft(e.target.value)} className="min-w-0 rounded-lg border border-slate-700 bg-[#080d18] p-2 text-sm text-white">
      <option value="">Month</option>
      {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => <option key={month} value={String(month)}>{new Date(2000, month - 1, 1).toLocaleString("en", { month: "short" })}</option>)}
    </select>
    <select value={startYearDraft} onChange={(e) => setStartYearDraft(e.target.value)} className="min-w-0 rounded-lg border border-slate-700 bg-[#080d18] p-2 text-sm text-white">
      <option value="">Year</option>
      {Array.from({ length: 61 }, (_, i) => 1990 + i).map((year) => <option key={year} value={String(year)}>{year}</option>)}
    </select>
  </div>
  <p className="mt-2 text-xs text-slate-500">Choose day, month and year.</p>
</div>

{/* End date selector */}
<div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3">
  <label className="mb-2 block text-sm font-medium text-slate-300">
    End Date
  </label>
  <div className="grid grid-cols-3 gap-2">
    <select value={endDayDraft} onChange={(e) => setEndDayDraft(e.target.value)} className="min-w-0 rounded-lg border border-slate-700 bg-[#080d18] p-2 text-sm text-white">
      <option value="">Day</option>
      {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => <option key={day} value={String(day)}>{String(day).padStart(2, "0")}</option>)}
    </select>
    <select value={endMonthDraft} onChange={(e) => setEndMonthDraft(e.target.value)} className="min-w-0 rounded-lg border border-slate-700 bg-[#080d18] p-2 text-sm text-white">
      <option value="">Month</option>
      {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => <option key={month} value={String(month)}>{new Date(2000, month - 1, 1).toLocaleString("en", { month: "short" })}</option>)}
    </select>
    <select value={endYearDraft} onChange={(e) => setEndYearDraft(e.target.value)} className="min-w-0 rounded-lg border border-slate-700 bg-[#080d18] p-2 text-sm text-white">
      <option value="">Year</option>
      {Array.from({ length: 61 }, (_, i) => 1990 + i).map((year) => <option key={year} value={String(year)}>{year}</option>)}
    </select>
  </div>
  <p className="mt-2 text-xs text-slate-500">Choose day, month and year.</p>
</div>

{dateFilterError && (
  <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300 sm:col-span-2">
    {dateFilterError}
  </p>
)}

<div className="flex flex-wrap gap-3 sm:col-span-2">
  <button
    type="button"
    onClick={applyDateFilters}
    className="flex-1 rounded-lg bg-cyan-500 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-400"
  >
    Execute Filters
  </button>
  <button
    type="button"
    onClick={resetFaultFilters}
    className="rounded-lg border border-slate-700 px-5 py-3 text-sm text-cyan-400 hover:bg-slate-800"
  >
    Reset All Filters
  </button>
</div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr>
              <th className="p-3">Fault Type</th>
              <th className="p-3">Fault Current</th>
              <th className="p-3">Time</th>
            </tr>
          </thead>

          <tbody>
            {(showFilters
              ? filteredFaultHistory
              : faultHistory
            ).length > 0 ? (
              (showFilters
                ? filteredFaultHistory
                : faultHistory
              ).map((event) => (
                <tr
                  key={event.id}
                  className="border-t border-slate-800"
                >
                  <td className="p-3 font-semibold text-cyan-400">
                    {event.faultType}
                  </td>

                  <td className="p-3 text-white">
                    {Number(event.faultCurrent).toFixed(4)} pu
                  </td>

                  <td className="p-3 text-slate-400">
                    {new Date(event.timestamp).toLocaleString()}
                  </td>
                </tr>
              ))
            ) : (
              <tr className="border-t border-slate-800">
                <td
                  colSpan={3}
                  className="p-4 text-center text-slate-500"
                >
                  {showFilters
                    ? "No events match the selected filters."
                    : "No fault events yet."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

  return (
    <div className="min-h-screen bg-[#080d18] text-slate-200">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 z-20 hidden h-screen w-64 border-r border-slate-800 bg-[#0b1220] p-6 lg:block">
        <div className="mb-12 flex items-center gap-3">
          <div className="rounded-xl bg-cyan-500/15 p-3">
            <Zap className="text-cyan-400" size={25} />
          </div>

          <div>
            <h1 className="text-lg font-bold tracking-wide text-white">
              GRIDGUARD
            </h1>
            <p className="text-xs tracking-[3px] text-cyan-400">
              AI PLATFORM
            </p>
          </div>
        </div>

        <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">
          Main Menu
        </p>

        <nav className="space-y-2">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                onClick={() => setActivePage(item.name)}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm transition ${
                  activePage === item.name
                    ? "bg-cyan-500/15 text-cyan-400"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon size={19} />
                {item.name}
              </button>
            );
          })}
        </nav>

        <div className="absolute bottom-6 left-6 right-6 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center gap-2 text-sm text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            System Interface
          </div>
          <p className="mt-2 text-xs text-slate-500">
            GridGuard AI · Version 1.0
          </p>
        </div>
      </aside>

      {/* Main area */}
      <main className="min-w-0 lg:ml-64">
        <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-[#080d18]/95 px-5 py-5 backdrop-blur md:px-8">
          <div>
            <p className="text-xs text-slate-500">
              GRIDGUARD AI / MONITORING
            </p>
            <h2 className="mt-1 text-xl font-bold text-white">
              {activePage}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <button className="rounded-lg border border-slate-700 p-2 text-slate-400">
              <Search size={18} />
            </button>

            <button className="rounded-lg border border-slate-700 p-2 text-slate-400">
              <Bell size={18} />
            </button>

            <button
              onClick={checkBackend}
              className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  backendStatus === "Online"
                    ? "bg-emerald-400"
                    : backendStatus === "Offline"
                    ? "bg-red-400"
                    : "bg-yellow-400"
                }`}
              />
              Backend: {backendStatus}
              <RefreshCw size={13} />
            </button>
          </div>
        </header>

        <div className="space-y-7 p-5 md:p-8">
          {/* POWER ANALYSIS */}
          {activePage === "Power Analysis" && (
            <section className="space-y-6">
              <SectionTitle
                title="Newton-Raphson Load Flow Analysis"
                subtitle="Actual electrical calculations from the GridGuard AI Python engine."
              />

              <div className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-bold text-white">
                      Three-Bus Power System
                    </h3>
                    <p className="mt-2 text-sm text-slate-400">
                      Calculate bus voltage, phase angle and power.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={fetchLoadFlow}
                      disabled={loadFlowLoading}
                      className="rounded-xl bg-cyan-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                    >
                      {loadFlowLoading ? "Calculating..." : "Run Load Flow"}
                    </button>
                    <button
                      onClick={fetchYbusMatrix}
                      disabled={ybusLoading}
                      className="rounded-xl border border-cyan-500/50 px-5 py-3 text-sm font-semibold text-cyan-300 hover:bg-cyan-500/10 disabled:opacity-50"
                    >
                      {ybusLoading ? "Loading Y-Bus..." : "Load Y-Bus"}
                    </button>
                    <button
                      onClick={exportPowerAnalysisPDF}
                      disabled={!loadFlow || !ybusData}
                      className="rounded-xl border border-slate-600 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Export Power PDF
                    </button>
                  </div>
                </div>

                {loadFlowError && <ErrorMessage>{loadFlowError}</ErrorMessage>}
                {ybusError && <ErrorMessage>{ybusError}</ErrorMessage>}

                {ybusData && (
                  <div className="mt-6 rounded-xl border border-cyan-500/20 bg-[#080d18] p-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-white">Bus Admittance Matrix (Y-Bus)</h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {ybusData.matrix_size?.join(" × ")} complex matrix · Per-unit admittance
                        </p>
                      </div>
                      <span className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
                        API: {ybusData.status}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                        <thead><tr className="bg-slate-800 text-slate-300">
                          <th className="border border-slate-700 p-3">Bus</th>
                          {(ybusData.bus_order || []).map((bus) => (
                            <th key={bus} className="border border-slate-700 p-3">Bus {bus}</th>
                          ))}
                        </tr></thead>
                        <tbody>
                          {(ybusData.formatted_matrix || []).map((row, rowIndex) => (
                            <tr key={ybusData.bus_order?.[rowIndex] ?? rowIndex}>
                              <th className="border border-slate-700 bg-slate-800/70 p-3 text-cyan-300">
                                Bus {ybusData.bus_order?.[rowIndex] ?? rowIndex + 1}
                              </th>
                              {row.map((value, columnIndex) => (
                                <td key={columnIndex} className="whitespace-nowrap border border-slate-700 p-3 font-mono text-slate-200">{value}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {loadFlow && (
                  <div className="mt-6 space-y-6">
                    <div className="grid gap-4 sm:grid-cols-3">
                      <ResultCard
                        label="Iterations"
                        value={loadFlow.iterations}
                        unit=""
                      />

                      <div className="rounded-xl border border-slate-700 bg-[#080d18] p-4">
                        <p className="text-xs text-slate-500">Convergence</p>
                        <p className="mt-3 text-xl font-bold text-emerald-400">
                          {loadFlow.converged ? "Successful" : "Failed"}
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-700 bg-[#080d18] p-4">
                        <p className="text-xs text-slate-500">Tolerance</p>
                        <p className="mt-3 text-xl font-bold text-cyan-400">
                          {loadFlow.tolerance}
                        </p>
                      </div>
                    </div>

                    <h3 className="font-semibold text-white">
                      Bus Analysis Results
                    </h3>

                    <div className="overflow-x-auto rounded-xl border border-slate-700">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-800 text-slate-300">
                          <tr>
                            {[
                              "Bus",
                              "Type",
                              "Voltage (pu)",
                              "Angle (°)",
                              "Active P (pu)",
                              "Reactive Q (pu)",
                            ].map((heading) => (
                              <th key={heading} className="p-3">
                                {heading}
                              </th>
                            ))}
                          </tr>
                        </thead>

                        <tbody>
                          {loadFlow.buses.map((bus) => (
                            <tr
                              key={bus.bus}
                              className="border-t border-slate-800 text-slate-300"
                            >
                              <td className="p-3 text-cyan-400">{bus.bus}</td>
                              <td className="p-3">{bus.type}</td>
                              <td className="p-3">{bus.voltage_pu.toFixed(6)}</td>
                              <td className="p-3">{bus.angle_degree.toFixed(6)}</td>
                              <td className="p-3">{bus.active_power_pu.toFixed(6)}</td>
                              <td className="p-3">{bus.reactive_power_pu.toFixed(6)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="rounded-xl border border-slate-700 bg-[#080d18] p-5">
                      <h3 className="mb-5 font-semibold text-white">
                        Bus Voltage Profile
                      </h3>

                      <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={loadFlow.buses}>
                            <CartesianGrid stroke="#253247" strokeDasharray="3 3" />
                            <XAxis
                              dataKey="bus"
                              stroke="#64748b"
                              tickFormatter={(value) => `Bus ${value}`}
                            />
                            <YAxis stroke="#64748b" domain={["auto", "auto"]} />
                            <Tooltip />
                            <Bar
                              dataKey="voltage_pu"
                              name="Voltage (pu)"
                              fill="#06b6d4"
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* POWER ANALYSIS: LINE FLOWS AND LOSSES */}
                    <div className="space-y-5">
                      <h3 className="font-semibold text-white">
                        Transmission Line Power Flow and Losses
                      </h3>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <ResultCard
                          label="Total Active Power Loss"
                          value={loadFlow.total_active_loss_pu}
                        />
                        <ResultCard
                          label="Total Reactive Power Loss"
                          value={loadFlow.total_reactive_loss_pu}
                        />
                      </div>

                      {(loadFlow.line_flows || []).map((line) => {
                        const forward =
                          Number(line.from_bus_active_power_pu) >= 0;

                        const direction = forward
                          ? `Bus ${line.from_bus} → Bus ${line.to_bus}`
                          : `Bus ${line.to_bus} → Bus ${line.from_bus}`;

                        return (
                          <div
                            key={`${line.from_bus}-${line.to_bus}`}
                            className="rounded-xl border border-slate-700 bg-[#080d18] p-5"
                          >
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                              <h4 className="font-semibold text-cyan-400">
                                Line {line.from_bus} – {line.to_bus}
                              </h4>
                              <span className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
                                {direction}
                              </span>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                              <ResultCard
                                label="From-end Active Power"
                                value={line.from_bus_active_power_pu}
                              />
                              <ResultCard
                                label="To-end Active Power"
                                value={line.to_bus_active_power_pu}
                              />
                              <ResultCard
                                label="From-end Reactive Power"
                                value={line.from_bus_reactive_power_pu}
                              />
                              <ResultCard
                                label="To-end Reactive Power"
                                value={line.to_bus_reactive_power_pu}
                              />
                              <ResultCard
                                label="Line Current"
                                value={line.current_from_pu}
                              />
                              <ResultCard
                                label="Active Power Loss"
                                value={line.active_power_loss_pu}
                              />
                              <ResultCard
                                label="Reactive Power Loss"
                                value={line.reactive_power_loss_pu}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {!loadFlow && !loadFlowError && (
                  <div className="mt-8 rounded-xl border border-dashed border-slate-700 p-8 text-center">
                    <Network className="mx-auto mb-4 text-cyan-400" size={36} />
                    <p className="font-semibold text-white">
                      Waiting for load flow calculation
                    </p>
                    <p className="mt-2 text-sm text-slate-500">
                      Click Run Load Flow to retrieve results from FastAPI.
                    </p>
                  </div>
                )}

                {/* IEC PROTECTION COORDINATION */}
                <div className="mt-6 rounded-2xl border border-slate-800 bg-[#101827] p-6">
                  <div className="mb-5">
                    <h3 className="text-lg font-bold text-white">Protection Coordination — Relay Operating Time</h3>
                    <p className="mt-2 text-sm text-slate-400">
                      Calculate IEC inverse-time relay operation using fault current, pickup current and TMS.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="mb-2 block text-xs text-slate-400">Fault Current (A)</label>
                      <input type="number" min="0.01" step="any" value={relayFaultCurrent}
                        onChange={(e) => setRelayFaultCurrent(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#080d18] p-3 text-white" />
                    </div>
                    <div>
                      <label className="mb-2 block text-xs text-slate-400">Pickup Current (A)</label>
                      <input type="number" min="0.01" step="any" value={relayPickupCurrent}
                        onChange={(e) => setRelayPickupCurrent(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#080d18] p-3 text-white" />
                    </div>
                    <div>
                      <label className="mb-2 block text-xs text-slate-400">Time Multiplier (TMS)</label>
                      <input type="number" min="0.001" step="any" value={relayTMS}
                        onChange={(e) => setRelayTMS(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#080d18] p-3 text-white" />
                    </div>
                    <div>
                      <label className="mb-2 block text-xs text-slate-400">IEC Relay Curve</label>
                      <select value={relayCurve} onChange={(e) => setRelayCurve(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#080d18] p-3 text-white">
                        <option value="standard_inverse">Standard Inverse</option>
                        <option value="very_inverse">Very Inverse</option>
                        <option value="extremely_inverse">Extremely Inverse</option>
                      </select>
                    </div>
                  </div>

                  <button type="button" onClick={calculateRelayTime} disabled={relayLoading}
                    className="mt-5 rounded-xl bg-cyan-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50">
                    {relayLoading ? "Calculating Relay Time..." : "Calculate Relay Operating Time"}
                  </button>

                  {relayError && <ErrorMessage>{relayError}</ErrorMessage>}

                  {relayResult && (
                    <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <ResultCard label="Operating Time" value={relayResult.operating_time_seconds} unit="seconds" />
                      <ResultCard label="Current Multiple" value={relayResult.current_multiple} unit="× pickup" />
                      <div className="rounded-xl border border-slate-700 bg-[#080d18] p-4">
                        <p className="text-xs text-slate-500">Selected Curve</p>
                        <p className="mt-3 text-lg font-bold text-cyan-300">
                          {relayResult.curve_description || relayResult.relay_curve || relayCurve}
                        </p>
                      </div>
                      <p className="text-xs leading-5 text-amber-400 sm:col-span-2 lg:col-span-3">
                        {relayResult.note || "Educational IEC inverse-time calculation. Not a certified protection setting."}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* FAULT DETECTION */}
          {activePage === "Fault Detection" && (
            <section className="space-y-6">
              <SectionTitle
                title="Short-Circuit Fault Analysis"
                subtitle="Calculate symmetrical-component currents using the GridGuard AI fault-analysis engine."
              />

              <div className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="min-w-56 flex-1">
                    <label className="mb-2 block text-sm text-slate-400">
                      Select fault type
                    </label>

                    <select
                      value={selectedFault}
                      onChange={(event) => {
                        setSelectedFault(event.target.value);
                        setFaultResult(null);
                        setFaultError("");
                      }}
                      className="w-full rounded-xl border border-slate-700 bg-[#080d18] px-4 py-3 text-sm text-white"
                    >
                      {faultOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    onClick={fetchFaultAnalysis}
                    disabled={faultLoading}
                    className="rounded-xl bg-cyan-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                  >
                    {faultLoading ? "Calculating..." : "Calculate Fault Current"}
                  </button>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {faultOptions.map((item) => (
                    <button
                      key={item.value}
                      onClick={() => {
                        setSelectedFault(item.value);
                        setFaultResult(null);
                        setFaultError("");
                      }}
                      className={`rounded-xl border p-4 text-left ${
                        selectedFault === item.value
                          ? "border-cyan-400 bg-cyan-500/10"
                          : "border-slate-700 bg-[#080d18]"
                      }`}
                    >
                      <p className="text-lg font-bold text-cyan-400">
                        {item.value}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {item.label}
                      </p>
                    </button>
                  ))}
                </div>

                {faultError && <ErrorMessage>{faultError}</ErrorMessage>}

                {faultResult && (
                  <div className="mt-6 space-y-5">
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-5">
                      <p className="text-xs uppercase tracking-widest text-slate-400">
                        Calculated Fault Current
                      </p>

                      <p className="mt-2 text-4xl font-bold text-emerald-400">
                        {Number(faultResult.fault_current_pu).toFixed(4)}
                        <span className="ml-2 text-sm font-normal text-slate-400">
                          pu
                        </span>
                      </p>

                      <p className="mt-2 text-sm text-slate-400">
                        Fault type: {faultResult.fault_type}
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      <ResultCard
                        label="Positive Sequence Current"
                        value={faultResult.positive_sequence_current}
                      />
                      <ResultCard
                        label="Negative Sequence Current"
                        value={faultResult.negative_sequence_current}
                      />
                      <ResultCard
                        label="Zero Sequence Current"
                        value={faultResult.zero_sequence_current}
                      />
                      <ResultCard
                        label="Fault Impedance"
                        value={faultResult.fault_impedance_pu}
                      />
                    </div>

                    <div className="rounded-xl border border-slate-700 bg-[#080d18] p-5">
                      <h3 className="mb-5 font-semibold text-white">
                        Sequence Current Comparison
                      </h3>

                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={[
                              {
                                sequence: "Positive",
                                current: faultResult.positive_sequence_current,
                              },
                              {
                                sequence: "Negative",
                                current: faultResult.negative_sequence_current,
                              },
                              {
                                sequence: "Zero",
                                current: faultResult.zero_sequence_current,
                              },
                            ]}
                          >
                            <CartesianGrid stroke="#253247" strokeDasharray="3 3" />
                            <XAxis dataKey="sequence" stroke="#64748b" />
                            <YAxis stroke="#64748b" />
                            <Tooltip />
                            <Bar
                              dataKey="current"
                              name="Sequence current (pu)"
                              fill="#06b6d4"
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <p className="text-xs leading-5 text-slate-500">
                      These calculations use the illustrative sequence impedances
                      configured in the backend. Values are per-unit, not measured
                      field currents. For LLG, the displayed fault current is
                      the ground-return current magnitude (3|I0|).
                    </p>
                  </div>
                )}

                {!faultResult && !faultError && (
                  <div className="mt-6 rounded-xl border border-dashed border-slate-700 p-8 text-center">
                    <AlertTriangle
                      className="mx-auto mb-4 text-cyan-400"
                      size={36}
                    />
                    <p className="font-semibold text-white">
                      Ready for fault calculation
                    </p>
                    <p className="mt-2 text-sm text-slate-500">
                      Select a fault type and click Calculate Fault Current.
                    </p>
                  </div>
                )}
              </div>

              <FaultHistoryTable />
            </section>
          )}

{/* FAULT SEVERITY ANALYZER */}
{severityError && (
  <ErrorMessage>
    Severity analysis error: {severityError}
  </ErrorMessage>
)}

{severityResult && (
  <div className="rounded-2xl border border-slate-700 bg-[#080d18] p-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="text-xs uppercase tracking-widest text-slate-500">
          GridGuard AI
        </p>
        <h3 className="mt-2 text-xl font-bold text-white">
          Fault Severity Analyzer
        </h3>
        <p className="mt-1 text-sm text-slate-400">
          Severity assessment based on calculated fault current
        </p>
      </div>

      <span
        className={`rounded-xl px-4 py-2 text-sm font-bold ${
          severityResult.severity === "MILD"
            ? "bg-emerald-500/10 text-emerald-400"
            : severityResult.severity === "MODERATE"
            ? "bg-amber-500/10 text-amber-400"
            : severityResult.severity === "SEVERE"
            ? "bg-orange-500/10 text-orange-400"
            : "bg-red-500/10 text-red-400"
        }`}
      >
        {severityResult.severity}
      </span>
    </div>

    <div className="mt-6 grid gap-4 sm:grid-cols-2">
      <div className="rounded-xl border border-slate-700 p-4">
        <p className="text-xs text-slate-500">Severity Level</p>
        <p className="mt-2 text-3xl font-bold text-white">
          {severityResult.severity_level}
          <span className="text-sm text-slate-500"> / 4</span>
        </p>
      </div>

      <div className="rounded-xl border border-slate-700 p-4">
        <p className="text-xs text-slate-500">Fault Current</p>
        <p className="mt-2 text-3xl font-bold text-cyan-400">
          {Number(severityResult.fault_current_pu).toFixed(4)}
          <span className="ml-2 text-sm text-slate-500">pu</span>
        </p>
      </div>
    </div>

    <div className="mt-5 rounded-xl border border-slate-700 bg-slate-900/50 p-4">
      <p className="text-sm font-semibold text-white">
        Recommended Action
      </p>
      <p className="mt-2 text-sm leading-6 text-slate-300">
        {severityResult.recommendation}
      </p>
    </div>

    <p className="mt-4 text-xs text-amber-400">
      Demonstration thresholds only. Not a certified protection assessment.
    </p>
  </div>
)}

          {/* FAULT ANALYTICS */}
          {activePage === "Fault Analytics" && (
            <section className="space-y-6">
              <SectionTitle
                title="Fault Analytics Dashboard"
                subtitle="Statistics and visual analysis calculated from your permanently saved SQLite fault records."
              />

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={fetchFaultHistory}
                  className="flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-3 text-sm hover:bg-slate-800"
                >
                  <RefreshCw size={16} />
                  Refresh
                </button>

                <button
                  onClick={exportCSV}
                  disabled={!faultHistory.length}
                  className="flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-40"
                >
                  <Download size={16} />
                  Export CSV
                </button>
 
                <button
                  onClick={exportPDF}
                  disabled={!faultHistory.length}
                  className="flex items-center gap-2 rounded-xl border border-cyan-500/40 px-4 py-3 text-sm font-bold text-cyan-400 hover:bg-cyan-500/10 disabled:opacity-40"
                >
                  <Download size={16} />
                  Export PDF
                </button>
              </div>

              {faultHistoryError && (
                <ErrorMessage>{faultHistoryError}</ErrorMessage>
              )}

              {/* Summary cards */}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: "Total Fault Events",
                    value: analytics.total,
                    unit: "events",
                  },
                  {
                    label: "Average Fault Current",
                    value: analytics.average.toFixed(4),
                    unit: "pu",
                  },
                  {
                    label: "Highest Fault Current",
                    value: analytics.highest.toFixed(4),
                    unit: "pu",
                  },
                  {
                    label: "Fault Types Recorded",
                    value: analytics.distribution.filter(
                      (item) => item.count > 0
                    ).length,
                    unit: "types",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-slate-800 bg-[#101827] p-5"
                  >
                    <p className="text-sm text-slate-400">{item.label}</p>
                    <p className="mt-4 text-3xl font-bold text-cyan-400">
                      {item.value}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{item.unit}</p>
                  </div>
                ))}
              </div>

              {/* Pie chart and trend chart */}
              <div className="grid gap-5 xl:grid-cols-2">
                <div className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
                  <h3 className="mb-5 font-semibold text-white">
                    Fault Type Distribution
                  </h3>

                  {analytics.total ? (
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={analytics.distribution.filter(
                              (item) => item.count > 0
                            )}
                            dataKey="count"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={95}
                            label={({ name, percent }) =>
                              `${name} ${(percent * 100).toFixed(0)}%`
                            }
                          >
                            {analytics.distribution
                              .filter((entry) => entry.count > 0)
                              .map((entry) => {
                                const colorIndex = [
                                  "LG", "LL", "LLG", "LLL",
                                ].indexOf(entry.name);

                                return (
                                  <Cell
                                    key={entry.name}
                                    fill={COLORS[colorIndex % COLORS.length]}
                                  />
                                );
                              })}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="py-20 text-center text-sm text-slate-500">
                      No fault records available yet.
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
                  <h3 className="mb-5 font-semibold text-white">
                    Fault Events Over Time
                  </h3>

                  {analytics.trend.length ? (
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analytics.trend}>
                          <CartesianGrid
                            stroke="#253247"
                            strokeDasharray="3 3"
                          />
                          <XAxis dataKey="date" stroke="#64748b" />
                          <YAxis allowDecimals={false} stroke="#64748b" />
                          <Tooltip />
                          <Bar
                            dataKey="count"
                            name="Fault events"
                            fill="#06b6d4"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="py-20 text-center text-sm text-slate-500">
                      No fault records available yet.
                    </p>
                  )}
                </div>
              </div>

              {/* Bar chart */}
              <div className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
                <h3 className="mb-5 font-semibold text-white">
                  Fault Count by Type
                </h3>

                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.distribution}>
                      <CartesianGrid stroke="#253247" strokeDasharray="3 3" />
                      <XAxis dataKey="name" stroke="#64748b" />
                      <YAxis allowDecimals={false} stroke="#64748b" />
                      <Tooltip />
                      <Bar dataKey="count" name="Events" fill="#06b6d4" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

{/* FAULT SEVERITY DISTRIBUTION */}
<div className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
  <h3 className="mb-2 font-semibold text-white">
    Fault Severity Distribution
  </h3>

  <p className="mb-5 text-xs text-slate-400">
    Distribution of saved fault events based on demonstration severity thresholds.
  </p>

  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {analytics.severityTypes.map((item) => {
      const severityColor = {
        MILD: "text-emerald-400",
        MODERATE: "text-amber-400",
        SEVERE: "text-orange-400",
        CRITICAL: "text-red-400",
      };

      return (
        <div
          key={item.name}
          className="rounded-xl border border-slate-700 bg-[#080d18] p-4"
        >
          <p className={`text-sm font-semibold ${severityColor[item.name]}`}>
            {item.name}
          </p>

          <p className="mt-2 text-3xl font-bold text-white">
            {item.count}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {analytics.total
              ? `${((item.count / analytics.total) * 100).toFixed(1)}% of events`
              : "0% of events"}
          </p>
        </div>
      );
    })}
  </div>

  <div className="mt-6 h-64">
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={analytics.severityTypes}>
        <CartesianGrid stroke="#253247" strokeDasharray="3 3" />
        <XAxis dataKey="name" stroke="#64748b" />
        <YAxis allowDecimals={false} stroke="#64748b" />
        <Tooltip />
        <Bar
          dataKey="count"
          name="Fault Events"
          radius={[6, 6, 0, 0]}
        >
          {analytics.severityTypes.map((item) => {
            const colors = {
              MILD: "#10b981",
              MODERATE: "#f59e0b",
              SEVERE: "#f97316",
              CRITICAL: "#ef4444",
            };

            return (
              <Cell
                key={item.name}
                fill={colors[item.name]}
              />
            );
          })}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  </div>

  <p className="mt-4 text-xs text-amber-400">
    Severity thresholds are illustrative and not validated protection limits.
  </p>
</div>

             <FaultHistoryTable showFilters />

              <p className="text-xs text-slate-500">
                Analytics are calculated from saved fault-analysis events.
                They are not live measurements from a physical power grid.
              </p>
            </section>
          )}

       
          {/* AI INTELLIGENCE */}
          {activePage === "AI Intelligence" && (
            <section className="space-y-6">
              <SectionTitle
                title="AI Fault Classification"
                subtitle="Run the trained Random Forest model through FastAPI using sample electrical measurements."
              />

              <div className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
                <div className="flex flex-wrap items-end gap-4">
                  <div className="min-w-56 flex-1">
                    <label className="mb-2 block text-sm text-slate-400">
                      Select test scenario
                    </label>

                    <select
                      value={aiFault}
                      onChange={(event) => {
                        setAiFault(event.target.value);
                        setPrediction(null);
                      }}
                      className="w-full rounded-xl border border-slate-700 bg-[#080d18] px-4 py-3 text-sm text-white"
                    >
                      <option value="LG">LG - Line to Ground</option>
                      <option value="LL">LL - Line to Line</option>
                      <option value="LLG">LLG - Double Line to Ground</option>
                      <option value="LLL">LLL - Three Phase Fault</option>
                      <option value="NO_FAULT">Normal - No Fault</option>
                    </select>
                  </div>

                  <button
                    onClick={predictFault}
                    disabled={aiLoading}
                    className="rounded-xl bg-cyan-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                  >
                    {aiLoading ? "Analyzing..." : "Run AI Prediction"}
                  </button>
                </div>

                {prediction && (
                  <div className="mt-6 rounded-xl border border-slate-700 bg-[#080d18] p-5">
                    {prediction.error ? (
                      <p className="text-sm text-red-400">
                        Prediction error: {prediction.error}
                      </p>
                    ) : (
                      <>
                        <p className="text-xs uppercase tracking-widest text-slate-500">
                          AI Prediction Result
                        </p>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <h3 className="text-3xl font-bold text-emerald-400">
                              {prediction.predicted_fault}
                            </h3>

                            <p className="mt-1 text-sm text-slate-400">
                              {prediction.predicted_fault === "NO_FAULT"
                                ? "Normal operating condition"
                                : "Fault condition detected"}
                            </p>
                          </div>

                          <div className="text-right">
                            <p className="text-2xl font-bold text-white">
                              {Number(prediction.confidence_percent).toFixed(2)}%
                            </p>

                            <p className="text-xs text-slate-500">
                              Model confidence
                            </p>
                          </div>
                        </div>

                        {prediction.class_probabilities && (
                          <div className="mt-6">
                            <h4 className="mb-4 text-sm font-semibold text-white">
                              Class Probability Distribution
                            </h4>

                            <div className="space-y-4">
                              {Object.entries(
                                prediction.class_probabilities
                              ).map(([fault, probability]) => {
                                const value = Number(probability);
                                const safeValue = Number.isFinite(value)
                                  ? Math.min(100, Math.max(0, value))
                                  : 0;

                                return (
                                  <div key={fault}>
                                    <div className="mb-1 flex justify-between text-sm">
                                      <span className="text-slate-300">
                                        {fault}
                                      </span>

                                      <span className="text-white">
                                        {safeValue.toFixed(2)}%
                                      </span>
                                    </div>

                                    <div className="h-2 overflow-hidden rounded-full bg-slate-700">
                                      <div
                                        className={`h-full rounded-full ${
                                          fault === prediction.predicted_fault
                                            ? "bg-emerald-400"
                                            : "bg-cyan-500"
                                        }`}
                                        style={{
                                          width: `${safeValue}%`,
                                        }}
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}


          {activePage === "AI Intelligence" && (
            <section className="space-y-5 rounded-2xl border border-slate-800 bg-[#101827] p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white">Model Validation</h2>
                  <p className="mt-1 text-sm text-slate-400">Evaluate the saved classifier on a reproducible held-out test split.</p>
                </div>
                <button onClick={fetchAIEvaluation} disabled={aiEvaluationLoading} className="rounded-xl bg-cyan-500 px-5 py-3 text-sm font-bold text-slate-950 disabled:opacity-50">
                  {aiEvaluationLoading ? "Evaluating..." : "Run Model Evaluation"}
                </button>
              </div>
              {aiEvaluationError && <p className="text-sm text-red-400">{aiEvaluationError}</p>}
              {aiEvaluation && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-xl border border-slate-700 bg-[#080d18] p-4"><p className="text-xs text-slate-500">Test Accuracy</p><p className="mt-2 text-2xl font-bold text-emerald-400">{aiEvaluation.accuracy_percent.toFixed(2)}%</p></div>
                    <div className="rounded-xl border border-slate-700 bg-[#080d18] p-4"><p className="text-xs text-slate-500">Test Samples</p><p className="mt-2 text-2xl font-bold text-white">{aiEvaluation.test_samples}</p></div>
                    <div className="rounded-xl border border-slate-700 bg-[#080d18] p-4"><p className="text-xs text-slate-500">Macro Precision</p><p className="mt-2 text-2xl font-bold text-white">{aiEvaluation.macro_average.precision.toFixed(2)}%</p></div>
                    <div className="rounded-xl border border-slate-700 bg-[#080d18] p-4"><p className="text-xs text-slate-500">Macro F1 Score</p><p className="mt-2 text-2xl font-bold text-white">{aiEvaluation.macro_average.f1_score.toFixed(2)}%</p></div>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-700">
                    <table className="w-full text-left text-sm"><thead className="bg-slate-800 text-slate-300"><tr><th className="p-3">Class</th><th className="p-3">Precision</th><th className="p-3">Recall</th><th className="p-3">F1</th><th className="p-3">Samples</th></tr></thead>
                      <tbody>{aiEvaluation.class_labels.map((label) => { const row = aiEvaluation.classification_report[label]; return <tr key={label} className="border-t border-slate-800 text-slate-200"><td className="p-3 font-semibold">{label}</td><td className="p-3">{row.precision.toFixed(2)}%</td><td className="p-3">{row.recall.toFixed(2)}%</td><td className="p-3">{row.f1_score.toFixed(2)}%</td><td className="p-3">{row.support}</td></tr>; })}</tbody>
                    </table>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-700">
                    <table className="w-full text-center text-xs"><thead className="bg-slate-800 text-slate-300"><tr><th className="p-3 text-left">Actual \ Predicted</th>{aiEvaluation.class_labels.map((label) => <th key={label} className="p-3">{label}</th>)}</tr></thead>
                      <tbody>{aiEvaluation.confusion_matrix.map((row, rowIndex) => <tr key={aiEvaluation.class_labels[rowIndex]} className="border-t border-slate-800 text-slate-200"><th className="p-3 text-left">{aiEvaluation.class_labels[rowIndex]}</th>{row.map((count, colIndex) => <td key={`${rowIndex}-${colIndex}`} className={`p-3 ${rowIndex === colIndex ? "font-bold text-emerald-300" : "text-slate-400"}`}>{count}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                  <p className="text-xs leading-5 text-amber-300">{aiEvaluation.dataset_note}</p>
                </>
              )}
            </section>
          )}

          {/* INTERACTIVE GRID SIMULATION */}
          {activePage === "Grid Simulation" && (
            <section className="space-y-6">
              <SectionTitle title="Interactive Grid Simulation" subtitle="Change the demonstration network load and optionally calculate a short-circuit scenario." />
              <div className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <div className="mb-2 flex items-center justify-between"><label className="text-sm text-slate-300">PQ bus load scaling</label><span className="font-mono text-cyan-300">{Math.round(simulationLoad * 100)}%</span></div>
                    <input type="range" min="0.5" max="1.5" step="0.05" value={simulationLoad} onChange={(event) => { setSimulationLoad(Number(event.target.value)); setSimulationResult(null); setSimulationError(""); }} className="w-full accent-cyan-400" />
                    <div className="mt-1 flex justify-between text-xs text-slate-500"><span>50%</span><span>100%</span><span>150%</span></div>
                  </div>
                  <div><label className="mb-2 block text-sm text-slate-300">Fault scenario</label><select value={simulationFault} onChange={(event) => { setSimulationFault(event.target.value); setSimulationResult(null); setSimulationError(""); }} className="w-full rounded-xl border border-slate-700 bg-[#080d18] px-4 py-3 text-sm text-white"><option value="">No fault (load flow only)</option>{faultOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
                </div>
                <button onClick={runGridSimulation} disabled={simulationLoading} className="mt-6 rounded-xl bg-cyan-500 px-6 py-3 text-sm font-bold text-slate-950 disabled:opacity-50">{simulationLoading ? "Running simulation..." : "Run Simulation"}</button>
                {simulationError && <p className="mt-4 text-sm text-red-400">{simulationError}</p>}
              </div>
              {simulationResult && (
                <div className="space-y-4 rounded-2xl border border-slate-800 bg-[#101827] p-6">
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><div className="rounded-xl bg-[#080d18] p-4"><p className="text-xs text-slate-500">Load Setting</p><p className="mt-2 text-xl font-bold text-white">{Math.round(simulationResult.load_scale * 100)}%</p></div><div className="rounded-xl bg-[#080d18] p-4"><p className="text-xs text-slate-500">Solver</p><p className="mt-2 text-xl font-bold text-emerald-400">{simulationResult.load_flow.converged ? "Converged" : "Not converged"}</p></div><div className="rounded-xl bg-[#080d18] p-4"><p className="text-xs text-slate-500">Iterations</p><p className="mt-2 text-xl font-bold text-white">{simulationResult.load_flow.iterations}</p></div><div className="rounded-xl bg-[#080d18] p-4"><p className="text-xs text-slate-500">Active Loss</p><p className="mt-2 text-xl font-bold text-white">{simulationResult.load_flow.total_active_loss_pu.toFixed(6)} pu</p></div></div>
                  <div className="overflow-x-auto rounded-xl border border-slate-700"><table className="w-full text-left text-sm"><thead className="bg-slate-800 text-slate-300"><tr><th className="p-3">Bus</th><th className="p-3">Type</th><th className="p-3">Voltage (pu)</th><th className="p-3">Angle (°)</th><th className="p-3">P (pu)</th><th className="p-3">Q (pu)</th></tr></thead><tbody>{simulationResult.load_flow.buses.map((bus) => <tr key={bus.bus} className="border-t border-slate-800 text-slate-200"><td className="p-3">{bus.bus}</td><td className="p-3">{bus.type}</td><td className="p-3">{bus.voltage_pu.toFixed(6)}</td><td className="p-3">{bus.angle_degree.toFixed(6)}</td><td className="p-3">{bus.active_power_pu.toFixed(6)}</td><td className="p-3">{bus.reactive_power_pu.toFixed(6)}</td></tr>)}</tbody></table></div>
                  <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4"><p className="text-sm font-semibold text-cyan-300">Network-derived positive-sequence Thevenin equivalent at Bus 3</p><p className="mt-2 font-mono text-sm text-white">Z₁ = {simulationResult.network_equivalent.real.toFixed(5)} + j{simulationResult.network_equivalent.imag.toFixed(5)} pu</p><p className="mt-1 text-xs text-slate-400">Calculated from the configured Y-Bus. Negative- and zero-sequence line/grounding data are not included in this demo network.</p></div>
                  {simulationResult.fault && <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4"><p className="text-sm font-semibold text-amber-300">{simulationResult.fault.fault_type} fault current: {simulationResult.fault.fault_current_pu.toFixed(4)} pu</p><p className="mt-1 text-xs text-slate-400">{simulationResult.model_note}</p></div>}
                </div>
              )}
            </section>
          )}

          {/* PRIMARY / BACKUP RELAY COORDINATION */}
          {activePage === "Relay Coordination" && (
            <section className="space-y-6">
              <SectionTitle title="Primary & Backup Relay Coordination" subtitle="Compare IEC inverse-time operating times and check the backup coordination margin." />
              <div className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {[["Fault current (A)",coordFaultCurrent,setCoordFaultCurrent],["Primary pickup (A)",coordPrimaryPickup,setCoordPrimaryPickup],["Primary TMS",coordPrimaryTms,setCoordPrimaryTms],["Backup pickup (A)",coordBackupPickup,setCoordBackupPickup],["Backup TMS",coordBackupTms,setCoordBackupTms],["Target margin (s)",coordTargetMargin,setCoordTargetMargin]].map(([label,value,setter]) => <label key={label} className="text-sm text-slate-300">{label}<input type="number" min="0.01" step="any" value={value} onChange={(event) => setter(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-700 bg-[#080d18] px-4 py-3 text-white" /></label>)}
                  <label className="text-sm text-slate-300">IEC curve<select value={relayCurve} onChange={(event) => setRelayCurve(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-700 bg-[#080d18] px-4 py-3 text-white"><option value="standard_inverse">Standard inverse</option><option value="very_inverse">Very inverse</option><option value="extremely_inverse">Extremely inverse</option></select></label>
                </div>
                <button onClick={runRelayCoordination} disabled={coordinationLoading} className="mt-6 rounded-xl bg-cyan-500 px-6 py-3 text-sm font-bold text-slate-950 disabled:opacity-50">{coordinationLoading ? "Checking coordination..." : "Check Coordination"}</button>
                {coordinationError && <p className="mt-4 text-sm text-red-400">{coordinationError}</p>}
              </div>
              {coordinationResult && <div className="rounded-2xl border border-slate-800 bg-[#101827] p-6"><div className={`mb-5 rounded-xl p-4 ${coordinationResult.coordination_status === "Coordinated" ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border border-amber-500/30 bg-amber-500/10 text-amber-300"}`}><p className="font-bold">{coordinationResult.coordination_status}</p><p className="mt-1 text-sm">Actual margin: {coordinationResult.coordination_margin_seconds.toFixed(3)} s · Target: {coordinationResult.target_margin_seconds.toFixed(3)} s</p></div><div className="grid gap-4 md:grid-cols-2"><div className="rounded-xl bg-[#080d18] p-4"><p className="text-sm text-slate-400">Primary relay</p><p className="mt-2 text-2xl font-bold text-white">{coordinationResult.primary.operating_time_seconds.toFixed(3)} s</p><p className="mt-1 text-xs text-slate-500">Pickup multiple {coordinationResult.primary.current_multiple.toFixed(2)}×</p></div><div className="rounded-xl bg-[#080d18] p-4"><p className="text-sm text-slate-400">Backup relay</p><p className="mt-2 text-2xl font-bold text-white">{coordinationResult.backup.operating_time_seconds.toFixed(3)} s</p><p className="mt-1 text-xs text-slate-500">Pickup multiple {coordinationResult.backup.current_multiple.toFixed(2)}×</p></div></div><p className="mt-4 text-xs leading-5 text-amber-300">{coordinationResult.educational_note}</p></div>}
            </section>
          )}

          {/* OVERVIEW */}
          {activePage === "Overview" && (
            <>
              <section className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white">
                    Power Grid Intelligence
                  </h2>
                  <p className="mt-2 text-sm text-slate-400">
                    AI-powered electrical system analysis and fault monitoring.
                  </p>
                </div>

                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-400">
                  ● Monitoring interface ready
                </div>
              </section>

              {/* REAL DATABASE STATISTICS */}
              <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {stats.map((stat) => {
                  const Icon = stat.icon;

                  return (
                    <div
                      key={stat.title}
                      className="rounded-2xl border border-slate-800 bg-[#101827] p-5"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-slate-400">
                          {stat.title}
                        </p>
                        <Icon className={stat.color} size={21} />
                      </div>

                      <div className="mt-5 flex items-baseline gap-2">
                        <span className="text-3xl font-bold text-white">
                          {stat.value}
                        </span>
                        <span className="text-sm text-slate-400">
                          {stat.unit}
                        </span>
                      </div>

                      <p className="mt-3 text-xs text-emerald-400">
                        {stat.description}
                      </p>
                    </div>
                  );
                })}
              </section>

              {/* ACTUAL LOAD FLOW RESULTS */}
              <section className="grid gap-5 xl:grid-cols-3">
                <div className="rounded-2xl border border-slate-800 bg-[#101827] p-5 xl:col-span-2">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="font-semibold text-white">
                        Bus Voltage Profile
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Newton-Raphson Load Flow · Voltage in per unit (pu)
                      </p>
                    </div>

                    <button
                      onClick={fetchLoadFlow}
                      disabled={loadFlowLoading}
                      className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                    >
                      {loadFlowLoading ? "Calculating..." : "Run Analysis"}
                    </button>
                  </div>

                  {loadFlowError && (
                    <p className="mb-4 text-sm text-red-400">
                      {loadFlowError}
                    </p>
                  )}

                  {loadFlow?.buses?.length > 0 ? (
                    <>
                      <div className="mb-4 flex flex-wrap gap-4 text-xs text-slate-400">
                        <span>
                          Convergence:{" "}
                          <span
                            className={
                              loadFlow.converged
                                ? "text-emerald-400"
                                : "text-red-400"
                            }
                          >
                            {loadFlow.converged ? "Successful" : "Failed"}
                          </span>
                        </span>

                        <span>
                          Iterations:{" "}
                          <span className="text-cyan-400">
                            {loadFlow.iterations}
                          </span>
                        </span>
                      </div>

                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={loadFlow.buses}>
                            <CartesianGrid
                              stroke="#253247"
                              strokeDasharray="3 3"
                            />
                            <XAxis
                              dataKey="bus"
                              stroke="#64748b"
                              tickFormatter={(value) => `Bus ${value}`}
                            />
                            <YAxis
                              stroke="#64748b"
                              domain={[0, 1.2]}
                            />
                            <Tooltip />
                            <Bar
                              dataKey="voltage_pu"
                              name="Bus Voltage (pu)"
                              fill="#06b6d4"
                              radius={[6, 6, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </>
                  ) : (
                    <div className="flex h-64 flex-col items-center justify-center text-center">
                      <Network
                        className="mb-4 text-cyan-400"
                        size={36}
                      />
                      <p className="font-semibold text-white">
                        No load flow results available
                      </p>
                      <p className="mt-2 text-sm text-slate-500">
                        Click Run Analysis to calculate bus voltages.
                      </p>
                    </div>
                  )}
                </div>

                {/* ACTUAL SYSTEM OVERVIEW */}
                <div className="rounded-2xl border border-slate-800 bg-[#101827] p-5">
                  <h3 className="font-semibold text-white">
                    System Overview
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Calculated power-system results
                  </p>

                  {loadFlow?.buses?.length > 0 ? (
                    <div className="mt-6 space-y-5">
                      <div>
                        <p className="text-xs text-slate-500">
                          Load Flow Status
                        </p>
                        <p
                          className={`mt-1 text-lg font-bold ${
                            loadFlow.converged
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {loadFlow.converged
                            ? "Converged"
                            : "Not Converged"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          Number of Buses
                        </p>
                        <p className="mt-1 text-2xl font-bold text-white">
                          {loadFlow.buses.length}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          Minimum Bus Voltage
                        </p>
                        <p className="mt-1 text-xl font-bold text-cyan-400">
                          {Math.min(
                            ...loadFlow.buses.map((bus) =>
                              Number(bus.voltage_pu)
                            )
                          ).toFixed(6)} pu
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          Maximum Bus Voltage
                        </p>
                        <p className="mt-1 text-xl font-bold text-blue-400">
                          {Math.max(
                            ...loadFlow.buses.map((bus) =>
                              Number(bus.voltage_pu)
                            )
                          ).toFixed(6)} pu
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          Iterations Required
                        </p>
                        <p className="mt-1 text-xl font-bold text-purple-400">
                          {loadFlow.iterations}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-8 flex h-48 flex-col items-center justify-center text-center">
                      <Activity
                        className="mb-3 text-cyan-400"
                        size={30}
                      />
                      <p className="text-sm text-slate-400">
                        Waiting for load flow calculation
                      </p>
                    </div>
                  )}
                </div>
              </section>
              
              {/* POWER GRID HEALTH MONITORING */}
              <section className="rounded-2xl border border-slate-800 bg-[#101827] p-6">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-white">
                      Power Grid Health Monitoring
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Assessment based on calculated simulation results
                    </p>
                  </div>

                  {gridHealth && (
                    <span
                      className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                        gridHealth.overallStatus === "Normal"
                          ? "bg-emerald-500/10 text-emerald-400"
                          : gridHealth.overallStatus === "Warning"
                          ? "bg-amber-500/10 text-amber-400"
                          : "bg-red-500/10 text-red-400"
                      }`}
                    >
                      {gridHealth.overallStatus} Condition
                    </span>
                  )}
                </div>

                {!gridHealth ? (
                  <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center">
                    <Gauge className="mx-auto mb-3 text-cyan-400" size={32} />
                    <p className="font-semibold text-white">
                      Waiting for Grid Analysis
                    </p>
                    <p className="mt-2 text-sm text-slate-500">
                      Run Analysis to calculate grid health indicators.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">

                      {/* HEALTH SCORE */}
                      <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4">
                        <p className="text-xs text-slate-400">
                          Grid Health Score
                        </p>
                        <p className="mt-3 text-3xl font-bold text-cyan-400">
                          {gridHealth.score}
                          <span className="text-sm text-slate-500">/100</span>
                        </p>
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-cyan-400 transition-all"
                            style={{ width: `${gridHealth.score}%` }}
                          />
                        </div>
                        <p className="mt-2 text-xs text-slate-500">
                          Demonstration heuristic
                        </p>
                      </div>

                      {/* VOLTAGE STATUS */}
                      <div className="rounded-xl border border-slate-700 bg-[#080d18] p-4">
                        <p className="text-xs text-slate-400">
                          Voltage Status
                        </p>
                        <p className="mt-3 text-2xl font-bold text-white">
                          {gridHealth.criticalBuses > 0
                            ? "Critical"
                            : gridHealth.warningBuses > 0
                            ? "Warning"
                            : "Normal"}
                        </p>
                        <p className="mt-2 text-xs text-slate-500">
                          {gridHealth.warningBuses} warning ·{" "}
                          {gridHealth.criticalBuses} critical buses
                        </p>
                      </div>

                      {/* LOAD FLOW */}
                      <div className="rounded-xl border border-slate-700 bg-[#080d18] p-4">
                        <p className="text-xs text-slate-400">
                          Load Flow Status
                        </p>
                        <p
                          className={`mt-3 text-2xl font-bold ${
                            gridHealth.convergence
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {gridHealth.convergence
                            ? "Converged"
                            : "Failed"}
                        </p>
                        <p className="mt-2 text-xs text-slate-500">
                          {loadFlow.iterations} iterations required
                        </p>
                      </div>

                      {/* TRANSMISSION LINES */}
                      <div className="rounded-xl border border-slate-700 bg-[#080d18] p-4">
                        <p className="text-xs text-slate-400">
                          Transmission Lines
                        </p>
                        <p className="mt-3 text-3xl font-bold text-cyan-400">
                          {gridHealth.lineCount}
                        </p>
                        <p className="mt-2 text-xs text-slate-500">
                          Lines included in simulation
                        </p>
                      </div>
                    </div>

                 
                    {/* BUS VOLTAGE CONDITION */}
                    <div className="mt-6">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="font-semibold text-white">
                            Individual Bus Voltage Status
                          </h4>
                          <p className="mt-1 text-xs text-slate-500">
                            Voltage assessment for each connected bus
                          </p>
                        </div>

                        <span className="rounded-lg border border-slate-700 bg-slate-800/50 px-3 py-1.5 text-xs text-slate-400">
                          {gridHealth.voltageChecks.length} Buses Monitored
                        </span>
                      </div>

                      <div className="grid gap-3 md:grid-cols-3">
                        {gridHealth.voltageChecks.map((bus) => {
                          const statusStyle =
                            bus.status === "Normal"
                              ? {
                                  border: "border-emerald-500/20",
                                  background: "bg-emerald-500/5",
                                  text: "text-emerald-400",
                                  dot: "bg-emerald-400",
                                }
                              : bus.status === "Warning"
                              ? {
                                  border: "border-amber-500/20",
                                  background: "bg-amber-500/5",
                                  text: "text-amber-400",
                                  dot: "bg-amber-400",
                                }
                              : {
                                  border: "border-red-500/20",
                                  background: "bg-red-500/5",
                                  text: "text-red-400",
                                  dot: "bg-red-400",
                                };

                          return (
                            <div
                              key={bus.bus}
                              className={`rounded-xl border ${statusStyle.border} ${statusStyle.background} p-4 transition-all hover:border-slate-500/50`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="font-semibold text-white">
                                  Bus {bus.bus}
                                </p>

                                <span className={`flex items-center gap-2 text-xs font-semibold ${statusStyle.text}`}>
                                  <span className={`h-2 w-2 rounded-full ${statusStyle.dot}`} />
                                  {bus.status}
                                </span>
                              </div>

                              <p className="mt-4 text-2xl font-bold text-white">
                                {bus.voltage.toFixed(6)}
                                <span className="ml-1 text-xs font-medium text-slate-500">
                                  pu
                                </span>
                              </p>

                              <p className="mt-1 text-xs text-slate-500">
                                Voltage magnitude
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                 
                    {/* POWER LOSS DETAILS REFERENCE */}
                    <div className="mt-6 rounded-xl border border-slate-700 bg-[#080d18] p-4">
                      <div className="flex items-center gap-3">
                        <Activity className="text-cyan-400" size={22} />
                        <div>
                          <h4 className="font-semibold text-white">
                            Transmission Loss Analysis
                          </h4>
                          <p className="mt-1 text-xs text-slate-500">
                            Detailed active and reactive power losses are
                            available in the Power Analysis section.
                          </p>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </section>

              {/* SINGLE LINE DIAGRAM */}
              <section className="rounded-2xl border border-slate-800 bg-[#101827] p-5">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-white">
                      Three-Bus Single-Line Diagram
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      IEEE-style power-system network visualization
                    </p>
                  </div>

                  <span className="rounded-lg bg-cyan-500/10 px-3 py-2 text-xs text-cyan-400">
                    3 Bus · 3 Transmission Lines
                  </span>
                </div>

                {loadFlow?.buses?.length > 0 ? (
                  <div className="overflow-x-auto">
                    <svg
                      viewBox="0 0 760 330"
                      className="w-full min-w-[600px]"
                      role="img"
                      aria-label="Three bus power system single line diagram"
                    >
                      {/* Transmission lines */}
                      <g
                        stroke="#06b6d4"
                        strokeWidth="3"
                        fill="none"
                      >
                        <path d="M135 145 L625 145" />
                        <path d="M135 145 L380 270" />
                        <path d="M625 145 L380 270" />
                      </g>

                      {/* Transmission line impedance labels */}
                      <g
                        fill="#94a3b8"
                        fontSize="13"
                        textAnchor="middle"
                      >
                        <text x="380" y="125">
                          Line 1–2
                          <tspan x="380" dy="17" fill="#22d3ee" fontSize="11">
                            R = 0.02 pu | X = 0.06 pu
                          </tspan>
                        </text>

                        <text x="205" y="220">
                          Line 1–3
                          <tspan x="205" dy="17" fill="#22d3ee" fontSize="11">
                            R = 0.08 pu | X = 0.24 pu
                          </tspan>
                        </text>

                        <text x="555" y="220">
                          Line 2–3
                          <tspan x="555" dy="17" fill="#22d3ee" fontSize="11">
                            R = 0.06 pu | X = 0.18 pu
                          </tspan>
                        </text>
                      </g>

                      {/* Bus 1 */}
                      <g>
                        <rect
                          x="82"
                          y="105"
                          width="106"
                          height="80"
                          rx="9"
                          fill="#0c1c2b"
                          stroke="#06b6d4"
                          strokeWidth="2"
                        />
                        <path
                          d="M135 125 V165"
                          stroke="#06b6d4"
                          strokeWidth="7"
                          strokeLinecap="round"
                        />
                        <text
                          x="135"
                          y="80"
                          textAnchor="middle"
                          fill="#22d3ee"
                          fontSize="17"
                          fontWeight="bold"
                        >
                          BUS 1
                        </text>
                        <text
                          x="135"
                          y="205"
                          textAnchor="middle"
                          fill="#94a3b8"
                          fontSize="13"
                        >
                          Slack Bus
                        </text>
                        <text
                          x="135"
                          y="225"
                          textAnchor="middle"
                          fill="#22d3ee"
                          fontSize="13"
                          fontWeight="bold"
                        >
                          {Number(
                            loadFlow.buses.find((b) => b.bus === 1)?.voltage_pu ?? 0
                          ).toFixed(4)} pu
                        </text>
                      </g>

                      {/* Bus 2 */}
                      <g>
                        <rect
                          x="572"
                          y="105"
                          width="106"
                          height="80"
                          rx="9"
                          fill="#0c1c2b"
                          stroke="#3b82f6"
                          strokeWidth="2"
                        />
                        <path
                          d="M625 125 V165"
                          stroke="#3b82f6"
                          strokeWidth="7"
                          strokeLinecap="round"
                        />
                        <text
                          x="625"
                          y="80"
                          textAnchor="middle"
                          fill="#60a5fa"
                          fontSize="17"
                          fontWeight="bold"
                        >
                          BUS 2
                        </text>
                        <text
                          x="625"
                          y="205"
                          textAnchor="middle"
                          fill="#94a3b8"
                          fontSize="13"
                        >
                          PV Bus
                        </text>
                        <text
                          x="625"
                          y="225"
                          textAnchor="middle"
                          fill="#60a5fa"
                          fontSize="13"
                          fontWeight="bold"
                        >
                          {Number(
                            loadFlow.buses.find((b) => b.bus === 2)?.voltage_pu ?? 0
                          ).toFixed(4)} pu
                        </text>
                      </g>

                      {/* Bus 3 */}
                      <g>
                        <rect
                          x="327"
                          y="235"
                          width="106"
                          height="75"
                          rx="9"
                          fill="#0c1c2b"
                          stroke="#a78bfa"
                          strokeWidth="2"
                        />
                        <path
                          d="M380 250 V290"
                          stroke="#a78bfa"
                          strokeWidth="7"
                          strokeLinecap="round"
                        />
                        <text
                          x="380"
                          y="215"
                          textAnchor="middle"
                          fill="#c4b5fd"
                          fontSize="17"
                          fontWeight="bold"
                        >
                          BUS 3
                        </text>
                        <text
                          x="380"
                          y="325"
                          textAnchor="middle"
                          fill="#94a3b8"
                          fontSize="13"
                        >
                          PQ Bus · {Number(
                            loadFlow.buses.find((b) => b.bus === 3)?.voltage_pu ?? 0
                          ).toFixed(4)} pu
                        </text>
                      </g>
                    </svg>
                  </div>

                ) : (
                  <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center">
                    <Network
                      className="mx-auto mb-3 text-cyan-400"
                      size={34}
                    />
                    <p className="font-semibold text-white">
                      Run Load Flow First
                    </p>
                    <p className="mt-2 text-sm text-slate-500">
                      Calculate the bus voltages to display the network diagram.
                    </p>
                  </div>
                )}

              
                {/* TRANSMISSION LINE POWER FLOW DETAILS */}
                {loadFlow?.line_flows?.length > 0 && (
                  <div className="mt-7 space-y-6">

                    {/* TOTAL POWER LOSSES */}
                    <div className="grid gap-5 sm:grid-cols-2">

                      <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 to-[#101827] p-5 transition-all hover:border-amber-400/50">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-slate-400">
                            Total Active Power Loss
                          </p>
                          <span className="rounded-lg bg-amber-500/10 px-2.5 py-1 text-xs text-amber-400">
                            ACTIVE
                          </span>
                        </div>

                        <p className="mt-4 text-3xl font-bold text-amber-400">
                          {Number(loadFlow.total_active_loss_pu).toFixed(6)}
                          <span className="ml-2 text-sm font-medium text-slate-500">
                            pu
                          </span>
                        </p>

                        <p className="mt-2 text-xs text-slate-500">
                          Total real power dissipated across transmission lines
                        </p>
                      </div>

                      <div className="rounded-2xl border border-purple-500/20 bg-gradient-to-br from-purple-500/10 to-[#101827] p-5 transition-all hover:border-purple-400/50">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-slate-400">
                            Total Reactive Power Loss
                          </p>
                          <span className="rounded-lg bg-purple-500/10 px-2.5 py-1 text-xs text-purple-400">
                            REACTIVE
                          </span>
                        </div>

                        <p className="mt-4 text-3xl font-bold text-purple-400">
                          {Number(loadFlow.total_reactive_loss_pu).toFixed(6)}
                          <span className="ml-2 text-sm font-medium text-slate-500">
                            pu
                          </span>
                        </p>

                        <p className="mt-2 text-xs text-slate-500">
                          Total reactive power absorbed by transmission lines
                        </p>
                      </div>

                    </div>

                    {/* TRANSMISSION LINE DETAILS */}
                    <div className="rounded-2xl border border-slate-700/80 bg-[#080d18] p-5">

                      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="text-lg font-bold tracking-tight text-white">
                            Transmission Line Power Flow
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            Electrical power transfer and line-loss analysis
                          </p>
                        </div>

                        <span className="rounded-lg border border-cyan-500/20 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-400">
                          {loadFlow.line_flows.length} Lines Analysed
                        </span>
                      </div>

                      <div className="grid gap-5 xl:grid-cols-2">

                        {loadFlow.line_flows.map((line) => {
                          const forward =
                            Number(line.from_bus_active_power_pu) >= 0;

                          const direction = forward
                            ? `Bus ${line.from_bus} → Bus ${line.to_bus}`
                            : `Bus ${line.to_bus} → Bus ${line.from_bus}`;

                          const parameters = [
                            {
                              label: "From-end Active Power",
                              value: line.from_bus_active_power_pu,
                              color: "text-white",
                            },
                            {
                              label: "To-end Active Power",
                              value: line.to_bus_active_power_pu,
                              color: "text-white",
                            },
                            {
                              label: "From-end Reactive Power",
                              value: line.from_bus_reactive_power_pu,
                              color: "text-white",
                            },
                            {
                              label: "To-end Reactive Power",
                              value: line.to_bus_reactive_power_pu,
                              color: "text-white",
                            },
                            {
                              label: "Line Current (from-end)",
                              value: line.current_from_pu,
                              color: "text-cyan-400",
                            },
                            {
                              label: "Active Power Loss",
                              value: line.active_power_loss_pu,
                              color: "text-amber-400",
                            },
                            {
                              label: "Reactive Power Loss",
                              value: line.reactive_power_loss_pu,
                              color: "text-purple-400",
                            },
                          ];

                          return (
                            <div
                              key={`${line.from_bus}-${line.to_bus}`}
                              className="overflow-hidden rounded-xl border border-slate-700/80 bg-[#101827] transition-all duration-300 hover:border-cyan-500/40 hover:shadow-lg hover:shadow-cyan-950/20"
                            >

                              {/* LINE HEADER */}
                              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/70 bg-slate-800/30 px-5 py-4">
                                <div>
                                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                                    Transmission Line
                                  </p>
                                  <h4 className="mt-1 text-base font-bold text-cyan-400">
                                    Bus {line.from_bus} – Bus {line.to_bus}
                                  </h4>
                                </div>

                                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2">
                                  <p className="text-[10px] uppercase tracking-wider text-emerald-500">
                                    Power Direction
                                  </p>
                                  <p className="mt-1 text-xs font-semibold text-emerald-400">
                                    {direction}
                                  </p>
                                </div>
                              </div>

                              {/* ELECTRICAL PARAMETERS */}
                              <div className="grid grid-cols-2 gap-px bg-slate-700/40 sm:grid-cols-2 lg:grid-cols-3">
                                {parameters.map((parameter) => (
                                  <div
                                    key={parameter.label}
                                    className="min-w-0 bg-[#101827] px-4 py-4"
                                  >
                                    <p className="text-[11px] leading-5 text-slate-500">
                                      {parameter.label}
                                    </p>

                                    <p className={`mt-1 break-all text-sm font-bold ${parameter.color}`}>
                                      {Number(parameter.value).toFixed(6)}
                                      <span className="ml-1 text-[10px] font-medium text-slate-500">
                                        pu
                                      </span>
                                    </p>
                                  </div>
                                ))}
                              </div>

                              {/* LINE STATUS */}
                              <div className="flex items-center justify-between border-t border-slate-700/70 px-5 py-3">
                                <span className="text-xs text-slate-500">
                                  Power flow calculation
                                </span>

                                <span className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                                  Calculated
                                </span>
                              </div>

                            </div>
                          );
                        })}

                      </div>
                    </div>
                  </div>
                )}

                {/* BUS LEGEND */}
                <div className="mt-5 flex flex-wrap gap-5 border-t border-slate-800 pt-4 text-xs text-slate-400">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
                    Slack Bus
                  </span>

                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-blue-400" />
                    PV Bus
                  </span>

                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-purple-400" />
                    PQ Bus
                  </span>
                </div>
              </section>

              {/* ENGINE STATUS */}
              <section className="grid gap-4 md:grid-cols-2">

                <div className="flex items-center gap-4 rounded-2xl border border-slate-800 bg-[#101827] p-5">
                  <ShieldCheck
                    className="text-emerald-400"
                    size={28}
                  />

                  <div>
                    <h4 className="font-semibold text-white">
                      Power System Engine
                    </h4>
                    <p className="mt-1 text-xs text-slate-500">
                      Newton-Raphson and fault analysis modules implemented
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 rounded-2xl border border-slate-800 bg-[#101827] p-5">
                  <BrainCircuit
                    className="text-purple-400"
                    size={28}
                  />

                  <div>
                    <h4 className="font-semibold text-white">
                      AI Classification Engine
                    </h4>
                    <p className="mt-1 text-xs text-slate-500">
                      Random Forest model connected to FastAPI
                    </p>
                  </div>
                </div>

              </section>
            </>
          )}
          
          {/* FOOTER */}
          <footer className="border-t border-slate-800 pt-5 text-center text-xs text-slate-600">
            GRIDGUARD AI · POWER GRID INTELLIGENCE PLATFORM · DEMONSTRATION
          </footer>

        </div>
      </main>
    </div>
  );
}

export default App;
