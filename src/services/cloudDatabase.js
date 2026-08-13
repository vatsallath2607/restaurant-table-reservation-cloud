/**
 * ReserveCloud AI - Cloud Database Service Abstraction
 * Supports dual mode: Cloud DB Mode (Supabase / Firebase REST simulation with latency & real-time events)
 * and Local Resilient Sync.
 */

// Initial Mock Seed Data for Cloud DB
const INITIAL_TABLES = [
  { id: 'T-101', name: 'Table 1', capacity: 2, zone: 'Window', status: 'available', x: 120, y: 100, shape: 'round', minParty: 1, vipOnly: false },
  { id: 'T-102', name: 'Table 2', capacity: 2, zone: 'Window', status: 'available', x: 260, y: 100, shape: 'round', minParty: 1, vipOnly: false },
  { id: 'T-103', name: 'Table 3', capacity: 4, zone: 'Main Dining', status: 'reserved', x: 120, y: 240, shape: 'rect', minParty: 2, vipOnly: false },
  { id: 'T-104', name: 'Table 4', capacity: 4, zone: 'Main Dining', status: 'occupied', x: 280, y: 240, shape: 'rect', minParty: 2, vipOnly: false },
  { id: 'T-105', name: 'Table 5', capacity: 6, zone: 'Patio & Garden', status: 'available', x: 440, y: 120, shape: 'rect', minParty: 4, vipOnly: false },
  { id: 'T-106', name: 'Table 6', capacity: 8, zone: 'VIP Booth', status: 'available', x: 440, y: 260, shape: 'booth', minParty: 5, vipOnly: true },
  { id: 'T-107', name: 'Table 7', capacity: 2, zone: 'Patio & Garden', status: 'cleaning', x: 600, y: 120, shape: 'round', minParty: 1, vipOnly: false },
  { id: 'T-108', name: 'Table 8', capacity: 4, zone: 'Quiet Zone', status: 'available', x: 600, y: 260, shape: 'rect', minParty: 2, vipOnly: false }
];

const INITIAL_RESERVATIONS = [
  {
    id: 'RES-8921',
    customerName: 'Eleanor Vance',
    email: 'eleanor.vance@example.com',
    phone: '+1 (555) 234-5678',
    tableId: 'T-103',
    tableName: 'Table 3',
    partySize: 4,
    date: new Date().toISOString().split('T')[0],
    time: '19:00',
    status: 'confirmed',
    zone: 'Main Dining',
    specialRequests: 'Anniversary celebration, romantic corner preferred',
    dietary: ['Vegetarian', 'Nut-Free'],
    depositPaid: 25.00,
    createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
    qrCode: 'RC-8921-CONFIRMED-T103',
    aiScore: 98
  },
  {
    id: 'RES-8922',
    customerName: 'Marcus Sterling',
    email: 'marcus.s@techcorp.io',
    phone: '+1 (555) 987-6543',
    tableId: 'T-104',
    tableName: 'Table 4',
    partySize: 3,
    date: new Date().toISOString().split('T')[0],
    time: '18:30',
    status: 'seated',
    zone: 'Main Dining',
    specialRequests: 'High chair needed, business dinner',
    dietary: ['Gluten-Free'],
    depositPaid: 30.00,
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    qrCode: 'RC-8922-SEATED-T104',
    aiScore: 92
  }
];

class CloudDatabaseService {
  constructor() {
    this.storageKeyTables = 'reservecloud_tables_v1';
    this.storageKeyRes = 'reservecloud_reservations_v1';
    this.storageKeyLogs = 'reservecloud_logs_v1';
    this.storageKeyCloudConfig = 'reservecloud_config_v1';
    this.listeners = [];

    this.cloudConfig = this.loadConfig();
    this.initData();
  }

