import copy
import json
import unittest
from pathlib import Path

from scripts.validate_quotes import validate


def block(body, page=None, memo=None):
    return '<div style="border-left: 4px solid red"><p>' + body + '</p>' + (f'<p>{memo}</p>' if memo else '') + (f'<p>p. {page}</p>' if page else '') + '</div>'


class ValidationTests(unittest.TestCase):
    def setUp(self):
        self.baseline = json.loads(Path('src/data/posts.json').read_text())
        self.old = next(p for p in self.baseline if p['title'] == '[독후감] 참을 수 없는 존재의 가벼움')
        self.posts = copy.deepcopy(self.baseline)
        self.post = next(p for p in self.posts if p['title'] == self.old['title'])
        self.request = {'title': self.old['title'], 'quotes': [{'body': '새 문장 & 다음 줄', 'page': 42, 'memo': '(메모)'}, {'body': '페이지 없음'}]}
        self.post['bodyHtml'] += block('새 문장 &amp; 다음<br>줄', 42, '(메모)') + block('페이지 없음')
        self.post['text'] += ' 새 문장 & 다음 줄 p. 42 페이지 없음'

    def test_real_baseline_and_html_entities(self):
        self.assertEqual(validate(self.posts, self.baseline, self.request), [])
        self.post['text'] = self.old['text'] + ' 새 문장 & 다음 줄 (메모) p. 42 페이지 없음'
        self.assertEqual(validate(self.posts, self.baseline, self.request), [])

    def test_missing_wrong_page_duplicate_and_title(self):
        for change in ('missing', 'page', 'duplicate', 'title'):
            with self.subTest(change=change):
                posts = copy.deepcopy(self.posts)
                post = next(p for p in posts if p['title'] == self.old['title'])
                if change == 'missing': post['text'] = self.old['text']
                if change == 'page': post['bodyHtml'] = post['bodyHtml'].replace('p. 42', 'p. 43')
                if change == 'duplicate': post['bodyHtml'] += block('페이지 없음')
                if change == 'title': post['title'] += ' 오류'
                self.assertTrue(validate(posts, self.baseline, self.request))

    def test_existing_quote_duplicate(self):
        request = {'title': self.old['title'], 'quotes': [{'body': '미학적 이상인 \'키치\' 예수는 먹고 마시지만 절대 똥은 싸지 않는다. \'사비나\'는 자신의 적을 키치라고 생각했으나 자신의 존재 깊숙한 곳에 키치를 품고 살았음. 그것은 평화롭고 조화로운 가정의 모습'}]}
        body = request['quotes'][0]['body']
        self.post['bodyHtml'] = self.old['bodyHtml'] + block(body)
        self.post['text'] = self.old['text'] + ' ' + body
        self.assertTrue(any('중복' in e for e in validate(self.posts, self.baseline, request)))

    def test_new_post(self):
        request = {'title': '[독후감] 새 책', 'quotes': [{'body': '문장', 'page': 7}]}
        post = {'title': request['title'], 'slug': 'new', 'bodyHtml': '<h4>새 책</h4>' + block('문장', 7), 'text': '새 책 문장 p. 7'}
        self.assertEqual(validate(self.posts + [post], self.baseline, request), [])
        post['bodyHtml'] = post['bodyHtml'].replace('새 책', '다른 책')
        self.assertTrue(validate(self.posts + [post], self.baseline, request))

    def test_existing_content_must_remain(self):
        self.post['text'] = '변경됨'
        self.assertTrue(validate(self.posts, self.baseline, self.request))


if __name__ == '__main__':
    unittest.main()
