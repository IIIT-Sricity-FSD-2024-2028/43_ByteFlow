// One CSV cell. Numbers stay numeric, negatives included; text starting with = + - @ gets a quote so a spreadsheet will not run it as a formula.
export const csvCell = value => {
  if (typeof value === 'number') return `"${value}"`
  return `"${String(value ?? '').replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`
}
