"""Reads a page into a simple tree, so two pages can be compared without spaces or the order of attributes mattering."""
from html.parser import HTMLParser

VOID = {"img", "br", "meta", "link", "input", "use", "path", "stop"}


class Node:
    def __init__(self, tag, attrs):
        self.tag, self.attrs, self.kids = tag, attrs, []

    def all(self, test):
        for k in self.kids:
            if isinstance(k, Node):
                if test(k):
                    yield k
                yield from k.all(test)

    def tags(self, *names):
        return list(self.all(lambda n: n.tag in names))

    def by_class(self, name):
        return next(self.all(lambda n: name in (n.attrs.get("class") or "").split()), None)

    def by_id(self, name):
        return next(self.all(lambda n: n.attrs.get("id") == name), None)

    def text(self):
        return "".join(k if isinstance(k, str) else k.text() for k in self.kids)

    def plain(self):
        kids = [(" ".join(k.split()) if isinstance(k, str) else k.plain()) for k in self.kids]
        return self.tag, tuple(sorted(self.attrs.items(), key=str)), tuple(k for k in kids if k)


class Tree(HTMLParser):
    def __init__(self, html):
        super().__init__(convert_charrefs=True)
        self.root = Node("root", {})
        self.open = [self.root]
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        node = Node(tag, {k: v or "" for k, v in attrs})
        self.open[-1].kids.append(node)
        if tag not in VOID:
            self.open.append(node)

    def handle_startendtag(self, tag, attrs):
        self.open[-1].kids.append(Node(tag, {k: v or "" for k, v in attrs}))

    def handle_endtag(self, tag):
        if tag in [n.tag for n in self.open]:
            while self.open.pop().tag != tag:
                pass

    def handle_data(self, data):
        self.open[-1].kids.append(data)


def read(html):
    return Tree(html).root
