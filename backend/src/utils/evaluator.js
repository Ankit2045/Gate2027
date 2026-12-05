/**
 * Evaluates user answers against official GATE CS keys for MCQ, MSQ, and NAT.
 * Never fabricates correctness when official key is NOT_AVAILABLE or UNVERIFIED.
 */
function normalizeChoiceSet(raw) {
  if (!raw) return '';
  const parts = String(raw)
    .toUpperCase()
    .split(/[;,\s]+/)
    .map((s) => s.trim())
    .filter((s) => /^[A-D]$/.test(s));
  return Array.from(new Set(parts)).sort().join(';');
}

function evaluateResponse({ questionType, marks, negativeMarks, correctAnswer, answerStatus, selectedAnswer }) {
  const cleanSelected = selectedAnswer === null || selectedAnswer === undefined ? '' : String(selectedAnswer).trim();

  if (answerStatus !== 'VERIFIED_OFFICIAL' || !correctAnswer || correctAnswer === 'NOT_AVAILABLE' || correctAnswer === 'UNVERIFIED') {
    return {
      evaluable: false,
      isCorrect: null,
      marksAwarded: 0,
      negativeDeducted: 0,
    };
  }

  const keyStr = String(correctAnswer).trim();

  if (keyStr.toUpperCase() === 'MTA') {
    return {
      evaluable: true,
      isCorrect: true,
      marksAwarded: Number(marks),
      negativeDeducted: 0,
    };
  }

  if (!cleanSelected) {
    return {
      evaluable: true,
      isCorrect: null,
      marksAwarded: 0,
      negativeDeducted: 0,
    };
  }

  if (questionType === 'MCQ') {
    const validChoices = keyStr
      .split(/\s+OR\s+/i)
      .map((c) => c.trim().toUpperCase())
      .filter((c) => /^[A-D]$/.test(c));
    const userChoice = cleanSelected.toUpperCase();
    const isCorrect = validChoices.includes(userChoice);
    const neg = Number(negativeMarks || 0);
    return {
      evaluable: true,
      isCorrect,
      marksAwarded: isCorrect ? Number(marks) : -neg,
      negativeDeducted: isCorrect ? 0 : neg,
    };
  }

  if (questionType === 'MSQ') {
    const validSets = keyStr
      .split(/\s+OR\s+/i)
      .map((part) => normalizeChoiceSet(part))
      .filter(Boolean);
    const userSet = normalizeChoiceSet(cleanSelected);
    const isCorrect = Boolean(userSet) && validSets.includes(userSet);
    return {
      evaluable: true,
      isCorrect,
      marksAwarded: isCorrect ? Number(marks) : 0,
      negativeDeducted: 0,
    };
  }

  if (questionType === 'NAT') {
    const numVal = Number(cleanSelected);
    if (Number.isNaN(numVal)) {
      return {
        evaluable: true,
        isCorrect: false,
        marksAwarded: 0,
        negativeDeducted: 0,
      };
    }
    const ranges = keyStr.split(/\s+OR\s+/i);
    let isCorrect = false;
    for (const r of ranges) {
      const m = r.trim().match(/^(-?\d+(?:\.\d+)?)\s*(?:to|:)\s*(-?\d+(?:\.\d+)?)$/i);
      if (m) {
        const low = parseFloat(m[1]);
        const high = parseFloat(m[2]);
        if (numVal >= low - 1e-6 && numVal <= high + 1e-6) {
          isCorrect = true;
          break;
        }
      } else {
        const single = parseFloat(r.trim());
        if (!Number.isNaN(single) && Math.abs(numVal - single) <= 1e-6) {
          isCorrect = true;
          break;
        }
      }
    }
    return {
      evaluable: true,
      isCorrect,
      marksAwarded: isCorrect ? Number(marks) : 0,
      negativeDeducted: 0,
    };
  }

  return { evaluable: false, isCorrect: null, marksAwarded: 0, negativeDeducted: 0 };
}

module.exports = { evaluateResponse, normalizeChoiceSet };
