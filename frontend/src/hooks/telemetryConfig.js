export const API =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_ESP32_URL ||
  'http://localhost:5000'

export const GAS_LIMIT = 400
export const STOP_DISTANCE = 20

export const STATE_COPY = {
  following: 'Following the line',
  obstacle: 'Stopped, waiting for the path to clear',
  alert: 'Stopped, safety alert active',
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

export const deriveState = ({ gas, flame, distance }) => {
  const numericGas = typeof gas === 'number' ? gas : 0
  if (numericGas > GAS_LIMIT || Boolean(flame)) return 'alert'
  if (typeof distance === 'number' && distance < STOP_DISTANCE) return 'obstacle'
  return 'following'
}

export async function fetchRobotStatus() {
  const res = await fetch(`${API}/api/status`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export async function fetchGasHistory(limit = 30) {
  const res = await fetch(`${API}/api/telemetry/history?limit=${limit}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}