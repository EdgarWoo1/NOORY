import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import usePostList from '../lib/usePostList'
import LoadError from '../components/LoadError'
import { useSeo } from '../lib/seo'
import PageHeader from '../components/PageHeader'
import PostCard from '../components/PostCard'
import { searchPosts } from '../lib/search'

export default function Search() {
  useSeo({ title: '검색', description: '누리일주의 여행기와 독후감을 검색하세요.' })
  const { posts: all, counts, loading, errors, retry } = usePostList()
  const [searchParams, setSearchParams] = useSearchParams()
  const urlQuery = searchParams.get('q') || ''
  const [query, setQuery] = useState(urlQuery)
  const composing = useRef(false)
  useEffect(() => {
    if (!composing.current) setQuery(urlQuery)
  }, [urlQuery])
  const updateUrl = (value) => {
    const params = new URLSearchParams(searchParams)
    if (value) params.set('q', value)
    else params.delete('q')
    setSearchParams(params, { replace: true })
  }
  const results = useMemo(() => searchPosts(all, query), [all, query])

  return (
    <>
      <PageHeader title="검색" crumb="검색" />
      <div className="container-fluid py-5">
        <div className="container py-5">
          <div className="row justify-content-center mb-5">
            <div className="col-lg-8">
              <div className="input-group">
                <input
                  type="search"
                  aria-label="글 검색"
                  className="form-control border-primary"
                  style={{ padding: 25 }}
                  placeholder="제목, 내용, 태그로 검색하세요…"
                  value={query}
                  onCompositionStart={() => { composing.current = true }}
                  onCompositionEnd={(e) => {
                    composing.current = false
                    setQuery(e.currentTarget.value)
                    updateUrl(e.currentTarget.value)
                  }}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    if (!composing.current) updateUrl(e.target.value)
                  }}
                  autoFocus
                />
                <div className="input-group-append">
                  <span className="btn btn-primary px-4">
                    <i className="fa fa-search"></i>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {errors.posts && <LoadError onRetry={retry}>새 글을 불러오지 못했어요. 기존 글만 검색하고 있어요.</LoadError>}
          {errors.counts && <LoadError onRetry={retry}>댓글 수를 불러오지 못했어요.</LoadError>}
          {loading ? (
            <p className="text-center text-muted">불러오는 중…</p>
          ) : !query.trim() ? (
            <p className="text-center text-muted">검색어를 입력해 보세요.</p>
          ) : results.length === 0 ? (
            <p className="text-center text-muted">
              '{query}'에 해당하는 글을 찾지 못했어요.
            </p>
          ) : (
            <>
              <p className="text-center text-muted mb-4">
                {results.length}개의 글을 찾았어요.
              </p>
              <div className="row pb-3">
                {results.map(({ post, snippet }) => (
                  <div key={post.slug} className="col-lg-4 col-md-6 mb-4 pb-2">
                    <PostCard post={post} count={counts ? counts[post.slug] || 0 : null} snippet={snippet} query={query} />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  )
}
