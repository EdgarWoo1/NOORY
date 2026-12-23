export default function LoadError({ children, onRetry }) {
  return (
    <div className="load-error" role="alert">
      <div className="load-error-message">
        <span className="load-error-icon" aria-hidden="true">!</span>
        <span>{children}</span>
      </div>
      <button type="button" className="load-error-retry" onClick={onRetry}>
        다시 시도
      </button>
    </div>
  )
}
