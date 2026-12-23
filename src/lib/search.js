export function searchPosts(posts, query) {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return posts.flatMap((post) => {
    const fields = [post.text, post.body, post.title, post.tag, post.category].filter(Boolean)
    if (![post.title, post.tag, post.category, post.text, post.body].filter(Boolean).join(' ').toLowerCase().includes(q)) return []
    const field = fields.find((value) => value.toLowerCase().includes(q))
    if (!field) return [{ post, snippet: '' }]
    const index = field.toLowerCase().indexOf(q)
    const start = Math.max(0, index - 50)
    const end = Math.min(field.length, index + q.length + 50)
    const snippet = `${start ? '…' : ''}${field.slice(start, end).replace(/\s+/g, ' ').trim()}${end < field.length ? '…' : ''}`
    return [{ post, snippet }]
  })
}
