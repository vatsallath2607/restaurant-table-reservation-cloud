import React from 'react';
import { Users, Sparkles, CheckCircle2, AlertCircle, Clock, ShieldAlert } from 'lucide-react';

export default function FloorPlanVisualizer({
  tables = [],
  selectedTableId,
  onSelectTable,
  aiRecommendations = [],
  isManagerMode = false,
  onManagerTableAction
}) {
  // Map AI scores to table IDs for quick lookup
  const aiMap = {};
  aiRecommendations.forEach(rec => {
    aiMap[rec.id] = rec;
  });

  const getStatusColor = (status) => {
    switch (status) {
      case 'available':
        return {
          bg: 'bg-emerald-950/80 hover:bg-emerald-900/90 border-emerald-500/50 text-emerald-300',
          badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          glow: 'shadow-emerald-500/10'
        };
      case 'reserved':
        return {
          bg: 'bg-sky-950/80 hover:bg-sky-900/90 border-sky-500/50 text-sky-300',
          badge: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
          glow: 'shadow-sky-500/10'
        };
      case 'occupied':
        return {
          bg: 'bg-rose-950/80 hover:bg-rose-900/90 border-rose-500/50 text-rose-300',
          badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
          glow: 'shadow-rose-500/10'
        };
      case 'cleaning':
        return {
          bg: 'bg-amber-950/80 hover:bg-amber-900/90 border-amber-500/50 text-amber-300',
          badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
          glow: 'shadow-amber-500/10'
        };
      default:
        return {
          bg: 'bg-slate-800 border-slate-700 text-slate-300',
          badge: 'bg-slate-700 text-slate-300',
          glow: ''
        };
    }
  };

  return (
    <div className="relative w-full rounded-2xl bg-slate-900/80 border border-slate-800 p-4 lg:p-6 overflow-hidden shadow-2xl">
      {/* Legend & Floor Plan Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-800">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <span>Interactive Floor Plan</span>
            <span className="text-xs font-normal text-slate-400">Live Cloud Sync</span>
          </h3>
          <p className="text-xs text-slate-400">Click on any available table to inspect or book</p>
        </div>

        {/* Status Legend */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-medium">
            <span className="h-2 w-2 rounded-full bg-emerald-400"></span>
            <span>Available</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-400 font-medium">
            <span className="h-2 w-2 rounded-full bg-sky-400"></span>
            <span>Reserved</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 font-medium">
            <span className="h-2 w-2 rounded-full bg-rose-400"></span>
            <span>Occupied</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 font-medium">
            <span className="h-2 w-2 rounded-full bg-amber-400"></span>
            <span>Sanitizing</span>
          </div>
        </div>
      </div>

      {/* Zone Canvas Layout */}
      <div className="relative min-h-[420px] w-full rounded-xl bg-slate-950/90 border border-slate-800/80 p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Render Tables grouped by Zone */}
        {['Window', 'Main Dining', 'Patio & Garden', 'Quiet Zone', 'VIP Booth'].map(zoneName => {
          const zoneTables = tables.filter(t => t.zone === zoneName || (zoneName === 'Quiet Zone' && t.zone === 'Quiet Zone'));
          if (zoneTables.length === 0) return null;

          return (
            <div key={zoneName} className="rounded-xl border border-slate-800/60 bg-slate-900/40 p-3 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-slate-800/60 pb-2">
                <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">{zoneName}</span>
                <span className="text-[10px] text-slate-500 font-mono">{zoneTables.length} Tables</span>
              </div>

              <div className="flex flex-col gap-3">
                {zoneTables.map(table => {
                  const colors = getStatusColor(table.status);
                  const isSelected = selectedTableId === table.id;
                  const aiData = aiMap[table.id];

                  return (
                    <div
                      key={table.id}
                      onClick={() => onSelectTable && onSelectTable(table)}
                      className={`relative cursor-pointer rounded-xl p-3 border transition-all duration-200 ${colors.bg} ${
                        isSelected
                          ? 'ring-2 ring-emerald-400 border-emerald-400 scale-[1.02] shadow-lg shadow-emerald-500/20'
                          : 'hover:scale-[1.01]'
                      }`}
                    >
                      {/* AI Recommendation Badge */}
                      {aiData && aiData.aiScore >= 80 && table.status === 'available' && (
                        <div className="absolute -top-2 -right-2 flex items-center gap-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold text-[10px] px-2 py-0.5 rounded-full shadow-md">
                          <Sparkles className="h-3 w-3" />
                          <span>AI Match {aiData.aiScore}%</span>
                        </div>
                      )}

                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-heading font-bold text-sm text-white">{table.name}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded border uppercase font-medium ${colors.badge}`}>
                            {table.status}
                          </span>
                        </div>
                        
                        <div className="flex items-center gap-1 text-xs text-slate-400">
                          <Users className="h-3.5 w-3.5" />
                          <span className="font-semibold text-slate-200">{table.capacity}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="text-[11px] text-slate-400">Shape: <strong className="text-slate-300 capitalize">{table.shape}</strong></span>
                        {table.vipOnly && (
                          <span className="text-[10px] text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">VIP</span>
                        )}
                      </div>

                      {/* AI Fit Reasons */}
                      {aiData && aiData.reasons && aiData.reasons.length > 0 && table.status === 'available' && (
                        <div className="mt-2 pt-2 border-t border-slate-800/80 text-[10px] text-emerald-400/90 font-medium">
                          ✓ {aiData.reasons[0]}
                        </div>
                      )}

                      {/* Hostess / Manager Quick Status Switcher */}
                      {isManagerMode && (
                        <div className="mt-3 pt-2 border-t border-slate-800 flex items-center justify-between gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => onManagerTableAction(table.id, 'available')}
                            className="px-2 py-1 text-[10px] bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/40 rounded"
                          >
                            Set Free
                          </button>
                          <button
                            onClick={() => onManagerTableAction(table.id, 'occupied')}
                            className="px-2 py-1 text-[10px] bg-rose-500/20 text-rose-300 hover:bg-rose-500/40 rounded"
                          >
                            Seat
                          </button>
                          <button
                            onClick={() => onManagerTableAction(table.id, 'cleaning')}
                            className="px-2 py-1 text-[10px] bg-amber-500/20 text-amber-300 hover:bg-amber-500/40 rounded"
                          >
                            Clean
                          </button>
                        </div>
                      )}

                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

      </div>
    </div>
  );
}
