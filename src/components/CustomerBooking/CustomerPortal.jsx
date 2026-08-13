import React, { useState, useEffect } from 'react';
import { Calendar, Clock, Users, Sparkles, CheckCircle2, QrCode, ArrowRight, ArrowLeft, ShieldCheck, Heart, UtensilsCrossed, AlertTriangle } from 'lucide-react';
import FloorPlanVisualizer from '../FloorPlan/FloorPlanVisualizer';
import { cloudDB } from '../../services/cloudDatabase';
import { recommendBestTables, calculateDynamicDeposit } from '../../services/aiAllocationEngine';

export default function CustomerPortal({ onBookingCreated }) {
  const [step, setStep] = useState(1);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Form State
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('19:00');
  const [partySize, setPartySize] = useState(2);
  const [zonePreference, setZonePreference] = useState('Main Dining');
  const [occasion, setOccasion] = useState('Standard');
  const [specialRequests, setSpecialRequests] = useState('');
  const [selectedDietary, setSelectedDietary] = useState([]);

  // Customer Contact State
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  // Selected Table & AI Recommendation state
  const [selectedTable, setSelectedTable] = useState(null);
  const [aiRecommendations, setAiRecommendations] = useState([]);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  // Search existing reservation state
  const [searchQuery, setSearchQuery] = useState('');
  const [foundReservations, setFoundReservations] = useState(null);

  useEffect(() => {
    loadTables();
  }, []);

  const loadTables = async () => {
    setLoading(true);
    try {
      const data = await cloudDB.getTables();
      setTables(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Run AI allocation whenever party size, zone, or occasion changes
  useEffect(() => {
    if (tables.length > 0) {
      const recs = recommendBestTables(tables, partySize, {
        zonePreference,
        specialRequests,
        occasion
      }, time);
      setAiRecommendations(recs);

      // Default select the top recommended available table if current is null or invalid
      const topMatch = recs.find(r => r.status === 'available');
      if (topMatch && (!selectedTable || selectedTable.capacity < partySize)) {
        setSelectedTable(topMatch);
      }
    }
  }, [tables, partySize, zonePreference, occasion, specialRequests, time]);

  const handleDietaryToggle = (item) => {
    if (selectedDietary.includes(item)) {
      setSelectedDietary(selectedDietary.filter(i => i !== item));
    } else {
      setSelectedDietary([...selectedDietary, item]);
    }
  };

  const depositDetails = calculateDynamicDeposit(partySize, time);

  const handleSubmitBooking = async (e) => {
    e.preventDefault();
    if (!selectedTable) {
      setError('Please select a table from the floor plan.');
      return;
    }
    if (!customerName || !email || !phone) {
      setError('Please fill in all contact details.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const rec = aiRecommendations.find(r => r.id === selectedTable.id);
      const newBooking = await cloudDB.createReservation({
        customerName,
        email,
        phone,
        tableId: selectedTable.id,
        tableName: selectedTable.name,
        partySize,
        date,
        time,
        zone: selectedTable.zone,
        specialRequests: `${occasion !== 'Standard' ? occasion + ' - ' : ''}${specialRequests}`,
        dietary: selectedDietary,
        depositPaid: depositDetails.depositAmount,
        aiScore: rec ? rec.aiScore : 90
      });

      setConfirmedBooking(newBooking);
      setStep(4);
      if (onBookingCreated) onBookingCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchReservation = async () => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    try {
      const all = await cloudDB.getReservations();
      const matched = all.filter(r => 
        r.id.toLowerCase().includes(searchQuery.toLowerCase()) || 
        r.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.customerName.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFoundReservations(matched);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async (resId) => {
    if (window.confirm(`Are you sure you want to cancel reservation ${resId}?`)) {
      setLoading(true);
      try {
        await cloudDB.updateReservationStatus(resId, 'cancelled');
        await loadTables();
        handleSearchReservation();
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      
      {/* Search / Lookup Banner */}
      <div className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 border border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <UtensilsCrossed className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white">Already have a reservation?</h4>
            <p className="text-xs text-slate-400">Manage, view QR pass, or cancel existing bookings</p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            placeholder="Booking ID or Email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 w-full sm:w-56"
          />
          <button
            onClick={handleSearchReservation}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition"
          >
            Find
          </button>
        </div>
      </div>

      {/* Found Reservations Drawer */}
      {foundReservations && (
        <div className="glass-panel-glow rounded-2xl p-6 border border-emerald-500/30 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading font-bold text-white text-lg">Search Results ({foundReservations.length})</h3>
            <button onClick={() => setFoundReservations(null)} className="text-xs text-slate-400 hover:text-white">Close</button>
          </div>

          {foundReservations.length === 0 ? (
            <p className="text-xs text-slate-400">No matching active reservations found.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {foundReservations.map(res => (
                <div key={res.id} className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-emerald-400">{res.id}</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded uppercase font-semibold ${
                      res.status === 'confirmed' ? 'bg-emerald-500/20 text-emerald-400' :
                      res.status === 'seated' ? 'bg-sky-500/20 text-sky-400' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {res.status}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-white">{res.customerName}</p>
                  <p className="text-xs text-slate-400">{res.date} at {res.time} • {res.tableName} ({res.zone})</p>
                  <div className="pt-2 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">Party of {res.partySize}</span>
                    {res.status === 'confirmed' && (
                      <button
                        onClick={() => handleCancelBooking(res.id)}
                        className="text-xs text-rose-400 hover:text-rose-300 font-semibold"
                      >
                        Cancel Reservation
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Progress Steps Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        {[
          { num: 1, title: 'Date & Ambiance' },
          { num: 2, title: 'Interactive Floor Plan' },
          { num: 3, title: 'Guest Details & Deposit' },
          { num: 4, title: 'Pass Issued' }
        ].map((s) => (
          <div key={s.num} className="flex items-center gap-2">
            <div className={`h-8 w-8 rounded-full flex items-center justify-center font-heading font-bold text-xs ${
              step === s.num
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/30'
                : step > s.num
                ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/40'
                : 'bg-slate-900 text-slate-500 border border-slate-800'
            }`}>
              {step > s.num ? '✓' : s.num}
            </div>
            <span className={`hidden md:inline text-xs font-semibold ${step === s.num ? 'text-white' : 'text-slate-500'}`}>
              {s.title}
            </span>
          </div>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: Date, Time & Preferences */}
      {step === 1 && (
        <div className="glass-panel rounded-2xl p-6 lg:p-8 space-y-6">
          <div>
            <h2 className="font-heading text-xl font-bold text-white">Find & Allocate Your Table</h2>
            <p className="text-xs text-slate-400">Our AI smart engine balances guest capacity, atmosphere, and turn efficiency.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Date Picker */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Reservation Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="date"
                  value={date}
                  min={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Time Slot Picker */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Preferred Time</label>
              <div className="relative">
                <Clock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <select
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:border-emerald-500 focus:outline-none"
                >
                  {['12:00', '12:30', '13:00', '13:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'].map(t => (
                    <option key={t} value={t}>{t} {parseInt(t) >= 18 ? '(Dinner)' : '(Lunch)'}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Party Size */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Guests Count</label>
              <div className="relative">
                <Users className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="number"
                  min="1"
                  max="12"
                  value={partySize}
                  onChange={(e) => setPartySize(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:border-emerald-500 focus:outline-none font-semibold"
                />
              </div>
            </div>

          </div>

          {/* Seating Zone & Occasion */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Atmosphere / Zone Preference</label>
              <div className="grid grid-cols-2 gap-2">
                {['Main Dining', 'Window', 'Patio & Garden', 'Quiet Zone', 'VIP Booth'].map(z => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZonePreference(z)}
                    className={`px-3 py-2 rounded-xl text-xs font-medium border transition ${
                      zonePreference === z
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {z}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Special Occasion</label>
              <select
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:border-emerald-500 focus:outline-none mb-4"
              >
                <option value="Standard">Casual Dining</option>
                <option value="Birthday">Birthday Celebration 🎂</option>
                <option value="Anniversary">Romantic Anniversary 🥂</option>
                <option value="Business">Business Dinner 💼</option>
              </select>

              <label className="block text-xs font-semibold text-slate-300 mb-2">Dietary Preferences</label>
              <div className="flex flex-wrap gap-2">
                {['Vegetarian', 'Vegan', 'Gluten-Free', 'Nut-Free', 'Halal'].map(d => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDietaryToggle(d)}
                    className={`px-2.5 py-1 rounded-lg text-xs transition border ${
                      selectedDietary.includes(d)
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-4">
            <button
              onClick={() => setStep(2)}
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/20 transition"
            >
              <span>View Recommended Tables</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

        </div>
      )}

      {/* STEP 2: Floor Plan Table Selection */}
      {step === 2 && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-xl font-bold text-white">Select Your Table</h2>
              <p className="text-xs text-slate-400">AI has scored available tables based on your party of {partySize} and {zonePreference} preference.</p>
            </div>

            <button
              onClick={() => setStep(1)}
              className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Modify Request</span>
            </button>
          </div>

          {/* Interactive Floor Plan Map */}
          <FloorPlanVisualizer
            tables={tables}
            selectedTableId={selectedTable?.id}
            onSelectTable={(table) => {
              if (table.status === 'available') {
                setSelectedTable(table);
              } else {
                setError(`Table ${table.name} is currently ${table.status}. Please select an available table.`);
              }
            }}
            aiRecommendations={aiRecommendations}
          />

          {/* Selected Table Summary & Action */}
          {selectedTable && (
            <div className="glass-panel-glow rounded-2xl p-5 flex flex-col md:flex-row items-center justify-between gap-4 border border-emerald-500/40">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Selected Table</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                    Capacity: {selectedTable.capacity} guests
                  </span>
                </div>
                <h3 className="font-heading text-lg font-bold text-white">{selectedTable.name} • {selectedTable.zone}</h3>
                <p className="text-xs text-slate-400">Shape: {selectedTable.shape} • Deposit: ${depositDetails.depositAmount.toFixed(2)}</p>
              </div>

              <button
                onClick={() => setStep(3)}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/20 transition w-full md:w-auto justify-center"
              >
                <span>Confirm Table & Enter Details</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* STEP 3: Guest Details & Dynamic Deposit */}
      {step === 3 && (
        <form onSubmit={handleSubmitBooking} className="glass-panel rounded-2xl p-6 lg:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <h2 className="font-heading text-xl font-bold text-white">Guest Contact & Payment Commitment</h2>
              <p className="text-xs text-slate-400">Enter reservation recipient contact info</p>
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Change Table
            </button>
          </div>

          {/* Table Summary Box */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
            <div>
              <span className="text-slate-400">Reserved Table:</span>
              <strong className="text-white ml-2">{selectedTable?.name} ({selectedTable?.zone})</strong>
            </div>
            <div>
              <span className="text-slate-400">Date/Time:</span>
              <strong className="text-emerald-400 ml-2">{date} at {time}</strong>
            </div>
            <div>
              <span className="text-slate-400">Guests:</span>
              <strong className="text-white ml-2">{partySize} people</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Full Name *</label>
              <input
                type="text"
                required
                placeholder="Eleanor Vance"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Email Address *</label>
              <input
                type="email"
                required
                placeholder="eleanor@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Phone Number *</label>
              <input
                type="tel"
                required
                placeholder="+1 (555) 000-0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">Special Requests & Notes</label>
            <textarea
              rows="2"
              placeholder="e.g. Quiet corner preferred, romantic seating..."
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Dynamic Peak Surge Deposit Summary */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-950/40 to-teal-950/40 border border-emerald-500/30 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-heading font-bold text-white text-base">Booking Deposit Guarantee: ${depositDetails.depositAmount.toFixed(2)}</span>
                {depositDetails.isPeakHour && (
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-500/30 font-semibold">
                    Peak Dinner Slot
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">{depositDetails.policyNote}</p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="px-8 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-sm shadow-xl shadow-emerald-500/20 transition w-full md:w-auto"
            >
              {loading ? 'Processing Cloud DB...' : `Pay $${depositDetails.depositAmount.toFixed(2)} & Reserve`}
            </button>
          </div>
        </form>
      )}

      {/* STEP 4: Digital QR Reservation Pass */}
      {step === 4 && confirmedBooking && (
        <div className="glass-panel-glow rounded-3xl p-8 max-w-xl mx-auto text-center space-y-6 border border-emerald-500/50">
          <div className="h-16 w-16 rounded-full bg-emerald-500/20 border border-emerald-500 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/30">
            <CheckCircle2 className="h-8 w-8 stroke-[2.5]" />
          </div>

          <div>
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest">Reservation Confirmed</span>
            <h2 className="font-heading text-2xl font-bold text-white mt-1">Pass ID: {confirmedBooking.id}</h2>
            <p className="text-xs text-slate-400 mt-1">A confirmation SMS & Email ticket has been synced to Cloud Database.</p>
          </div>

          {/* QR Code Container */}
          <div className="bg-white p-6 rounded-2xl w-52 h-52 mx-auto flex flex-col items-center justify-center shadow-2xl border-4 border-slate-900">
            <QrCode className="h-36 w-36 text-slate-950" />
            <span className="text-[10px] text-slate-600 font-mono mt-1 font-bold">{confirmedBooking.qrCode}</span>
          </div>

          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 text-xs text-slate-300 space-y-2 text-left">
            <div className="flex justify-between"><span className="text-slate-500">Guest Name:</span> <strong className="text-white">{confirmedBooking.customerName}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">Table & Zone:</span> <strong className="text-emerald-400">{confirmedBooking.tableName} ({confirmedBooking.zone})</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">Date & Time:</span> <strong className="text-white">{confirmedBooking.date} at {confirmedBooking.time}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">Party Size:</span> <strong className="text-white">{confirmedBooking.partySize} guests</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">Deposit Paid:</span> <strong className="text-white">${confirmedBooking.depositPaid.toFixed(2)}</strong></div>
            {confirmedBooking.specialRequests && (
              <div className="flex justify-between"><span className="text-slate-500">Notes:</span> <span className="text-slate-300 italic">{confirmedBooking.specialRequests}</span></div>
            )}
          </div>

          <button
            onClick={() => {
              setStep(1);
              setConfirmedBooking(null);
            }}
            className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs transition"
          >
            Make Another Reservation
          </button>
        </div>
      )}

    </div>
  );
}
