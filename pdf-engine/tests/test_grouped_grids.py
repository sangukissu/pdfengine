"""Independent controls for printed keys, repeated axes and title-only grids."""
import pymupdf as fitz

from app.ruled_tables import restore_tables
from app.schemas import FigureBlock, PageMeta, ParagraphBlock, TextRun
from app.sideways_grid import _notes, _symbols


def restore(page, *, prefix=(), suffix="", prior=None):
    blocks = [*prefix, ParagraphBlock(id="body", runs=[TextRun(text=page.get_text()+suffix)])]
    meta = PageMeta(page=page.number+1, text_layer_trust="high")
    return blocks, restore_tables(page, blocks, meta, prior)


def titled_grid(page, top, title, *, x=60, bold=True):
    if title:
        page.insert_text((x, top-8), title, fontname="hebo" if bold else "helv")
    for i, text in enumerate(("River", "Lake", "Bay", "Creek")):
        left, y = x + (i % 2)*115, top + (i // 2)*24
        page.draw_rect((left, y, left+115, y+24))
        page.insert_text((left+4, y+15), text)


def test_unheaded_data_belongs_to_the_title_without_promoting_a_value():
    with fitz.open() as doc:
        page = doc.new_page(height=420)
        titled_grid(page, 80, "Public access")
        titled_grid(page, 320, "Closed for repairs")
        blocks, prior = restore(page)
        assert [b.rows[0][0].text for b in blocks] == ["Public access", "Closed for repairs"]
        assert all(b.rows[0][0].colspan == 2 and not b.rows[1][0].is_header for b in blocks)
        assert restore(page, suffix="new words")[0][0].type == "paragraph"
        page = doc.new_page(height=420)
        titled_grid(page, 40, None)
        titled_grid(page, 180, "New sites")
        assert restore(page)[0][0].type == "paragraph"
        assert restore(page, prior=prior)[0][0].rows[0][0].text == "Closed for repairs"
        assert restore(page, prior=(1, [60, 135, 290], prior[2]))[0][0].type == "paragraph"


def test_unrelated_prose_and_artwork_cannot_become_headers():
    with fitz.open() as doc:
        page = doc.new_page()
        titled_grid(page, 80, "Text above a grid", bold=False)
        titled_grid(page, 200, "Second group")
        assert restore(page)[0][0].type == "paragraph"
        figure = FigureBlock(id="image", bbox=[40, 10, 100, 100])
        assert restore(page, prefix=[figure])[0][0] is figure


def test_sideways_subcolumns_require_matching_labels_and_aligned_values():
    for mismatch in (False, True):
        with fitz.open() as doc:
            page = doc.new_page(width=450, height=450)
            for col, title in enumerate(["Site", "East", "West"]):
                y = 360-col*100
                def cell(a, b):
                    page.draw_rect((a, y-100, b, y))
                cell(50, 70 if col else 90)
                page.insert_text((62, y-5), title, rotate=90, fontsize=9)
                if col:
                    cell(70, 90)
                    page.insert_text((82, y-10), "AM", rotate=90, fontsize=9)
                    page.insert_text((82, y-60), "X" if mismatch and col==2 else "PM", rotate=90, fontsize=9)
                for row in range(3):
                    x = 90+row*23
                    cell(x, x+23)
                    page.insert_text((x+12, y-10), str(row+col), rotate=90, fontsize=9)
                    if col:
                        page.insert_text((x+12, y-60), str(row+col+5), rotate=90, fontsize=9)
            blocks, _ = restore(page)
            if mismatch:
                assert blocks[0].type == "paragraph"
            else:
                assert [c.text for c in blocks[0].rows[1]] == ["AM", "PM", "AM", "PM"]
                assert [c.text for c in blocks[0].rows[2]] == ["0", "1", "6", "2", "7"]


def test_vector_key_and_aligned_values_require_matching_evidence():
    with fitz.open() as doc:
        page = doc.new_page()
        box = fitz.Rect(0, 0, 200, 200)
        for x in (50, 230):
            page.draw_polyline([(x, 10), (x+6, 15), (x, 20), (x, 10)], color=None, fill=(0,0,0))
        assert [w[-1] for w in _symbols(page, box)] == ["Symbol A"]*2
        page.draw_polyline([(260, 10), (266, 15), (260, 20), (260, 10)], color=None, fill=(0,0,0))
        assert not list(_symbols(page, box))
    words = [(i*15, y, i*15+8, y+6, label+str(i)) for i in range(3)
             for y, label in ((150, "City"), (90, "Rate"))]
    assert [b.runs[0].text for b in _notes(words, 1, "key")] == [f"City{i} Rate{i}" for i in range(3)]
