"""Build the 25-page report and 11-slide presentation from saved study evidence."""

import json
from pathlib import Path
from xml.sax.saxutils import escape

import pandas as pd
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph, Table, TableStyle


DOCS = Path(__file__).resolve().parent
RUN = DOCS.parent / "artifacts/mesh-study"
DEST = DOCS / "deliverables"
GREEN = colors.HexColor("#08634e")
BLACK = colors.HexColor("#161e28")


def write_page(pdf, dimensions, number, total, title, body, columns=None, figure=False):
    w, h = dimensions
    margin = 45
    pdf.setFillColor(GREEN)
    pdf.rect(0, h - 12, w, 12, fill=1, stroke=0)
    pdf.setFont("Helvetica-Bold", 9)
    pdf.drawString(margin, h - 45, "CAMPUSNETMIRROR  /  APPLIED ML RESEARCH")
    large = ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=26, leading=32, textColor=BLACK)
    normal = ParagraphStyle("body", fontName="Helvetica", fontSize=12, leading=19, textColor=BLACK)
    y = h - 76
    for text, style, spacing in [(title, large, 22), *[(item, normal, 12) for item in body]]:
        paragraph = Paragraph(escape(text), style)
        _, height = paragraph.wrap(w - 2 * margin, h)
        y -= height
        paragraph.drawOn(pdf, margin, y)
        y -= spacing
    if columns:
        table = Table(columns, colWidths=[(w - 2 * margin) / len(columns[0])] * len(columns[0]))
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), GREEN), ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 8), ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#eaf4ef")]),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6), ("TOPPADDING", (0, 0), (-1, -1), 6),
        ]))
        _, height = table.wrap(w - 2 * margin, h)
        y -= height
        table.drawOn(pdf, margin, y)
        y -= 10
    if figure:
        width = min(w - 2 * margin, (y - 60) * 2.5)
        height = width / 2.5
        y -= height
        pdf.drawImage(ImageReader(RUN / "robustness.png"), margin, y, width, height, mask="auto")
    if y < 46:
        raise ValueError(f"Content overflow on page {number}")
    pdf.setFillColor(GREEN)
    pdf.setFont("Helvetica", 9)
    pdf.drawString(margin, 28, "GuifiSants research data · Synthetic campus demo · No live monitoring")
    pdf.drawRightString(w - margin, 28, f"{number:02d} / {total:02d}")
    pdf.showPage()


def main():
    DEST.mkdir(exist_ok=True)
    audit = json.loads((RUN / "audit.json").read_text())
    eng = json.loads((RUN / "engineering.json").read_text())
    data = pd.read_csv(RUN / "metrics.csv")
    order = data.views.unique()
    means = data.pivot_table(index="views", columns="method", values="ap", aggfunc="mean").reindex(order)
    spreads = data.pivot_table(index="views", columns="method", values="ap", aggfunc="std").reindex(order)
    fixed = data[(data.method == "dropout") & (data.seed == 17)].set_index("views").loc[order]
    rank = [["Available inputs", "Constant", "Isolation Forest", "Standard AP (SD)", "Dropout AP (SD)"]]
    alerts = [["Available inputs", "AUROC", "Event alerts / 122", "Outside / 1,040"]]
    for key in order:
        row, spread, point = means.loc[key], spreads.loc[key], fixed.loc[key]
        rank.append([key, f"{row['constant']:.3f}", f"{row['isolation_forest']:.3f}",
                     f"{row['standard']:.3f} ({spread['standard']:.3f})", f"{row['dropout']:.3f} ({spread['dropout']:.3f})"])
        alerts.append([key, f"{point.auroc:.3f}", str(int(point.event_alerts)), str(int(point.outside_alerts))])
    all_views = order[0]
    gains = int((means.dropout > means.standard).sum())
    headline = (f"Full-view mean AP: standard {means.loc[all_views, 'standard']:.3f}; "
                f"dropout {means.loc[all_views, 'dropout']:.3f}. Dropout improved {gains}/{len(order)} masks.")
    fixedline = (f"At the fixed full-view threshold, {int(fixed.iloc[0].event_alerts)}/122 event captures and "
                 f"{int(fixed.iloc[0].outside_alerts)}/1,040 outside-window captures alerted.")
    auditline = (f"{audit['source_rows']:,} captures; {audit['paired_counts']['train']:,} train, "
                 f"{audit['paired_counts']['validation']:,} validation, {audit['paired_counts']['test']:,} test; "
                 f"{audit['split_counts']['embargo']} embargo captures. Selected raw null fraction: {audit['source_null_fraction']:.2%}.")
    pages = json.loads((DOCS / "report-content.json").read_text(encoding="utf-8"))
    pages[1].extend([headline, fixedline])
    pages[12].append(auditline)
    pages[16].append(headline)
    pages[17].append(fixedline)
    pages[20].append(f"The JSON artifact is {eng['artifact_bytes']:,} bytes. Measured seed-17 full-view batch time was "
                     f"{fixed.iloc[0].batch_ms_per_capture * 1000:.2f} microseconds per capture; this excludes API and database overhead.")
    pdf = canvas.Canvas(str(DEST / "campusnetmirror-report.pdf"), (595, 842), invariant=1)
    pdf.setTitle("CampusNetMirror | Wireless mesh anomaly detection study")
    for i, (title, *body) in enumerate(pages, 1):
        write_page(pdf, (595, 842), i, len(pages), title, body,
                   columns={17: rank, 18: alerts}.get(i), figure=i == 19)
    pdf.save()
    slides = [
        ("What happens when telemetry disappears?", ["CampusNetMirror · An applied study and a synthetic incident-review workflow."]),
        ("The operations problem", ["Reports and monitoring counters tell different stories. One can be missing when the other is most needed.", "We score archived data without claiming that it explains a fictional campus complaint."]),
        ("Research question", ["Does training with modality dropout improve event ranking under matched missing-input conditions?"]),
        ("From WITNESS to GuifiSants", ["The WITNESS link returned 404. The planned, licensed production-mesh fallback supports event analysis, not multiclass diagnosis."]),
        ("Data → experiments → advisory demo", ["Offline: digest → 24 features → frozen split → seven masks → numeric artifact.", "Runtime: synthetic report → incident timeline → separately sourced archived capture → manual decision."]),
        ("Dataset and split", [auditline, "One documented gateway incident. Outside-window captures are not verified healthy."]),
        ("Methods", ["Constant score, mask-specific Isolation Forest, standard autoencoder and matched dropout autoencoder.", "Training-only preprocessing; fixed architecture and three paired seeds."]),
        ("Evaluation", ["Same 1,162 test captures per mask; temporal embargoes; 122 documented event captures.", "Primary outcome: event AP. Validation-only thresholds test recall and outside-window alert rate."]),
        ("Mixed results across telemetry views", [headline]),
        ("A good ranking is not a good alarm", [fixedline, "One event and one network; no generalization claim. No campus connection or automatic actions."]),
        ("Conclusion and next experiment", ["Measure robustness for the actual missing-view pattern instead of assuming dropout helps everywhere.", "Next: multiple independently documented episodes and networks, episode-level holdouts, and alert costs."]),
    ]
    deck = canvas.Canvas(str(DEST / "campusnetmirror-slides.pdf"), (900, 506), invariant=1)
    deck.setTitle("CampusNetMirror | Research presentation")
    for i, (title, body) in enumerate(slides, 1):
        write_page(deck, (900, 506), i, len(slides), title, body, figure=i == 9)
    deck.save()


if __name__ == "__main__":
    main()
