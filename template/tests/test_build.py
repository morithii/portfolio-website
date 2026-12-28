"""Checks the template: python3 -m unittest discover template/tests"""
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import build  # noqa: E402
from dom import read  # noqa: E402

HERE = Path(__file__).resolve().parent.parent
EXAMPLE = HERE / "example" / "content.json"
MINE = json.loads((HERE / "morithi.json").read_text(encoding="utf-8"))


def example():
    return json.loads(EXAMPLE.read_text(encoding="utf-8"))


def mistakes(content):
    try:
        build.check(content, EXAMPLE.parent)
    except build.ContentError as error:
        return str(error)
    return ""


class SameDesign(unittest.TestCase):
    """My own content, put through the template, has to give my live pages. If the design changes on one side only, this fails."""
    maxDiff = 2000

    @classmethod
    def setUpClass(cls):
        cls.live = read((build.SITE / "index.html").read_text(encoding="utf-8"))
        cls.made = read(build.page(MINE, build.SITE, made=False))

    def same(self, name):
        self.assertEqual(self.live.by_id(name).plain(), self.made.by_id(name).plain(), name)

    def test_whole_pages(self):
        for name in ("jobs", "certificates", "skills", "hobbies", "contact", "works"):
            with self.subTest(name):
                self.same(name)

    def test_roles_and_choices(self):
        ids = [n.attrs["id"] for n in self.live.tags("article", "dialog") if re.match(r"(role|more|why)-", n.attrs.get("id", ""))]
        self.assertEqual(len(ids), 7 + 7 + 6)
        for name in ids:
            with self.subTest(name):
                self.same(name)

    def test_project_pages(self):
        """Only the buttons differ, because my demos, case study and assistant aren't part of the template."""
        for p in MINE["projects"]:
            live, made = (t.by_id("work-" + p["id"]) for t in (self.live, self.made))
            for part in ("h2", "p", "img"):
                self.assertEqual(live.tags(part)[0].plain(), made.tags(part)[0].plain())


class Example(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = tempfile.TemporaryDirectory()
        cls.out = Path(cls.folder.name) / "site"
        build.build(EXAMPLE, cls.out)
        cls.html = (cls.out / "index.html").read_text(encoding="utf-8")
        cls.page = read(cls.html)

    @classmethod
    def tearDownClass(cls):
        cls.folder.cleanup()

    def test_nothing_of_mine_is_left(self):
        words = r"morithi(?!\.cloudclub\.io\" target)|makgoba|lyfta|gwepa|caretilt|cube19|streamdojo|dancegps"
        for name in ("index.html", "404.html"):
            self.assertIsNone(re.search(words, (self.out / name).read_text(encoding="utf-8"), re.I), name)
        for mine in ("photo.jpg", "morithi-makgoba-cv.pdf", "logos", "rules.js", "assistant.js"):
            self.assertFalse((self.out / mine).exists(), mine)

    def test_every_file_is_there(self):
        for f in re.findall(r'(?:src|href)="([^"#:]+)"', self.html):
            self.assertTrue((self.out / f).is_file(), f)

    def test_links_and_buttons_lead_somewhere(self):
        ids = [n.attrs["id"] for n in self.page.all(lambda n: "id" in n.attrs)]
        self.assertEqual(len(ids), len(set(ids)))
        for to in re.findall(r'data-open="([^"]+)"', self.html):
            self.assertIn(to, ids)
        for to in re.findall(r'href="#([a-z]+)-([a-z0-9]+)"', self.html):
            if to[0] in ("projects", "experience"):
                self.assertIn(("work-" if to[0] == "projects" else "role-") + to[1], ids)

    def test_nothing_inline(self):
        """The live security policy blocks these."""
        self.assertIsNone(re.search(r'\sstyle="|\son\w+="|<style|<script(?! src=)|javascript:', self.html))

    def test_does_not_overwrite(self):
        with self.assertRaises(build.ContentError):
            build.build(EXAMPLE, self.out)


class Untrusted(unittest.TestCase):
    def test_code_becomes_words(self):
        nasty = '"><script>alert(1)</script>'
        def fill(value):
            if isinstance(value, dict):
                return {k: fill(v) if k not in ("id", "icon", "badge", "picture", "photo", "diagram", "tile", "logo", "cv", "address", "share_image") else v for k, v in value.items()}
            return [fill(v) for v in value] if isinstance(value, list) else nasty if isinstance(value, str) else value
        clean, dirty = (read(build.page(c, EXAMPLE.parent)) for c in (example(), fill(example())))
        shape = lambda page: [n.tag for n in page.all(lambda n: n.tag != "span")]
        self.assertEqual(shape(clean), shape(dirty))
        self.assertNotIn("<script>", build.initials("<script> x") + build.flow_picture([{"icon": "s3", "name": nasty}] * 2))

    def test_links(self):
        for bad in ("javascript:alert(1)", "http://example.com", "https://a.com/\" onclick=\"x", "//example.com", "data:text/html,x", "https://user@example.com"):
            c = example()
            c["person"]["linkedin"] = bad
            self.assertIn("linkedin", mistakes(c), bad)

    def test_files(self):
        for bad in ("../secret.png", "/etc/passwd.png", "nope.png", "content.json", "a.svg", ".hidden.png"):
            c = example()
            c["person"]["photo"] = bad
            self.assertIn("photo", mistakes(c), bad)

    def test_a_file_that_lies_or_points_elsewhere(self):
        with tempfile.TemporaryDirectory() as name:
            folder = Path(name)
            (folder / "a.png").write_text("<script>")
            (folder / "b.png").symlink_to(build.SITE / "photo.jpg")
            for f in ("a.png", "b.png"):
                self.assertTrue(build.problems(f, build.PICTURE, folder))

    def test_friendly_list_of_mistakes(self):
        c = example()
        del c["person"]["name"]
        c["surprise"] = 1
        c["projects"][0]["title"] = "x" * 61
        c["projects"][1]["id"] = "two words"
        c["skills"][0]["tools"][0]["icon"] = "nonsense"
        self.assertEqual(len(mistakes(c).splitlines()), 5)
        self.assertIn("61 characters, and 60 is the most that fits", mistakes(c))


class Smallest(unittest.TestCase):
    def test_only_the_essentials(self):
        """Someone new to cloud may have no experience or photo yet."""
        c = {k: v for k, v in example().items() if k in ("address", "title", "description", "contact")}
        c["person"] = {k: v for k, v in example()["person"].items() if k in ("name", "role", "place", "focus", "linkedin")}
        self.assertEqual(mistakes(c), "")
        page = read(build.page(c, EXAMPLE.parent))
        self.assertEqual([a.attrs["href"] for a in page.by_id("nav").tags("a")], ["#home", "#contact"])


if __name__ == "__main__":
    unittest.main()
