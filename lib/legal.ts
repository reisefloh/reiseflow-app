export interface Operator {
  name: string;
  address: string[];
  email: string;
  complete: boolean;
}

/** Operator details come from the server .env so personal data stays out of the repository. */
export function getOperator(): Operator {
  const name = process.env.IMPRESSUM_NAME?.trim() ?? "";
  const address = (process.env.IMPRESSUM_ADDRESS ?? "").split("|").map((line) => line.trim()).filter(Boolean);
  const email = process.env.IMPRESSUM_EMAIL?.trim() ?? "";
  return { name, address, email, complete: Boolean(name && address.length && email) };
}