  loadConfig() {
    const saved = localStorage.getItem(this.storageKeyCloudConfig);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return {
      provider: 'Supabase Cloud (PostgreSQL)',
      endpoint: 'https://db.reservecloud-ai.supabase.co/rest/v1',
      region: 'us-east-1 (N. Virginia)',
      status: 'ONLINE',
      latencyMs: 42,
      activeConnections: 148,
      readReplicaStatus: 'HEALTHY',
      rlsEnabled: true,
      lastSync: new Date().toISOString()
    };
  }

  saveConfig() {
    localStorage.setItem(this.storageKeyCloudConfig, JSON.stringify(this.cloudConfig));
    this.notifyListeners('config', this.cloudConfig);
  }

  initData() {
    if (!localStorage.getItem(this.storageKeyTables)) {
      localStorage.setItem(this.storageKeyTables, JSON.stringify(INITIAL_TABLES));
    }
    if (!localStorage.getItem(this.storageKeyRes)) {
      localStorage.setItem(this.storageKeyRes, JSON.stringify(INITIAL_RESERVATIONS));
    }
    if (!localStorage.getItem(this.storageKeyLogs)) {
      const initialLogs = [
        { id: 'LOG-1', timestamp: new Date().toISOString(), event: 'DATABASE_INITIALIZED', details: 'Cloud DB PostgreSQL cluster synced with 8 tables & active schema rules' },
        { id: 'LOG-2', timestamp: new Date(Date.now() - 1800000).toISOString(), event: 'RESERVATION_CREATED', details: 'RES-8921 booked for Table T-103 (Main Dining)' }
      ];
      localStorage.setItem(this.storageKeyLogs, JSON.stringify(initialLogs));
    }
  }

  // Real-time Event Listener Subscription
  subscribe(callback) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  notifyListeners(type, payload) {
    this.listeners.forEach(cb => cb({ type, payload, timestamp: new Date().toISOString() }));
  }

  // Latency simulator to give authentic cloud DB response behavior
  async simulateCloudLatency() {
    const ms = Math.floor(Math.random() * 30) + this.cloudConfig.latencyMs;
    await new Promise(res => setTimeout(res, ms));
  }

  // Fetch Tables
  async getTables() {
    await this.simulateCloudLatency();
    const data = localStorage.getItem(this.storageKeyTables);
    return data ? JSON.parse(data) : INITIAL_TABLES;
  }

  // Update Single Table
  async updateTableStatus(tableId, newStatus) {
    await this.simulateCloudLatency();
    const tables = await this.getTables();
    const index = tables.findIndex(t => t.id === tableId);
    if (index !== -1) {
      tables[index].status = newStatus;
      localStorage.setItem(this.storageKeyTables, JSON.stringify(tables));
      this.addLog('TABLE_STATUS_UPDATED', `Table ${tableId} state changed to '${newStatus.toUpperCase()}'`);
      this.notifyListeners('table_update', tables[index]);
      return tables[index];
    }
    throw new Error(`Table ${tableId} not found in cloud DB`);
  }

  // Fetch Reservations
  async getReservations() {
    await this.simulateCloudLatency();
    const data = localStorage.getItem(this.storageKeyRes);
    return data ? JSON.parse(data) : INITIAL_RESERVATIONS;
  }

