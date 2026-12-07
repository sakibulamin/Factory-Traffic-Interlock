import {
  useCallback,
  useEffect,
  useMemo,
  useState
} from "react";
import type {
  ReactNode
} from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Factory,
  Plus,
  RefreshCw,
  ShieldCheck,
  Zap
} from "lucide-react";
import {
  api
} from "./lib/api";
import type {
  Audit,
  Junction
} from "./types";

const directions = ["NORTH", "SOUTH", "EAST", "WEST"];
const vehicleTypes = ["EMERGENCY", "TRUCK", "FORKLIFT", "EMPLOYEE_VEHICLE"];

export default function App() {
  const [junctions, setJunctions] = useState < Junction[] > ([]);
  const [selectedId, setSelectedId] = useState("");
  const [history, setHistory] = useState < Audit[] > ([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [newName, setNewName] = useState("");
  const [direction, setDirection] = useState("NORTH");
  const [vehicleType, setVehicleType] = useState("TRUCK");
  const [vehicleId, setVehicleId] = useState("VEH-1001");
  const [filter, setFilter] = useState("ALL");
  const [historyFilter, setHistoryFilter] = useState("ALL");
  const selected = useMemo(() => junctions.find(item => item.id === selectedId) ?? junctions[0], [junctions, selectedId]);

  const refresh = useCallback(async () => {
    try {
      const response = await api.get("/junctions");
      const items = response.data.data as Junction[];
      setJunctions(items);
      if (!selectedId && items[0]) setSelectedId(items[0].id);
      setError("");
    } catch {
      setError("Backend is unavailable. Check that the API server is running.");
    } finally {
      setLoading(false);
    }
  }, [selectedId]);
  const loadHistory = useCallback(async () => {
    if (!selectedId) return;
    try {
      const response = await api.get(`/junctions/${selectedId}/history`, {
        params: historyFilter === "ALL" ? {} : {
          eventType: historyFilter
        }
      });
      setHistory(response.data.data);
    } catch {
      /* Main connection banner is shown by refresh. */ }
  }, [selectedId, historyFilter]);
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 2000);
    return () => clearInterval(timer);
  }, [refresh]);
  useEffect(() => {
    loadHistory();
    const timer = setInterval(loadHistory, 3000);
    return () => clearInterval(timer);
  }, [loadHistory]);
  const run = async (action: () => Promise < unknown > , success: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(success);
      await refresh();
      await loadHistory();
    } catch (e: any) {
      setError(e?.response?.data?.message ?? e.message ?? "Action failed");
    } finally {
      setBusy(false);
    }
  };
  const sendTelemetry = (eventType: "VEHICLE_ARRIVED" | "VEHICLE_CLEARED", type = vehicleType, dir = direction, id = vehicleId, seq = Date.now()) => api.post("/telemetry/events", {
    event_id: `evt-${crypto.randomUUID()}`,
    junction_id: selected!.id,
    vehicle_id: id,
    vehicle_type: type,
    direction: dir,
    event_type: eventType,
    sequence_no: seq,
    timestamp: new Date().toISOString()
  });
  const stressTest = async () => {
    if (!selected) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const now = Date.now();
      await Promise.allSettled([
        sendTelemetry("VEHICLE_ARRIVED", "TRUCK", "NORTH", "STRESS-TRUCK", now),
        sendTelemetry("VEHICLE_ARRIVED", "EMERGENCY", "EAST", "STRESS-EMERGENCY", now + 1),
        api.post(`/junctions/${selected.id}/commands`, {
          command: "MANUAL_GREEN_REQUEST",
          direction: "SOUTH",
          expires_in_minutes: 2
        }),
        sendTelemetry("VEHICLE_ARRIVED", "FORKLIFT", "WEST", "STRESS-FORKLIFT", now + 2),
        api.post("/controller/ack", {
          junction_id: selected.id,
          response: "ACK"
        })
      ]);
      setNotice("Stress test requests dispatched. Review the audit log for arbitration results.");
      await refresh();
      await loadHistory();
    } catch (e: any) {
      setError(e?.response?.data?.message ?? "Stress test failed");
    } finally {
      setBusy(false);
    }
  };
  const createJunction = async () => {
    if (!newName.trim()) return;
    await run(async () => {
      const response = await api.post("/junctions", {
        name: newName
      });
      setSelectedId(response.data.data.id);
      setNewName("");
    }, "New junction created.");
  };
  const queues = selected?.queues ?? [];
  const totalQueue = queues.reduce((sum, item) => sum + item.count, 0);
  const shownHistory = history.filter(item => filter === "ALL" || item.direction === filter);
  if (loading) return <main className="min-h-screen grid place-items-center text-slate-300">Loading operator console…</main>;
  return <main className="min-h-screen p-4 md:p-7 max-w-[1500px] mx-auto">
    <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-7"><div className="flex items-center gap-3"><div className="rounded-xl bg-cyan-400/10 p-3 text-cyan-300"><Factory size={25}/></div><div><p className="text-xs uppercase tracking-[.22em] text-cyan-300">CSI Smart Tech · Industrial IoT</p><h1 className="text-2xl font-bold">Factory Traffic Interlock</h1><p className="text-sm muted">Operator control console</p></div></div><div className="flex gap-2 items-center"><span className="text-xs muted">API polling · 2 sec</span><button className="btn flex gap-2 items-center" onClick={()=>{refresh();loadHistory();}}><RefreshCw size={14}/> Refresh</button></div></header>
    {error&&<div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200 flex gap-2"><AlertTriangle size={18}/>{error}</div>}{notice&&<div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">{notice}</div>}
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
      <Metric label="Active junction" value={selected?.name??"No junction"} icon={<Factory/>}/><Metric label="Vehicles queued" value={String(totalQueue)} icon={<Activity/>}/><Metric label="Operating mode" value={selected?.activeMode??"—"} icon={<ShieldCheck/>}/><Metric label="Controller" value={selected?.controllerStatus??"—"} icon={<Zap/>}/>
    </section>
    <section className="grid grid-cols-1 xl:grid-cols-[1.2fr_.8fr] gap-4 mb-4">
      <div className="panel p-4 md:p-5"><div className="flex flex-wrap justify-between gap-3 mb-5"><div><h2 className="font-semibold">Live intersection</h2><p className="text-xs muted mt-1">Desired signal compared with controller-reported actual signal</p></div><select className="field !w-auto" value={selected?.id??""} onChange={e=>setSelectedId(e.target.value)}>{junctions.map(j=><option key={j.id} value={j.id}>{j.name}</option>)}</select></div>
        <div className="grid grid-cols-[1fr_130px_1fr] grid-rows-[90px_130px_90px] max-w-[650px] mx-auto items-center"><div className="text-center"><Signal direction="NORTH" selected={selected} queues={queues}/></div><div className="col-span-1 row-span-3 row-start-1 col-start-2 relative h-full flex items-center justify-center"><div className="absolute w-full h-14 bg-slate-700/70 border-y border-slate-500/50"/><div className="absolute h-full w-14 bg-slate-700/70 border-x border-slate-500/50"/><div className="z-10 rounded-xl border border-slate-500 bg-slate-950 p-3 text-center"><p className="text-[9px] muted mb-1">DESIRED</p><p className="text-[10px] font-bold">{shortState(selected?.desiredState)}</p><div className="border-t border-slate-700 my-2"/><p className="text-[9px] muted mb-1">ACTUAL</p><p className="text-[10px] font-bold">{shortState(selected?.actualState)}</p></div></div><div className="text-center col-start-3 row-start-2"><Signal direction="EAST" selected={selected} queues={queues}/></div><div className="text-center col-start-1 row-start-2"><Signal direction="WEST" selected={selected} queues={queues}/></div><div className="text-center col-start-2 row-start-3"><Signal direction="SOUTH" selected={selected} queues={queues}/></div></div>
        <div className="flex flex-wrap gap-3 justify-center text-xs muted mt-4"><span><i className="inline-block w-2 h-2 rounded-full bg-emerald-400 mr-1"/> Green phase</span><span><i className="inline-block w-2 h-2 rounded-full bg-amber-400 mr-1"/> Yellow / clearance</span><span><i className="inline-block w-2 h-2 rounded-full bg-rose-400 mr-1"/> Fail-safe / fault</span></div>
      </div>
      <div className="panel p-4 md:p-5"><h2 className="font-semibold mb-1">Queue overview</h2><p className="text-xs muted mb-4">Vehicles waiting by direction and type</p><div className="space-y-3">{directions.map(dir=><div key={dir} className="rounded-lg bg-slate-900/70 p-3"><div className="flex justify-between mb-2"><span className="text-sm font-semibold">{dir}</span><span className="text-sm font-bold">{queues.filter(q=>q.direction===dir).reduce((n,q)=>n+q.count,0)}</span></div><div className="flex flex-wrap gap-2">{vehicleTypes.map(type=>{const count=queues.filter(q=>q.direction===dir&&q.vehicleType===type).reduce((n,q)=>n+q.count,0);return <span key={type} className="text-[10px] rounded-md bg-slate-800 px-2 py-1 text-slate-300">{type.replace("_VEHICLE","")}: {count}</span>})}</div></div>)}</div></div>
    </section>
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
      <div className="panel p-4 md:p-5"><h2 className="font-semibold mb-1">Telemetry simulator</h2><p className="text-xs muted mb-4">Send vehicle arrival and clearance events to the backend</p><div className="grid grid-cols-2 gap-3"><Field label="Vehicle ID"><input className="field" value={vehicleId} onChange={e=>setVehicleId(e.target.value)}/></Field><Field label="Vehicle type"><select className="field" value={vehicleType} onChange={e=>setVehicleType(e.target.value)}>{vehicleTypes.map(t=><option key={t}>{t}</option>)}</select></Field><Field label="Direction"><select className="field" value={direction} onChange={e=>setDirection(e.target.value)}>{directions.map(d=><option key={d}>{d}</option>)}</select></Field><div className="flex items-end gap-2"><button disabled={busy||!selected} className="btn flex-1 bg-cyan-400/10 text-cyan-200" onClick={()=>run(()=>sendTelemetry("VEHICLE_ARRIVED"),"Arrival event submitted.")}><ArrowDownToLine className="inline mr-1" size={14}/> Arrive</button><button disabled={busy||!selected} className="btn flex-1" onClick={()=>run(()=>sendTelemetry("VEHICLE_CLEARED"),"Clearance event submitted.")}><ArrowUpFromLine className="inline mr-1" size={14}/> Clear</button></div></div></div>
      <div className="panel p-4 md:p-5"><h2 className="font-semibold mb-1">Operator control & PLC simulation</h2><p className="text-xs muted mb-4">Manual requests are subject to safety arbitration</p><div className="grid grid-cols-2 gap-3 mb-3"><Field label="Manual green direction"><select className="field" value={direction} onChange={e=>setDirection(e.target.value)}>{directions.map(d=><option key={d}>{d}</option>)}</select></Field><Field label="Controller response"><select id="controller-response" className="field" defaultValue="ACK">{["ACK","NACK","OFFLINE","DELAYED_ACK"].map(t=><option key={t}>{t}</option>)}</select></Field></div><div className="flex flex-wrap gap-2"><button disabled={busy||!selected} className="btn bg-amber-400/10 text-amber-200" onClick={()=>run(()=>api.post(`/junctions/${selected!.id}/commands`,{command:"MANUAL_GREEN_REQUEST",direction,expires_in_minutes:15}),"Manual request submitted.")}>Manual green</button><button disabled={busy||!selected} className="btn" onClick={()=>run(()=>api.post(`/junctions/${selected!.id}/commands`,{command:"RETURN_TO_AUTOMATIC"}),"Automatic mode requested.")}>Return automatic</button><button disabled={busy||!selected} className="btn" onClick={()=>{const response=(document.getElementById("controller-response") as HTMLSelectElement).value;run(()=>api.post("/controller/ack",{junction_id:selected!.id,response,delay_ms:5000}),`Next PLC response: ${response}`)}}>Set PLC response</button></div></div>
    </section>
    <section className="panel p-4 md:p-5 mb-4"><div className="flex flex-wrap items-center justify-between gap-3 mb-3"><div><h2 className="font-semibold">Concurrency stress test</h2><p className="text-xs muted">Dispatch 5 requests close together to inspect race handling and audit order</p></div><button disabled={busy||!selected} className="btn bg-cyan-400 text-slate-950 border-cyan-300" onClick={stressTest}><Zap className="inline mr-1" size={14}/> Run stress test</button></div></section>
    <section className="grid grid-cols-1 lg:grid-cols-[.7fr_1.3fr] gap-4"><div className="panel p-4 md:p-5"><h2 className="font-semibold mb-1">Junction management</h2><p className="text-xs muted mb-4">Add a new intersection without hardcoded junction IDs</p><div className="flex gap-2"><input className="field" placeholder="e.g. Junction B" value={newName} onChange={e=>setNewName(e.target.value)}/><button disabled={busy||!newName.trim()} className="btn bg-cyan-400 text-slate-950" onClick={createJunction}><Plus size={15}/></button></div><div className="text-xs muted mt-4">Registered junctions: {junctions.length}</div></div>
      <div className="panel p-4 md:p-5 min-w-0"><div className="flex flex-wrap justify-between gap-3 mb-4"><div><h2 className="font-semibold">Immutable audit history</h2><p className="text-xs muted">Most recent backend events</p></div><div className="flex gap-2"><select className="field !w-auto" value={filter} onChange={e=>setFilter(e.target.value)}><option value="ALL">All directions</option>{directions.map(d=><option key={d}>{d}</option>)}</select><select className="field !w-auto" value={historyFilter} onChange={e=>setHistoryFilter(e.target.value)}><option value="ALL">All event types</option>{["VEHICLE_ARRIVED","VEHICLE_CLEARED","SIGNAL_TRANSITION","MODE_CHANGED","EMERGENCY_PREEMPTION","CONTROLLER_FAILURE"].map(t=><option key={t}>{t}</option>)}</select></div></div><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="text-slate-400 border-b border-slate-700"><tr><th className="py-2 pr-3">Time</th><th className="py-2 pr-3">Event</th><th className="py-2 pr-3">Direction</th><th className="py-2">Mode</th></tr></thead><tbody>{shownHistory.map(row=><tr key={row.id} className="border-b border-slate-800"><td className="py-2 pr-3 whitespace-nowrap text-slate-400">{new Date(row.createdAt).toLocaleTimeString()}</td><td className="py-2 pr-3">{row.eventType}</td><td className="py-2 pr-3">{row.direction??"—"}</td><td className="py-2">{row.mode??"—"}</td></tr>)}</tbody></table>{shownHistory.length===0&&<p className="text-center muted py-6">No matching audit events.</p>}</div></div></section>
    <footer className="text-center text-xs muted py-6">Safety-first demo simulation · Never connect this prototype to live PLC equipment.</footer>
  </main>
}

