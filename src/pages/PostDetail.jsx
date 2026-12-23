import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { getBySlug, deletePost, listByCategory } from '../lib/postsApi'
import { pinFeatured, perPageOf } from '../lib/postOrder'
import { useAuth } from '../auth'
import { useSeo } from '../lib/seo'
import PageHeader from '../components/PageHeader'
import Comments from '../components/Comments'
import LoadError from '../components/LoadError'
import { staticPosts, sortPosts } from '../data/posts'

const CATEGORY_PATH = { 여행기: '/travel', 에세이: '/essay', 독후감: '/diary' }

export default function PostDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthed } = useAuth()

  // 목록 카드에서 들어온 경우 그 목록 URL(?page=3 포함)로 돌아간다.
  // 직접 링크로 들어왔거나 다른 경로에서 왔으면 카테고리 목록 첫 페이지로.
  const listUrl = (category) => {
    const from = location.state?.from
    if (typeof from === 'string' && /^\/(diary|travel|essay|search)?(\?|$)/.test(from)) return from
    return CATEGORY_PATH[category] || '/diary'
  }

  const [post, setPost] = useState(null)
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [neighborError, setNeighborError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const retry = () => setAttempt((n) => n + 1)

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError(false)
    getBySlug(slug).catch(() => {
      if (active) setLoadError(true)
      return staticPosts.find((p) => p.slug === slug) || null
    }).then((p) => {
      if (!active) return
      setPost(p)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [slug, attempt])

  // 이전/다음 글: 목록과 같은 순서(상단·하단 고정 포함)에서 앞뒤 글을 찾는다.
  const [neighbors, setNeighbors] = useState({ prev: null, next: null, index: -1 })
  useEffect(() => {
    if (!post) return
    let active = true
    setNeighbors({ prev: null, next: null, index: -1 })
    setNeighborError(false)
    listByCategory(post.category).catch(() => {
      if (active) setNeighborError(true)
      return sortPosts(staticPosts.filter((p) => p.category === post.category))
    }).then((list) => {
      if (!active) return
      const ordered = pinFeatured(list, post.category)
      const i = ordered.findIndex((p) => p.slug === post.slug)
      if (i < 0) return
      setNeighbors({ prev: ordered[i - 1] || null, next: ordered[i + 1] || null, index: i })
    })
    return () => {
      active = false
    }
  }, [post, attempt])

  // 앞뒤 글로 넘어가도 '← 목록으로'가 그 글이 있는 목록 페이지로 돌아가게 한다.
  const neighborFrom = (n) => {
    const from = location.state?.from
    const base =
      typeof from === 'string' && /^\/(diary|travel|essay)?(\?|$)/.test(from)
        ? from.split('?')[0]
        : CATEGORY_PATH[post.category] || '/diary'
    const page = Math.floor(n / perPageOf(post.category)) + 1
    return page > 1 ? `${base}?page=${page}` : base
  }

  useSeo({
    title: post?.title,
    description: (post?.text || post?.body || '').slice(0, 160),
    image: post?.thumb,
    type: 'article',
  })

  async function handleDelete() {
    if (!window.confirm('이 글을 정말 삭제할까요? 되돌릴 수 없어요.')) return
    setDeleting(true)
    try {
      await deletePost(slug)
      navigate(listUrl(post.category))
    } catch (err) {
      window.alert('삭제에 실패했어요: ' + err.message)
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="container py-5 text-center" style={{ minHeight: 400 }}>
        <p className="py-5 text-muted">불러오는 중…</p>
      </div>
    )
  }

  if (!post) {
    return (
      <div className="container py-5 text-center" style={{ minHeight: 400 }}>
        {loadError ? <LoadError onRetry={retry}>글을 불러오지 못했어요.</LoadError> : <h1 className="py-4">글을 찾을 수 없어요</h1>}
        <Link to="/" className="btn btn-primary">
          홈으로
        </Link>
      </div>
    )
  }

  const isDb = post.source === 'db'
  const showCover = (post.category === '독후감' || post.category === '에세이') && post.thumb

  return (
    <>
      <PageHeader title={post.category} crumb={post.category} compact />
      {/* 아래쪽 여백은 푸터의 mt-5가 맡으므로 여기서는 두지 않는다(목록으로 ↔ 푸터 간격이 과했음). */}
      <div className="container-fluid post-detail-padding pb-0">
        <div className="container post-detail-padding pb-3">
          <div className="row justify-content-center">
            <div className="col-lg-9 post-column">
              {(loadError || neighborError) && <LoadError onRetry={retry}>새 글을 불러오지 못했어요. 기존 글만 표시하고 있어요.</LoadError>}
              {/* 메타 */}
              <div className="d-flex mb-3">
                <span className="text-primary text-uppercase">Admin</span>
                <span className="text-primary px-2">|</span>
                <span className="text-primary text-uppercase">
                  {post.tag || post.category}
                </span>
                {post.dateLabel && (
                  <>
                    <span className="text-primary px-2">|</span>
                    <span className="text-muted">{post.dateLabel}</span>
                  </>
                )}
              </div>

              <h2 className="mb-4">{post.title}</h2>

              {/* 책 표지(독후감·에세이) */}
              {showCover && (
                <div className="text-center mb-4">
                  <img
                    key={post.slug}
                    src={post.thumb}
                    alt=""
                    onError={(e) => { e.currentTarget.hidden = true }}
                    style={{ maxWidth: 300, width: '100%', height: 'auto' }}
                  />
                </div>
              )}

              {/* 본문 */}
              <div className="bg-white post-body">
                {isDb ? (
                  (post.body || '').split(/\n\s*\n/).map((para, i) => (
                    <p key={i} style={{ whiteSpace: 'pre-wrap' }}>
                      {para}
                    </p>
                  ))
                ) : (
                  <div dangerouslySetInnerHTML={{ __html: post.bodyHtml }} />
                )}
              </div>

              {/* 관리자: 수정/삭제 (DB 글만) */}
              {isAuthed && isDb && (
                <div className="mt-4 d-flex" style={{ gap: 10 }}>
                  <Link
                    to={`/write/${encodeURIComponent(post.slug)}/edit`}
                    className="btn btn-outline-primary"
                  >
                    ✏️ 수정
                  </Link>
                  <button
                    type="button"
                    className="btn btn-outline-danger"
                    onClick={handleDelete}
                    disabled={deleting}
                  >
                    🗑 {deleting ? '삭제 중…' : '삭제'}
                  </button>
                </div>
              )}

              {/* 이전/다음 글 */}
              {(neighbors.prev || neighbors.next) && (
                <nav className="post-nav" aria-label="이전/다음 글">
                  {neighbors.prev ? (
                    <Link
                      className="post-nav-item"
                      to={`/post/${encodeURIComponent(neighbors.prev.slug)}`}
                      state={{ from: neighborFrom(neighbors.index - 1) }}
                    >
                      <small>← 이전 글</small>
                      <span>{neighbors.prev.title}</span>
                    </Link>
                  ) : (
                    <span className="post-nav-item post-nav-empty" />
                  )}
                  {neighbors.next ? (
                    <Link
                      className="post-nav-item text-right"
                      to={`/post/${encodeURIComponent(neighbors.next.slug)}`}
                      state={{ from: neighborFrom(neighbors.index + 1) }}
                    >
                      <small>다음 글 →</small>
                      <span>{neighbors.next.title}</span>
                    </Link>
                  ) : (
                    <span className="post-nav-item post-nav-empty" />
                  )}
                </nav>
              )}

              {/* 댓글 */}
              <Comments postSlug={post.slug} />

              <div className="mt-3">
                <Link
                  to={listUrl(post.category)}
                  className="btn btn-link pl-0"
                >
                  ← 목록으로
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