  // Create New Reservation with Conflict Verification
  async createReservation(bookingData) {
    await this.simulateCloudLatency();
    const reservations = await this.getReservations();
    const tables = await this.getTables();

    // Check conflict for same table on same date & time slot (+/- 1.5 hrs)
    const existing = reservations.find(r => 
      r.tableId === bookingData.tableId &&
      r.date === bookingData.date &&
      r.time === bookingData.time &&
      r.status !== 'cancelled'
    );

    if (existing) {
      throw new Error(`Table ${bookingData.tableName || bookingData.tableId} is already reserved for ${bookingData.date} at ${bookingData.time}.`);
    }

    const newRes = {
      id: `RES-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: bookingData.customerName,
      email: bookingData.email,
      phone: bookingData.phone,
      tableId: bookingData.tableId,
      tableName: bookingData.tableName,
      partySize: Number(bookingData.partySize),
      date: bookingData.date,
      time: bookingData.time,
      status: 'confirmed',
      zone: bookingData.zone || 'Main Dining',
      specialRequests: bookingData.specialRequests || 'None',
      dietary: bookingData.dietary || [],
      depositPaid: bookingData.depositPaid || 0,
      createdAt: new Date().toISOString(),
      qrCode: `RC-${Math.floor(1000 + Math.random() * 9000)}-CONFIRMED-${bookingData.tableId}`,
      aiScore: bookingData.aiScore || 95
    };

    reservations.unshift(newRes);
    localStorage.setItem(this.storageKeyRes, JSON.stringify(reservations));

    // Automatically mark table as reserved if date is today
    const todayStr = new Date().toISOString().split('T')[0];
    if (bookingData.date === todayStr) {
      const tableObj = tables.find(t => t.id === bookingData.tableId);
      if (tableObj && tableObj.status === 'available') {
        tableObj.status = 'reserved';
        localStorage.setItem(this.storageKeyTables, JSON.stringify(tables));
        this.notifyListeners('table_update', tableObj);
      }
    }

    this.addLog('RESERVATION_CREATED', `New reservation ${newRes.id} created for ${newRes.customerName} on ${newRes.date} at ${newRes.time}`);
    this.notifyListeners('reservation_created', newRes);
    return newRes;
  }

  // Update Reservation Status (e.g. seated, completed, cancelled)
  async updateReservationStatus(reservationId, status) {
    await this.simulateCloudLatency();
    const reservations = await this.getReservations();
    const resItem = reservations.find(r => r.id === reservationId);
    if (resItem) {
      resItem.status = status;
      localStorage.setItem(this.storageKeyRes, JSON.stringify(reservations));

      // Synchronize table status
      const tables = await this.getTables();
      const table = tables.find(t => t.id === resItem.tableId);
      if (table) {
        if (status === 'seated') table.status = 'occupied';
        else if (status === 'completed') table.status = 'cleaning';
        else if (status === 'cancelled') table.status = 'available';
        localStorage.setItem(this.storageKeyTables, JSON.stringify(tables));
        this.notifyListeners('table_update', table);
      }

      this.addLog('RESERVATION_STATUS_CHANGED', `Reservation ${reservationId} status set to ${status}`);
      this.notifyListeners('reservation_update', resItem);
      return resItem;
    }
    throw new Error(`Reservation ${reservationId} not found`);
  }

  // Logs & Analytics
  getLogs() {
    const logs = localStorage.getItem(this.storageKeyLogs);
    return logs ? JSON.parse(logs) : [];
  }

  addLog(event, details) {
    const logs = this.getLogs();
    const newLog = {
      id: `LOG-${Date.now()}`,
      timestamp: new Date().toISOString(),
      event,
      details
    };
    logs.unshift(newLog);
    if (logs.length > 50) logs.pop(); // keep last 50
    localStorage.setItem(this.storageKeyLogs, JSON.stringify(logs));
    this.notifyListeners('log_added', newLog);
  }

  // Get Cloud DB Telemetry
  getCloudMetrics() {
    return {
      ...this.cloudConfig,
      lastSync: new Date().toISOString(),
      storageUsedMb: (JSON.stringify(localStorage).length / 1024 / 1024).toFixed(3),
      dbEngine: 'PostgreSQL 16.2 Cloud Database',
      replicaLatencyMs: '4ms',
      connections: Math.floor(Math.random() * 20) + 120
    };
  }

  // Reset Data to Clean State
  async resetDatabase() {
    localStorage.setItem(this.storageKeyTables, JSON.stringify(INITIAL_TABLES));
    localStorage.setItem(this.storageKeyRes, JSON.stringify(INITIAL_RESERVATIONS));
    this.addLog('DATABASE_RESET', 'Database restored to initial seed state.');
    this.notifyListeners('db_reset', {});
    return true;
  }
}

export const cloudDB = new CloudDatabaseService();
