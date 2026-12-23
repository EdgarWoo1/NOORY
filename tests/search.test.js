import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { searchPosts } from '../src/lib/search.js'

test('finds excerpts in static and DB bodies and preserves matching metadata', () => {
  const posts = [
    { title: '정적 글', text: `${'앞'.repeat(70)} 찾는 문장 ${'뒤'.repeat(70)}` },
    { title: 'DB 글', body: '첫 문단\n\n찾는 문장\n다음 문장' },
    { title: '다른 글', tag: '찾는 문장' },
  ]
  const results = searchPosts(posts, ' 찾는 문장 ')
  assert.equal(results.length, 3)
  assert.match(results[0].snippet, /^….*찾는 문장.*…$/)
  assert.equal(results[1].snippet, '첫 문단 찾는 문장 다음 문장')
  assert.equal(results[2].snippet, '찾는 문장')
  assert.deepEqual(searchPosts(posts, '  '), [])
  assert.deepEqual(searchPosts(posts, '없는 단어'), [])
})

test('matches without case sensitivity', () => {
  assert.equal(searchPosts([{ body: 'Hello WORLD' }], 'world')[0].snippet, 'Hello WORLD')
})
