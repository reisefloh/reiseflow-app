export const RATES = {
  passengerPerPersonKm: 0.05,
  carPerKm: 0.35,
  twoWheelerPerKm: 0.23,
  allowance: [
    { upToHours: 8, amount: 0 },
    { upToHours: 11, amount: 6 },
    { upToHours: Infinity, amount: 12 },
  ],
  rowsPerPage: 18,
} as const;
