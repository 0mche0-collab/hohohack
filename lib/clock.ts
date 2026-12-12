// "Today" comes from FIXED_TODAY (YYYY-MM-DD) so the seed's dates keep their meaning. Unset means the real date.

export function today(): string {
  return process.env.FIXED_TODAY || new Date().toISOString().slice(0, 10);
}

// A timestamp for records: today's date with the real time of day, so records still sort in the order they were made.
export function now(): string {
  const real = new Date().toISOString();
  return `${today()}${real.slice(10)}`;
}
