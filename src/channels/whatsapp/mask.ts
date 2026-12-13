/** Phone numbers never go into logs in full: only the last two digits. */
export function maskPhone(phone: string): string {
  const d = phone.replace(/\D/g, '')
  return d.length <= 2 ? '••' : `${'•'.repeat(Math.min(d.length - 2, 8))}${d.slice(-2)}`
}
