export default function LoadError({ children, onRetry }) {
  return (
    <div className="alert alert-warning" role="alert">
      {children}{' '}
      <button type="button" className="btn btn-outline-primary btn-sm" onClick={onRetry}>
        다시 시도
      </button>
    </div>
  )
}
