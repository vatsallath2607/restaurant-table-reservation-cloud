import React, { useState, useEffect } from 'react';
import { ShieldCheck, Users, Clock, CheckCircle2, XCircle, AlertCircle, RefreshCw, Plus, DollarSign, Activity, Sparkles, Filter } from 'lucide-react';
import FloorPlanVisualizer from '../FloorPlan/FloorPlanVisualizer';
import { cloudDB } from '../../services/cloudDatabase';

export default function ManagerDashboard() {
  const [tables, setTables] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState('floor'); // 'floor', 'reservations', 'analytics'
  const [filterStatus, setFilterStatus] = useState('all');

  // Walk-in Form State
  const [showWalkinModal, setShowWalkinModal] = useState(false);
  const [walkinName, setWalkinName] = useState('');
  const [walkinParty, setWalkinParty] = useState(2);
  const [walkinTableId, setWalkinTableId] = useState('');

  useEffect(() => {
    loadAllData();
    const unsubscribe = cloudDB.subscribe(() => {
      loadAllData();
    });
    return () => unsubscribe();
  }, []);

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [tData, rData] = await Promise.all([
        cloudDB.getTables(),
        cloudDB.getReservations()
      ]);
      setTables(tData);
      setReservations(rData);
      setLogs(cloudDB.getLogs());

      // Auto pick first available table for walkin modal default
      const free = tData.find(t => t.status === 'available');
      if (free && !walkinTableId) setWalkinTableId(free.id);
    } catch (err) {
      console.error('Error fetching manager data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateTableState = async (tableId, newStatus) => {
    try {
      await cloudDB.updateTableStatus(tableId, newStatus);
      loadAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleUpdateReservationStatus = async (resId, newStatus) => {
    try {
      await cloudDB.updateReservationStatus(resId, newStatus);
      loadAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCreateWalkin = async (e) => {
    e.preventDefault();
    if (!walkinTableId) {
      alert('Please select an available table.');
      return;
    }
    const targetTable = tables.find(t => t.id === walkinTableId);

    try {
      const walkinRes = await cloudDB.createReservation({
        customerName: walkinName || 'Walk-in Guest',
        email: 'walkin@restaurant.local',
        phone: 'N/A',
        tableId: walkinTableId,
        tableName: targetTable.name,
        partySize: walkinParty,
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        zone: targetTable.zone,
        specialRequests: 'Express Walk-in',
        depositPaid: 0
      });

      // Immediately set seated
      await cloudDB.updateReservationStatus(walkinRes.id, 'seated');
      setShowWalkinModal(false);
      setWalkinName('');
      loadAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  // Analytics Math
  const totalCapacity = tables.reduce((acc, t) => acc + t.capacity, 0);
  const occupiedCapacity = tables.filter(t => t.status === 'occupied' || t.status === 'reserved')
    .reduce((acc, t) => acc + t.capacity, 0);
  const occupancyPercentage = totalCapacity > 0 ? Math.round((occupiedCapacity / totalCapacity) * 100) : 0;

  const filteredReservations = reservations.filter(r => {
    if (filterStatus === 'all') return true;
    return r.status === filterStatus;
  });

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16">
      
      {/* Top Banner & KPI Stat Cards */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-heading text-2xl font-bold text-white">Hostess & Floor Command Center</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-semibold border border-emerald-500/30">
              Live Cloud State
            </span>
          </div>
          <p className="text-xs text-slate-400">Manage floor seating, seated guests, walk-in arrivals, and table turn rates.</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowWalkinModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20 transition"
          >
            <Plus className="h-4 w-4" />
            <span>Fast Walk-In Seating</span>
          </button>

          <button
            onClick={loadAllData}
            className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 transition"
            title="Refresh Cloud DB"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPI Metrics Dashboard Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Floor Occupancy</span>
            <Users className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-heading text-2xl font-bold text-white">{occupancyPercentage}%</span>
            <span className="text-xs text-slate-400">({occupiedCapacity}/{totalCapacity} seats)</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${occupancyPercentage}%` }}></div>
          </div>
        </div>

        <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Active Reservations</span>
            <Clock className="h-4 w-4 text-sky-400" />
          </div>
          <div className="font-heading text-2xl font-bold text-white">
            {reservations.filter(r => r.status === 'confirmed').length}
          </div>
          <p className="text-[11px] text-slate-400">Confirmed & awaiting arrival</p>
        </div>

        <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Avg Table Turn Time</span>
            <Activity className="h-4 w-4 text-amber-400" />
          </div>
          <div className="font-heading text-2xl font-bold text-white">54 mins</div>
          <p className="text-[11px] text-emerald-400">⚡ 12% faster than target turn rate</p>
        </div>

        <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Est. RevPASH</span>
            <DollarSign className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="font-heading text-2xl font-bold text-white">$18.45</div>
          <p className="text-[11px] text-slate-400">Revenue per Available Seat Hour</p>
        </div>

      </div>

      {/* Manager Tab Controls */}
      <div className="flex items-center border-b border-slate-800 gap-6">
        <button
          onClick={() => setActiveSubTab('floor')}
          className={`pb-3 text-sm font-semibold border-b-2 transition ${
            activeSubTab === 'floor'
              ? 'border-emerald-400 text-emerald-400'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          Live Floor Control
        </button>

        <button
          onClick={() => setActiveSubTab('reservations')}
          className={`pb-3 text-sm font-semibold border-b-2 transition ${
            activeSubTab === 'reservations'
              ? 'border-emerald-400 text-emerald-400'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          Bookings Stream ({reservations.length})
        </button>

        <button
          onClick={() => setActiveSubTab('analytics')}
          className={`pb-3 text-sm font-semibold border-b-2 transition ${
            activeSubTab === 'analytics'
              ? 'border-emerald-400 text-emerald-400'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          Cloud DB Audit Logs
        </button>
      </div>

      {/* SUB-TAB 1: Live Interactive Floor Control */}
      {activeSubTab === 'floor' && (
        <div className="space-y-6">
          <FloorPlanVisualizer
            tables={tables}
            isManagerMode={true}
            onManagerTableAction={handleUpdateTableState}
          />
        </div>
      )}

      {/* SUB-TAB 2: Reservations Management Stream */}
      {activeSubTab === 'reservations' && (
        <div className="glass-panel rounded-2xl p-6 space-y-6 border border-slate-800">
          
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h3 className="font-heading text-lg font-bold text-white">Live Reservations Feed</h3>
            
            {/* Status Filter Buttons */}
            <div className="flex items-center gap-2 text-xs">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              {['all', 'confirmed', 'seated', 'completed', 'cancelled'].map(st => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1 rounded-lg capitalize transition border ${
                    filterStatus === st
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-semibold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filteredReservations.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No reservations matching filter '{filterStatus}'.</p>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {filteredReservations.map(res => (
                <div key={res.id} className="py-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-emerald-400">{res.id}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded uppercase font-semibold border ${
                        res.status === 'confirmed' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                        res.status === 'seated' ? 'bg-sky-500/10 text-sky-400 border-sky-500/30' :
                        res.status === 'completed' ? 'bg-slate-800 text-slate-400 border-slate-700' :
                        'bg-rose-500/10 text-rose-400 border-rose-500/30'
                      }`}>
                        {res.status}
                      </span>
                    </div>

                    <h4 className="font-semibold text-white text-sm">{res.customerName} <span className="text-xs font-normal text-slate-400">({res.email})</span></h4>
                    <p className="text-xs text-slate-400">
                      Table: <strong className="text-slate-200">{res.tableName} ({res.zone})</strong> • Party of <strong className="text-slate-200">{res.partySize}</strong> • {res.date} at {res.time}
                    </p>
                    {res.specialRequests && res.specialRequests !== 'None' && (
                      <p className="text-xs text-amber-300/90 italic">Note: {res.specialRequests}</p>
                    )}
                  </div>

                  {/* Actions Bar */}
                  <div className="flex items-center gap-2">
                    {res.status === 'confirmed' && (
                      <button
                        onClick={() => handleUpdateReservationStatus(res.id, 'seated')}
                        className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-xs font-semibold border border-sky-500/40 transition"
                      >
                        Seat Guest
                      </button>
                    )}
                    {res.status === 'seated' && (
                      <button
                        onClick={() => handleUpdateReservationStatus(res.id, 'completed')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold border border-emerald-500/40 transition"
                      >
                        Complete Meal
                      </button>
                    )}
                    {res.status !== 'cancelled' && res.status !== 'completed' && (
                      <button
                        onClick={() => handleUpdateReservationStatus(res.id, 'cancelled')}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-medium transition"
                      >
                        No-Show / Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

        </div>
      )}

      {/* SUB-TAB 3: Cloud DB Logs */}
      {activeSubTab === 'analytics' && (
        <div className="glass-panel rounded-2xl p-6 space-y-4 border border-slate-800">
          <h3 className="font-heading text-lg font-bold text-white">Cloud DB Event Log Stream</h3>
          <p className="text-xs text-slate-400">PostgreSQL cloud write & table event ledger</p>

          <div className="bg-slate-950 rounded-xl p-4 font-mono text-xs text-slate-300 space-y-2 border border-slate-800 max-h-96 overflow-y-auto">
            {logs.map(log => (
              <div key={log.id} className="flex items-start gap-3 py-1 border-b border-slate-900">
                <span className="text-slate-500 text-[10px] shrink-0">{new Date(log.timestamp).toLocaleTimeString()}</span>
                <span className="text-emerald-400 font-bold shrink-0">[{log.event}]</span>
                <span className="text-slate-300">{log.details}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Fast Walk-In Modal */}
      {showWalkinModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-panel-glow rounded-3xl p-6 max-w-md w-full border border-emerald-500/40 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-heading text-lg font-bold text-white">Express Walk-in Seating</h3>
              <button onClick={() => setShowWalkinModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleCreateWalkin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Guest Name (Optional)</label>
                <input
                  type="text"
                  placeholder="Walk-in Guest"
                  value={walkinName}
                  onChange={(e) => setWalkinName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Party Size</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={walkinParty}
                  onChange={(e) => setWalkinParty(parseInt(e.target.value) || 1)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Assign Available Table</label>
                <select
                  value={walkinTableId}
                  onChange={(e) => setWalkinTableId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:border-emerald-500 focus:outline-none"
                >
                  {tables.filter(t => t.status === 'available').map(t => (
                    <option key={t.id} value={t.id}>{t.name} ({t.zone}) - Seats {t.capacity}</option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20 transition"
              >
                Seat Walk-in Immediately
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
