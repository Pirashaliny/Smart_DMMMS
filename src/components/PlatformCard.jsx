/**
 * Shows a social platform with its connection status and a toggle button.
 */
export default function PlatformCard({
  platform,
  label,
  icon,
  color,
  status,       // 'connected' | 'disconnected' | 'expired' | null
  onConnect,
  onDisconnect,
  loading,
}) {
  const isConnected = status === 'connected'
  const isExpired   = status === 'expired'

  return (
    <div className="card flex items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <div
          className="h-12 w-12 rounded-xl flex items-center justify-center text-2xl"
          style={{ backgroundColor: `${color}18` }}
        >
          {icon}
        </div>
        <div>
          <p className="font-semibold text-gray-800">{label}</p>
          <span className={
            isConnected ? 'badge-success' :
            isExpired   ? 'badge-warning' :
            'badge-gray'
          }>
            {isConnected ? 'Connected' : isExpired ? 'Token Expired' : 'Not Connected'}
          </span>
        </div>
      </div>

      <div>
        {isConnected ? (
          <button
            onClick={onDisconnect}
            disabled={loading}
            className="btn-secondary text-sm"
          >
            Disconnect
          </button>
        ) : (
          <button
            onClick={onConnect}
            disabled={loading}
            className="btn-primary text-sm"
          >
            {isExpired ? 'Reconnect' : 'Connect'}
          </button>
        )}
      </div>
    </div>
  )
}
