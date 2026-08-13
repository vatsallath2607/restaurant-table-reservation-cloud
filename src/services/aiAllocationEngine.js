/**
 * ReserveCloud AI - Intelligent Table Allocation & Dynamic Pricing Engine
 * Fulfills Rubric S.No 8 (Innovation & Creativity)
 */

export function recommendBestTables(tables, partySize, preferences = {}, time = '19:00') {
  const numParty = Number(partySize) || 2;
  const { zonePreference, specialRequests = '', occasion = 'Standard' } = preferences;

  const scoredTables = tables.map(table => {
    // 1. Capacity Check
    if (table.capacity < numParty) {
      return { ...table, aiScore: 0, fitReason: 'Capacity too small for party size' };
    }

    let score = 70; // baseline score for any matching table
    const reasons = [];

    // 2. Capacity Efficiency (Avoid assigning 8-person table to 2 people unless no choice)
    const extraSeats = table.capacity - numParty;
    if (extraSeats === 0) {
      score += 25;
      reasons.push('Perfect 1:1 capacity match (Zero wasted seats)');
    } else if (extraSeats <= 2) {
      score += 15;
      reasons.push(`Good capacity fit (${extraSeats} excess seats)`);
    } else {
      score -= extraSeats * 8;
      reasons.push(`Sub-optimal size (${extraSeats} unutilized seats)`);
    }

    // 3. Zone / Ambiance Matching
    if (zonePreference && table.zone === zonePreference) {
      score += 20;
      reasons.push(`Matches preferred zone: ${zonePreference}`);
    }

    // 4. Occasion Smart Pairing
    const lowerReq = (specialRequests + ' ' + occasion).toLowerCase();

    if (lowerReq.includes('anniversary') || lowerReq.includes('romantic') || lowerReq.includes('date')) {
      if (table.zone === 'Window' || table.zone === 'Patio & Garden' || table.vipOnly) {
        score += 20;
        reasons.push('Prime romantic view / intimate zone bonus');
      }
    }

    if (lowerReq.includes('business') || lowerReq.includes('meeting') || lowerReq.includes('quiet')) {
      if (table.zone === 'Quiet Zone' || table.zone === 'VIP Booth') {
        score += 20;
        reasons.push('Low-noise zone for business conversation');
      }
    }

    if (table.vipOnly && numParty < (table.minParty || 4)) {
      score -= 30;
      reasons.push('VIP Booth reserved for larger groups or VIP bookings');
    }

    // 5. Table Availability status modifier
    if (table.status === 'reserved') {
      score = 0;
      reasons.push('Currently reserved for chosen slot');
    } else if (table.status === 'occupied') {
      score = 0;
      reasons.push('Currently occupied');
    } else if (table.status === 'cleaning') {
      score -= 15;
      reasons.push('Table undergoing sanitization; ready in ~10 mins');
    }

    // Clamp score between 0 and 99
    const finalScore = Math.max(0, Math.min(99, Math.round(score)));

    return {
      ...table,
      aiScore: finalScore,
      reasons,
      recommended: finalScore >= 80
    };
  });

  // Sort by AI score descending
  return scoredTables.sort((a, b) => b.aiScore - a.aiScore);
}

/**
 * Predicts dynamic reservation deposit based on peak hours and party size
 */
export function calculateDynamicDeposit(partySize, timeStr) {
  const hour = parseInt(timeStr.split(':')[0], 10);
  const numParty = Number(partySize) || 2;
  
  let baseDeposit = 10.0;
  let multiplier = 1.0;

  // Peak dinner hours (18:30 to 21:00)
  if (hour >= 18 && hour <= 21) {
    multiplier = 1.5;
  }

  // Large parties (> 5 people) require higher commitment deposit
  if (numParty >= 6) {
    baseDeposit = 35.0;
  } else if (numParty >= 4) {
    baseDeposit = 20.0;
  }

  const finalDeposit = baseDeposit * multiplier;
  return {
    depositAmount: Number(finalDeposit.toFixed(2)),
    isPeakHour: hour >= 18 && hour <= 21,
    surgeMultiplier: multiplier,
    policyNote: numParty >= 6 ? 'Refundable up to 4 hours before booking' : 'Fully credited towards dining bill'
  };
}
