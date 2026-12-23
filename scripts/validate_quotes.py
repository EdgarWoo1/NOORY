#!/usr/bin/env python3
"""Validate explicitly requested quote additions against a saved posts.json baseline."""
import argparse
import json
import re
import sys
import unicodedata
from html.parser import HTMLParser
from pathlib import Path


def norm(value):
    return ' '.join(unicodedata.normalize('NFC', value).split())


class Blocks(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0
        self.blocks = []
        self.parts = None
        self.part = None
        self.heading = []
        self.in_heading = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'h4':
            self.in_heading = True
        if tag == 'div' and self.parts is None and 'border-left' in attrs.get('style', ''):
            self.parts, self.depth = [], 1
        elif self.parts is not None:
            if tag == 'div':
                self.depth += 1
            elif tag == 'p':
                if self.part is not None:
                    raise ValueError('인용문 안에 중첩된 p')
                self.part = []
            elif tag == 'br' and self.part is not None:
                self.part.append(' ')

    def handle_endtag(self, tag):
        if tag == 'h4':
            self.in_heading = False
        if self.parts is not None:
            if tag == 'p' and self.part is not None:
                self.parts.append(norm(''.join(self.part)))
                self.part = None
            elif tag == 'div':
                self.depth -= 1
                if self.depth == 0:
                    self.blocks.append(self.parts)
                    self.parts = None

    def handle_data(self, data):
        if self.part is not None:
            self.part.append(data)
        if self.in_heading:
            self.heading.append(data)


def parse(html):
    parser = Blocks()
    parser.feed(html)
    parser.close()
    if parser.parts is not None or parser.part is not None:
        raise ValueError('닫히지 않은 인용 블록')
    return parser


def validate(posts, baseline, request):
    errors = []
    def fail(message):
        errors.append(message)
    if not isinstance(request, dict) or not isinstance(request.get('title'), str) or not request['title'].strip() or not isinstance(request.get('quotes'), list) or not request['quotes']:
        raise ValueError('요청에는 title과 비어 있지 않은 quotes 배열이 필요합니다')
    title = norm(request['title'])
    expected = []
    for quote in request['quotes']:
        if not isinstance(quote, dict) or not isinstance(quote.get('body'), str) or not norm(quote['body']) or set(quote) - {'body', 'page', 'memo'}:
            raise ValueError('각 인용문에는 body와 선택적인 page, memo만 필요합니다')
        page, memo = quote.get('page'), quote.get('memo')
        if page is not None and (isinstance(page, bool) or not isinstance(page, int) or page < 1):
            raise ValueError('page는 양의 정수 또는 null이어야 합니다')
        if memo is not None and (not isinstance(memo, str) or not norm(memo)):
            raise ValueError('memo는 비어 있지 않은 문자열이어야 합니다')
        expected.append([norm(quote['body'])] + ([norm(memo)] if memo else []) + ([f'p. {page}'] if page else []))
    matches = [p for p in posts if norm(p['title']) == title]
    old_matches = [p for p in baseline if norm(p['title']) == title]
    if len(matches) != 1 or len(old_matches) > 1:
        return ['요청한 제목이 현재 데이터에서 하나여야 하고 기준 데이터에서도 중복되면 안 됩니다']
    post = matches[0]
    old = old_matches[0] if old_matches else None
    if old and norm(post['slug']) != norm(old['slug']):
        fail('기존 글의 slug가 변경되었습니다')
    if sum(norm(p['slug']) == norm(post['slug']) for p in posts) != 1:
        fail('slug가 중복됩니다')
    if old:
        for key in ('bodyHtml', 'text'):
            if not post[key].startswith(old[key]):
                fail(f'기존 {key}가 유지되지 않았습니다')
        if errors:
            return errors
        added_html = post['bodyHtml'][len(old['bodyHtml']):]
        added_text = post['text'][len(old['text']):]
        previous = parse(old['bodyHtml']).blocks
    else:
        added_html, added_text, previous = post['bodyHtml'], post['text'], []
    parsed = parse(added_html)
    if not old and norm(''.join(parsed.heading)) != norm(title.removeprefix('[독후감] ').strip()):
        fail('새 글 본문의 책 제목이 요청 제목과 다릅니다')
    if parsed.blocks != expected:
        fail(f'추가 인용 블록의 문장·메모·페이지·개수 또는 순서가 요청과 다릅니다: {parsed.blocks!r}')
    for block in expected:
        if any(old_block and old_block[0] == block[0] for old_block in previous) or sum(item[0] == block[0] for item in expected) > 1:
            fail(f'기존 또는 요청 내 중복 인용: {block[0][:40]}')
    # Some existing posts include personal notes in search text, others omit them.
    patterns = []
    for block, quote in zip(expected, request['quotes']):
        pattern = re.escape(block[0])
        if quote.get('memo'):
            pattern += r'(?: ' + re.escape(norm(quote['memo'])) + r')?'
        if quote.get('page') is not None:
            pattern += ' ' + re.escape(f"p. {quote['page']}")
        patterns.append(pattern)
    pattern = ' '.join(patterns)
    if not old:
        book_title = norm(title.removeprefix('[독후감] ').strip())
        pattern = '(?:' + re.escape(book_title) + ' )?' + pattern
    if not re.fullmatch(pattern, norm(added_text)):
        fail('추가된 검색용 text가 요청한 문장·페이지와 일치하지 않습니다')
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('request', help='검증할 제목과 인용문이 담긴 JSON 파일')
    parser.add_argument('baseline', help='변경 전 posts.json 파일')
    parser.add_argument('--posts', default='src/data/posts.json')
    args = parser.parse_args()
    try:
        def read(path):
            return json.loads(Path(path).read_text(encoding='utf-8'))
        errors = validate(read(args.posts), read(args.baseline), read(args.request))
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f'검증 실패: {exc}', file=sys.stderr)
        return 2
    if errors:
        for error in errors:
            print(f'검증 실패: {error}', file=sys.stderr)
        return 1
    print('인용문 검증 통과')
    return 0


if __name__ == '__main__':
    sys.exit(main())
