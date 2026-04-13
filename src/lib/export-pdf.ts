import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { UserAnswer, Suggestion } from "@/types";


const SKILL_LABELS: Record<string, string> = {
    relevance: "Relevance",
    completeness: "Completeness",
    clarity: "Clarity",
    technical_accuracy: "Technical Accuracy",
    communication: "Communication",
    problem_solving: "Problem Solving",
};

function getRating(score: number | undefined): string {
    if (!score && score !== 0) return "-";
    if (score >= 7) return "Strong";
    if (score >= 4) return "Fair";
    return "Needs Work";
}

interface ReportData {
    overallScore: number;
    verdict: string;
    answeredQuestions: number;
    totalQuestions: number;
    skillAverages: Record<string, number>;
    feedbacks: UserAnswer[];
    suggestions: Suggestion[];
    position?: string;
}

interface AutoTablePDF extends jsPDF {
    lastAutoTable: { finalY: number };
}

/**
 * Export the interview report as a professionally formatted PDF
 * using jspdf-autotable for aligned tables.
 */
export const exportReportAsPDF = async (data: ReportData, fileName?: string) => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const margin = 15;
    let y = 20;

    const pdfFileName = fileName || `interview-report-${new Date().toISOString().slice(0, 10)}.pdf`;

    // ── Header ──────────────────────────────────────────
    doc.setFontSize(22);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 30, 30);
    doc.text("Interview Report", margin, y);

    y += 8;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    const headerMeta = `Generated: ${new Date().toLocaleDateString()}  |  Position: ${data.position || "N/A"}  |  Verdict: ${data.verdict}`;
    doc.text(headerMeta, margin, y);

    // ── Score banner ─────────────────────────────────────
    y += 10;
    doc.setFillColor(255, 250, 220);
    doc.roundedRect(margin, y, 180, 18, 3, 3, "F");
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(180, 100, 0);
    doc.text(
        `Overall Score: ${data.overallScore.toFixed(1)}/10  —  ${data.verdict}  (${data.answeredQuestions}/${data.totalQuestions} answered)`,
        margin + 5,
        y + 12
    );

    // ── Dimension Scores table ───────────────────────────
    y += 26;
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 30, 30);
    doc.text("Dimension Scores", margin, y);

    y += 4;
    const dimensionBody = Object.entries(data.skillAverages).map(([key, score]) => [
        SKILL_LABELS[key] || key,
        `${score}/10`,
        getRating(score),
    ]);

    autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [["Dimension", "Score", "Rating"]],
        body: dimensionBody,
        styles: { fontSize: 10, cellPadding: 4 },
        headStyles: { fillColor: [40, 120, 100], textColor: 255, fontStyle: "bold" },
        alternateRowStyles: { fillColor: [245, 250, 247] },
    });

    // ── Per-Question Breakdown ───────────────────────────
    y = (doc as AutoTablePDF).lastAutoTable.finalY + 10;
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 30, 30);
    doc.text("Per-Question Breakdown", margin, y);

    y += 4;
    autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [["#", "Question", "Score", "Feedback"]],
        body: data.feedbacks.map((r, i) => [
            `Q${i + 1}`,
            r.question.length > 45 ? r.question.slice(0, 45) + "..." : r.question,
            `${r.rating}/10`,
            r.feedback ? (r.feedback.length > 60 ? r.feedback.slice(0, 60) + "..." : r.feedback) : "-",
        ]),
        styles: { fontSize: 9, cellPadding: 3, overflow: "linebreak" },
        headStyles: { fillColor: [60, 80, 180], textColor: 255, fontStyle: "bold" },
        columnStyles: {
            0: { cellWidth: 12 },
            1: { cellWidth: 75 },
            2: { cellWidth: 20 },
            3: { cellWidth: 73 },
        },
        didParseCell(hookData) {
            if (hookData.column.index === 2 && hookData.section === "body") {
                const score = parseFloat(hookData.cell.raw as string);
                if (!isNaN(score)) {
                    hookData.cell.styles.textColor =
                        score >= 7 ? [27, 120, 50] :
                        score >= 4 ? [160, 100, 0] : [180, 30, 30];
                    hookData.cell.styles.fontStyle = "bold";
                }
            }
        },
    });

    // ── Smart Suggestions ────────────────────────────────
    if (data.suggestions && data.suggestions.length > 0) {
        y = (doc as AutoTablePDF).lastAutoTable.finalY + 10;
        if (y > 260) { doc.addPage(); y = 20; }

        doc.setFontSize(13);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(30, 30, 30);
        doc.text("Smart Suggestions", margin, y);

        y += 4;
        autoTable(doc, {
            startY: y,
            margin: { left: margin, right: margin },
            head: [["#", "Category", "Suggestion"]],
            body: data.suggestions.map((s, i) => [
                i + 1,
                s.category.replace(/_/g, " "),
                s.tip ? (s.tip.length > 90 ? s.tip.slice(0, 90) + "..." : s.tip) : "-",
            ]),
            styles: { fontSize: 9, cellPadding: 3, overflow: "linebreak" },
            headStyles: { fillColor: [120, 60, 180], textColor: 255, fontStyle: "bold" },
            columnStyles: {
                0: { cellWidth: 10 },
                1: { cellWidth: 30 },
                2: { cellWidth: 140 },
            },
        });
    }

    // ── Per-Question Detail (User vs Ideal) ──────────────
    let detailY = (doc as AutoTablePDF).lastAutoTable.finalY + 10;
    if (detailY > 240) { doc.addPage(); detailY = 20; }

    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 30, 30);
    doc.text("Detailed Answer Comparison", margin, detailY);
    detailY += 4;

    for (let i = 0; i < data.feedbacks.length; i++) {
        const fb = data.feedbacks[i];
        autoTable(doc, {
            startY: detailY,
            margin: { left: margin, right: margin },
            head: [[`Q${i + 1}: ${fb.question.slice(0, 80)}`, `Score: ${fb.rating}/10`]],
            body: [
                ["Your Answer", fb.user_ans?.slice(0, 200) || "N/A"],
                ["Ideal Answer", fb.correct_ans?.slice(0, 200) || "N/A"],
            ],
            styles: { fontSize: 8, cellPadding: 3, overflow: "linebreak" },
            headStyles: { fillColor: [60, 60, 60], textColor: 255, fontStyle: "bold", fontSize: 9 },
            columnStyles: {
                0: { cellWidth: 30, fontStyle: "bold" },
                1: { cellWidth: 150 },
            },
        });
        detailY = (doc as AutoTablePDF).lastAutoTable.finalY + 6;
        if (detailY > 260) { doc.addPage(); detailY = 20; }
    }

    // ── Footer on every page ─────────────────────────────
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(160, 160, 160);
        doc.text(
            `AI Mock Interview Report  |  Page ${i} of ${pageCount}`,
            margin, 290
        );
    }

    doc.save(pdfFileName);
    console.log("[PDF] Successfully saved:", pdfFileName);
};
