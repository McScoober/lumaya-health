import { Link } from 'react-router-dom'
import { recordPilotMetric } from '../lib/pilotMetrics.js'

export default function ActivityLink({ tool, state, ...props }) {
  const metricId = tool === 'wind-down' ? 'wind_down' : tool
  return (
    <Link {...props} state={{ ...state, fromActivityLink: true }} to={`/learn/tools/${tool}`}
      onClick={() => { void recordPilotMetric(`tool_${metricId}_opened`) }} />
  )
}
