import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { searchPosts, splitMatches } from '../src/lib/search.js'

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


test('highlights every literal case-insensitive match without treating text as HTML', () => {
  assert.deepEqual(splitMatches('Hello hello HELLO', 'hello'), [
    { text: 'Hello', match: true }, { text: ' ', match: false },
    { text: 'hello', match: true }, { text: ' ', match: false },
    { text: 'HELLO', match: true },
  ])
  assert.deepEqual(splitMatches('<img src=x> 여행 여행', '여행').filter((p) => p.match).map((p) => p.text), ['여행', '여행'])
  assert.deepEqual(splitMatches('a.b aXb', '.'), [
    { text: 'a', match: false }, { text: '.', match: true }, { text: 'b aXb', match: false },
  ])
  assert.deepEqual(splitMatches('본문', '  '), [{ text: '본문', match: false }])
})

test('finds highlighted context in both static and DB posts', () => {
  const posts = [{ text: '여행을 떠나 여행을 기록했다.' }, { body: 'Travel and travel again.' }]
  for (const [post, query] of [[posts[0], '여행'], [posts[1], 'TRAVEL']]) {
    const [{ snippet }] = searchPosts([post], query)
    assert.equal(splitMatches(snippet, query).filter((part) => part.match).length, 2)
  }
})


test('does not match across field boundaries', () => {
  const posts = [
    { title: '[체코] 국립 오페라극장', tag: 'Tours & Travel', category: '여행기' },
    { title: 'DB 글', tag: '하루', category: '에세이', body: '첫 문장' },
    { title: '정적 글', category: '독후감', text: '둘째 문장' },
  ]
  assert.deepEqual(searchPosts(posts, '오페라극장 Tours'), [])
  assert.deepEqual(searchPosts(posts, '에세이 첫'), [])
  assert.deepEqual(searchPosts(posts, '독후감 둘째'), [])
  assert.equal(searchPosts(posts, 'TOURS')[0].snippet, 'Tours & Travel')
  assert.equal(searchPosts(posts, '첫 문장')[0].snippet, '첫 문장')
  assert.equal(searchPosts(posts, '둘째 문장')[0].snippet, '둘째 문장')
})
