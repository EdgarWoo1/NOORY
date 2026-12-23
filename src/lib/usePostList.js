import { useEffect, useState } from 'react'
import { listAll } from './postsApi'
import { getCommentCounts } from './commentsApi'
import { staticPosts, sortPosts } from '../data/posts'

export default function usePostList() {
  const [posts, setPosts] = useState([])
  const [counts, setCounts] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errors, setErrors] = useState({})
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.allSettled([listAll(), getCommentCounts()]).then(([postsResult, countsResult]) => {
      if (!active) return
      setPosts(postsResult.status === 'fulfilled' ? postsResult.value : sortPosts([...staticPosts]))
      setCounts(countsResult.status === 'fulfilled' ? countsResult.value : null)
      setErrors({ posts: postsResult.status === 'rejected', counts: countsResult.status === 'rejected' })
      setLoading(false)
    })
    return () => { active = false }
  }, [attempt])

  return { posts, counts, loading, errors, retry: () => setAttempt((n) => n + 1) }
}
