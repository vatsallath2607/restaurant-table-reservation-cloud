import { describe, it, expect, beforeEach } from 'vitest';
import { recommendBestTables, calculateDynamicDeposit } from '../services/aiAllocationEngine';
import { cloudDB } from '../services/cloudDatabase';

describe('ReserveCloud AI - Automated Test Suite', () => {

  beforeEach(async () => {
    await cloudDB.resetDatabase();
  });

  describe('1. AI Table Allocation Engine Tests', () => {
    const sampleTables = [
      { id: 'T1', name: 'Table 1', capacity: 2, zone: 'Window', status: 'available' },
      { id: 'T2', name: 'Table 2', capacity: 4, zone: 'Main Dining', status: 'available' },
      { id: 'T3', name: 'Table 3', capacity: 8, zone: 'VIP Booth', status: 'available', vipOnly: true, minParty: 6 }
    ];

    it('should assign highest score to perfect 1:1 capacity match in requested zone', () => {
      const recs = recommendBestTables(sampleTables, 2, { zonePreference: 'Window' });
      expect(recs[0].id).toBe('T1');
      expect(recs[0].aiScore).toBeGreaterThanOrEqual(90);
    });

    it('should penalize assigning large 8-person table to 2 guests', () => {
      const recs = recommendBestTables(sampleTables, 2);
      const t3Score = recs.find(t => t.id === 'T3').aiScore;
      const t1Score = recs.find(t => t.id === 'T1').aiScore;
      expect(t1Score).toBeGreaterThan(t3Score);
    });
  });

  describe('2. Dynamic Peak Hour Deposit Pricing Tests', () => {
    it('should apply 1.5x surge deposit during peak dinner hours (19:00)', () => {
      const result = calculateDynamicDeposit(2, '19:00');
      expect(result.isPeakHour).toBe(true);
      expect(result.surgeMultiplier).toBe(1.5);
      expect(result.depositAmount).toBe(15.00); // 10 * 1.5
    });

    it('should charge base deposit during non-peak lunch hours (13:00)', () => {
      const result = calculateDynamicDeposit(2, '13:00');
      expect(result.isPeakHour).toBe(false);
      expect(result.depositAmount).toBe(10.00);
    });
  });

  describe('3. Cloud Database CRUD & Conflict Prevention Tests', () => {
    it('should successfully create a reservation in Cloud DB', async () => {
      const newRes = await cloudDB.createReservation({
        customerName: 'Test User',
        email: 'test@example.com',
        phone: '+1 555-0000',
        tableId: 'T-101',
        partySize: 2,
        date: '2026-09-01',
        time: '19:00',
        depositPaid: 15.00
      });

      expect(newRes.id).toBeDefined();
      expect(newRes.customerName).toBe('Test User');
      
      const allRes = await cloudDB.getReservations();
      expect(allRes.some(r => r.id === newRes.id)).toBe(true);
    });

    it('should throw an error on double-booking the same table at the exact same date & time slot', async () => {
      await cloudDB.createReservation({
        customerName: 'Guest 1',
        email: 'guest1@example.com',
        phone: '123',
        tableId: 'T-101',
        partySize: 2,
        date: '2026-09-01',
        time: '20:00'
      });

      await expect(
        cloudDB.createReservation({
          customerName: 'Guest 2',
          email: 'guest2@example.com',
          phone: '456',
          tableId: 'T-101',
          partySize: 2,
          date: '2026-09-01',
          time: '20:00'
        })
      ).rejects.toThrow(/already reserved/i);
    });
  });

});
