import { Flame, TriangleAlert } from 'lucide-react'
import { Panel, Sparkline, time } from '../components/ui'

export function Warnings({ events, gasHistory = [], gasLimit = 400 }) {
  const alerts = events.filter((e) => e.level !== 'info')
  const latestGas = gasHistory.length > 0 ? gasHistory[gasHistory.length - 1] : 0
  const chartData = gasHistory.length >= 2 ? gasHistory : [0, latestGas]
  const isOverLimit = latestGas > gasLimit

  return (
    <div className="grid-2">
      <Panel title="Gas level" icon={Flame}>
        <div className="gas-readout">
          <strong className={isOverLimit ? 'text-critical' : ''}>
            {Math.round(latestGas)} ppm
          </strong>
          <span>Limit: {gasLimit} ppm</span>
        </div>

        <Sparkline data={chartData} limit={gasLimit} max={700} height={110} />
      </Panel>

      <Panel title="Alert history" icon={TriangleAlert}>
        {alerts.length === 0 ? (
          <p className="empty">
            No warnings so far. Alerts will appear here as they happen.
          </p>
        ) : (
          <ul className="feed">
            {alerts.map((e) => (
              <li key={e.id} className={e.level}>
                <time>{time(e.time)}</time>
                {e.message}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}