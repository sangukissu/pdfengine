"""Publishing contracts shared by every output, independent of source PDF or publisher."""
from html.parser import HTMLParser

from app.compiler_html import compile_accessible_web_form, compile_wcag_html
from app.schemas import DocumentAST, FormFieldBlock, ParagraphBlock, TableBlock, TableCell, TextRun


class Targets(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.ids = []
        self.links = []
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if "id" in data:
            self.ids.append(data["id"])
        if tag == "a" and data.get("href", "").startswith("#page-"):
            self.links.append(data["href"][1:])


def test_paste_keeps_in_document_navigation_without_inventing_missing_pages():
    ast = DocumentAST(title="Guide", blocks=[
        ParagraphBlock(id="first", page=1, runs=[
            TextRun(text="Read appendix", href="#page-3"),
            TextRun(text="Missing", href="#page-2"),
        ]),
        ParagraphBlock(id="end", page=3, runs=[TextRun(text="Back", href="#page-1")]),
    ])
    for html in compile_wcag_html(ast):
        targets = Targets(html)
        assert targets.links == ["page-3", "page-1"]
        assert all(targets.ids.count(anchor) == 1 for anchor in targets.links)


def test_long_labels_and_unbroken_text_can_wrap_in_all_web_outputs():
    url = "https://example.org/" + "x" * 90
    option = "I agree to be contacted about my upcoming appointment"
    ast = DocumentAST(title="Registration", blocks=[
        ParagraphBlock(id="url", page=1, runs=[TextRun(text=url, href=url)]),
        FormFieldBlock(id="choice", page=1, label="Permission", field_type="radio",
                       field_name="permission", options=[option, "No"]),
    ])
    for html in (*compile_wcag_html(ast), compile_accessible_web_form(ast)):
        assert url in html and option in html
        assert "overflow-wrap: anywhere" in html
        assert "white-space: nowrap" not in html.split("<body>")[-1]


def test_paste_preserves_document_language_and_focusable_table_without_external_css():
    ast = DocumentAST(title="الرسوم", lang="ar", blocks=[
        TableBlock(id="fees", rows=[
            [TableCell(text="الخدمة"), TableCell(text="التكلفة")],
            [TableCell(text="النسخ"), TableCell(text="10")],
        ]),
    ])
    _, snippet = compile_wcag_html(ast)
    assert '<div lang="ar" dir="rtl"' in snippet
    assert 'role="region" tabindex="0"' in snippet
    assert "overflow-x: auto" in snippet
    assert "overflow-wrap: normal" in snippet
    assert "line-height: 1.65" in snippet
