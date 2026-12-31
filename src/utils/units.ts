// Round before splitting feet/inches so 11.96 in never prints as 0' 12.0".
export const toImperial = (inches: number, precision = 1) => {
  if (inches === Infinity) return "∞";
  if (!Number.isFinite(inches) || inches < 0) return "—";
  const factor = 10 ** precision;
  const rounded = Math.round(inches * factor) / factor;
  const feet = Math.floor(rounded / 12);
  const remainingInches = rounded - feet * 12;
  return `${feet}' ${remainingInches.toFixed(precision)}"`;
};

export const toMetric = (inches: number, precision = 1) => {
  if (inches === Infinity) return "∞";
  if (!Number.isFinite(inches) || inches < 0) return "—";
  const cm = inches * 2.54;
  return cm >= 100 ? `${(cm / 100).toFixed(Math.max(precision, 2))} m` : `${cm.toFixed(precision)} cm`;
};