function Metric({
  label,
  value,
  icon
}: {
  label: string;value: string;icon: ReactNode
}) {
  return <div className="panel p-4"><div className="flex justify-between text-cyan-300 mb-3"><span className="text-xs muted">{label}</span>{icon}</div><p className="font-bold text-lg truncate">{value}</p></div>
}

function Field({
  label,
  children
}: {
  label: string;children: ReactNode
}) {
  return <label className="block text-xs muted space-y-2">{label}{children}</label>
}

function Signal({
  direction,
  selected,
  queues
}: {
  direction: string;selected ? : Junction;queues: Junction["queues"]
}) {
  const green = selected?.actualState === "NORTH_SOUTH_GREEN" ? (direction === "NORTH" || direction === "SOUTH") : selected?.actualState === "EAST_WEST_GREEN" && (direction === "EAST" || direction === "WEST");
  const count = queues.filter(q => q.direction === direction).reduce((n, q) => n + q.count, 0);
  return <div className="relative z-10 inline-flex flex-col items-center rounded-lg bg-slate-950 border border-slate-700 p-2 min-w-[76px]"><span className="text-[10px] font-bold">{direction}</span><span className={`w-4 h-4 rounded-full my-1 ${green?"bg-emerald-400 shadow-[0_0_12px_#4ade80]":selected?.activePhase==="YELLOW"?"bg-amber-400":"bg-slate-700"}`}/><span className="text-[10px] muted">Q: {count}</span></div>
}

function shortState(state ? : string) {
  return state?.replace("_GREEN", " G").replace("NORTH_SOUTH", "N/S").replace("EAST_WEST", "E/W") ?? "—"
}