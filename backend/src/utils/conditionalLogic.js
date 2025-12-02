function shouldShowQuestion(rules, answersSoFar) {
  if (!rules) return true;
  const { logic, conditions } = rules;
  if (!conditions || conditions.length === 0) return true;

  const evalCondition = (cond) => {
    const left = answersSoFar?.[cond.questionKey];
    const right = cond.value;

    switch (cond.operator) {
      case 'equals':
        return left === right;
      case 'notEquals':
        return left !== right;
      case 'contains':
        if (Array.isArray(left)) {
          return left.includes(right);
        }
        if (typeof left === 'string' && typeof right === 'string') {
          return left.toLowerCase().includes(right.toLowerCase());
        }
        return false;
      default:
        return false;
    }
  };

  const results = conditions.map((c) => {
    try {
      return evalCondition(c);
    } catch (e) {
      return false;
    }
  });

  if (logic === 'AND') {
    return results.every(Boolean);
  }
  if (logic === 'OR') {
    return results.some(Boolean);
  }
  return true;
}

module.exports = {
  shouldShowQuestion,
};


