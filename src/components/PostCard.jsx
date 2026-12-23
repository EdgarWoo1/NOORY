import { Link, useLocation } from 'react-router-dom'
import { DEFAULT_THUMB } from '../data/posts'
import { splitMatches } from '../lib/search'

// 날짜(ISO 또는 dateLabel) → { day, ym } 로 분해
function badgeParts(post) {
  let d = post.date ? new Date(post.date) : null
  if ((!d || isNaN(d)) && post.dateLabel) {
    // 'YY.MM.DD' 형태 폴백
    const m = post.dateLabel.match(/(\d{2})\.(\d{1,2})\.(\d{1,2})/)
    if (m) d = new Date(`20${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`)
  }
  if (!d || isNaN(d)) return null
  const p = (n) => String(n).padStart(2, '0')
  return { day: p(d.getDate()), ym: `${d.getFullYear()}.${p(d.getMonth() + 1)}` }
}

function Highlight({ text, query }) {
  return splitMatches(text, query).map((part, index) =>
    part.match ? <mark className="search-highlight" key={index}>{part.text}</mark> : part.text,
  )
}

// 목록/홈에 쓰이는 글 카드 (원본 .blog-item 구조).
export default function PostCard({ post, count = 0, snippet, query = '' }) {
  const to = `/post/${encodeURIComponent(post.slug)}`
  const badge = badgeParts(post)
  // 상세글의 '← 목록으로'가 보고 있던 페이지(?page=3)로 돌아올 수 있게 현재 위치를 넘긴다.
  const location = useLocation()
  const from = `${location.pathname}${location.search}`
  return (
    <div className="blog-item">
      <div className="position-relative">
        <Link to={to} state={{ from }} aria-label={`${post.title} 보기`}>
          <img
            className="img-fluid w-100"
            src={post.thumb || DEFAULT_THUMB}
            alt=""
            style={{ cursor: 'pointer' }}
            onError={(e) => {
              e.currentTarget.src = DEFAULT_THUMB
            }}
          />
        </Link>
        {badge && (
          <div className="blog-date">
            <h6 className="font-weight-bold mb-n1">{badge.day}</h6>
            <small className="text-white text-uppercase">{badge.ym}</small>
          </div>
        )}
        {count !== null && <span className="comment-badge" title={`댓글 ${count}개`}>
          <i className="fa fa-comment mr-1"></i>
          {count}
        </span>}
      </div>
      <div className="bg-white p-4">
        <div className="d-flex mb-2">
          <span className="text-primary text-uppercase">Admin</span>
          <span className="text-primary px-2">|</span>
          <span className="text-primary text-uppercase"><Highlight text={post.tag || post.category} query={query} /></span>
        </div>
        <Link className="h5 m-0 text-decoration-none d-block" to={to} state={{ from }}>
          <Highlight text={post.title} query={query} />
        </Link>
        {snippet && <p className="search-snippet text-muted mt-2 mb-0"><Highlight text={snippet} query={query.trim().replace(/\s+/g, ' ')} /></p>}
      </div>
    </div>
  )
}
