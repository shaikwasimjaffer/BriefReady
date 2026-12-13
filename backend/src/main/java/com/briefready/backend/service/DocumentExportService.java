package com.briefready.backend.service;

import com.briefready.backend.domain.DeliverableItem;
import com.briefready.backend.domain.EditableBrief;
import com.briefready.backend.domain.MissingChecklistItem;
import com.briefready.backend.domain.PrioritisedQuestion;
import com.briefready.backend.domain.VagueExpressionItem;
import com.briefready.backend.dto.WorkspaceDtos.ProjectVersionPayload;
import com.briefready.backend.dto.WorkspaceDtos.RequirementStateItem;
import com.briefready.backend.entity.ProjectEntity;
import com.briefready.backend.entity.ProjectVersionEntity;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.poi.xwpf.usermodel.ParagraphAlignment;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.apache.poi.xwpf.usermodel.XWPFTableRow;
import org.springframework.stereotype.Service;

/**
 * Generates real multi-page PDF (Apache PDFBox) and editable Word DOCX (Apache POI XWPF)
 * handoff documents directly from persisted BriefReady project versions.
 */
@Service
public class DocumentExportService {

    private static final DateTimeFormatter ISO_UTC =
        DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm 'UTC'").withZone(ZoneOffset.UTC);

    private static final float MARGIN = 48f;
    private static final float PAGE_WIDTH = PDRectangle.A4.getWidth();
    private static final float PAGE_HEIGHT = PDRectangle.A4.getHeight();
    private static final float CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);

    private final PayloadSerializationService serializationService;

    public DocumentExportService(PayloadSerializationService serializationService) {
        this.serializationService = serializationService;
    }

    public String buildSafeFilename(String projectTitle, int versionNumber, String extension) {
        String slug = (projectTitle == null ? "Project" : projectTitle)
            .replaceAll("[^A-Za-z0-9]+", "_")
            .replaceAll("^_+|_+$", "");
        if (slug.isEmpty()) {
            slug = "Project";
        }
        if (slug.length() > 48) {
            slug = slug.substring(0, 48).replaceAll("_+$", "");
        }
        return "BriefReady_" + slug + "_v" + versionNumber + "." + extension;
    }

    public byte[] exportPdf(ProjectEntity project, ProjectVersionEntity version) {
        ProjectVersionPayload payload = serializationService.deserialize(version.getAnalysisPayloadJson());
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PdfLayout layout = new PdfLayout(doc, project.getTitle(), version.getVersionNumber());
            layout.startNewPage();

            layout.drawTitleBanner(
                safePdf(project.getTitle()),
                "Version v" + version.getVersionNumber() + "  |  " + safePdf(nonBlank(version.getResolvedProjectType(), "Uncertain"))
                    + (project.getClientName() != null ? "  |  Client: " + safePdf(project.getClientName()) : "")
            );

            layout.heading("1. Metadata & Executive Summary");
            layout.bodyLine("Saved Version: v" + version.getVersionNumber() + " (" + ISO_UTC.format(version.getCreatedAt()) + ")");
            layout.bodyLine("Version Note: " + nonBlank(version.getChangeSummary(), "Initial save"));
            layout.bodyLine("Project Status: " + nonBlank(project.getStatus(), "ACTIVE"));
            layout.bodyLine("Confidence / Rationale: " + nonBlank(payload.projectTypeConfidence(), "N/A") + " - " + nonBlank(payload.projectTypeRationale(), ""));
            layout.paragraph(nonBlank(payload.executiveSummary(), "To be confirmed."));

            layout.heading("2. Preserved Original Client Request");
            layout.paragraph(nonBlank(version.getRawClientRequest(), ""));

            layout.heading("3. Verified & Classified Requirements");
            if (payload.requirements() == null || payload.requirements().isEmpty()) {
                layout.bodyLine("No requirements extracted.");
            } else {
                int idx = 1;
                for (RequirementStateItem r : payload.requirements()) {
                    String quote = r.sourceEvidence() != null && r.sourceEvidence().sourceQuote() != null
                        ? "Quote: \"" + r.sourceEvidence().sourceQuote() + "\" [" + r.sourceEvidence().verificationStatus() + "]"
                        : "Quote: Not directly quoted [" + (r.sourceEvidence() != null ? r.sourceEvidence().verificationStatus() : "NOT_APPLICABLE") + "]";
                    String flags = (r.edited() ? " [Edited]" : "") + (r.reviewed() ? " [Reviewed]" : "");
                    layout.boldLine(idx++ + ". [" + r.classification() + "] " + r.requirement() + flags);
                    layout.bodyLine("   " + quote);
                    if (r.reason() != null && !r.reason().isBlank()) {
                        layout.bodyLine("   Reason: " + r.reason());
                    }
                }
            }

            layout.heading("4. Vague & Ambiguous Phrases");
            if (payload.vagueExpressions() == null || payload.vagueExpressions().isEmpty()) {
                layout.bodyLine("None identified.");
            } else {
                for (VagueExpressionItem v : payload.vagueExpressions()) {
                    layout.bodyLine("- \"" + v.phrase() + "\": " + nonBlank(v.whyUnclear(), "") + " -> " + nonBlank(v.clarificationDirection(), ""));
                }
            }

            layout.heading("5. Missing Information Checklist");
            if (payload.missingInformationChecklist() == null || payload.missingInformationChecklist().isEmpty()) {
                layout.bodyLine("No missing checklist gaps.");
            } else {
                for (MissingChecklistItem m : payload.missingInformationChecklist()) {
                    layout.boldLine("- " + m.topic() + " [" + nonBlank(m.status(), "To be confirmed.") + "]");
                    layout.bodyLine("  " + nonBlank(m.explanation(), ""));
                }
            }

            layout.heading("6. Prioritised Clarification Questions");
            if (payload.clarificationQuestions() == null || payload.clarificationQuestions().isEmpty()) {
                layout.bodyLine("No open clarification questions.");
            } else {
                for (PrioritisedQuestion q : payload.clarificationQuestions()) {
                    layout.boldLine("- [" + q.priority() + "] " + q.question());
                    layout.bodyLine("  Why it matters: " + nonBlank(q.whyItMatters(), ""));
                }
            }

            layout.heading("7. Deliverables Checklist");
            if (payload.deliverablesChecklist() == null || payload.deliverablesChecklist().isEmpty()) {
                layout.bodyLine("No deliverables defined.");
            } else {
                for (DeliverableItem d : payload.deliverablesChecklist()) {
                    String doneMark = d.completed() ? "[Done]" : "[Open]";
                    layout.boldLine("- " + doneMark + " " + d.title() + " (" + nonBlank(d.status(), "To be confirmed") + ")");
                    if (d.description() != null && !d.description().isBlank()) {
                        layout.bodyLine("  " + d.description());
                    }
                }
            }

            layout.heading("8. 15-Section Structured Project Brief");
            EditableBrief brief = payload.brief();
            if (brief != null) {
                layout.briefSection("Project Overview", List.of(nonBlank(brief.projectOverview(), "To be confirmed.")));
                layout.briefSection("Project Objective", List.of(nonBlank(brief.projectObjective(), "To be confirmed.")));
                layout.briefSection("Target Users", List.of(nonBlank(brief.targetUsers(), "To be confirmed.")));
                layout.briefSection("Confirmed Requirements", brief.confirmedRequirements());
                layout.briefSection("Unclear Requirements", brief.unclearRequirements());
                layout.briefSection("Missing Information", brief.missingInformation());
                layout.briefSection("Functional Requirements", brief.functionalRequirements());
                layout.briefSection("Non-Functional Requirements", brief.nonFunctionalRequirements());
                layout.briefSection("Technical Constraints", brief.technicalConstraints());
                layout.briefSection("Deliverables", brief.deliverables());
                layout.briefSection("Dependencies", brief.dependencies());
                layout.briefSection("Clarification Questions", brief.clarificationQuestions());
                layout.briefSection("Assumptions Requiring Confirmation", brief.assumptionsRequiringConfirmation());
                layout.briefSection("Acceptance Criteria", List.of(nonBlank(brief.acceptanceCriteria(), "To be confirmed.")));
                layout.briefSection("Open Decisions", brief.openDecisions());
                layout.briefSection("Timeline & Milestones", List.of(nonBlank(brief.timelineAndMilestones(), "To be confirmed.")));
            }

            layout.heading("9. Human-Review Notice");
            layout.paragraph(nonBlank(payload.humanReviewNotice(), "Review and approve findings with your client before implementation."));

            layout.closeAndStampFooters();
            doc.save(out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to generate PDF export.", ex);
        }
    }

    public byte[] exportDocx(ProjectEntity project, ProjectVersionEntity version) {
        ProjectVersionPayload payload = serializationService.deserialize(version.getAnalysisPayloadJson());
        try (XWPFDocument doc = new XWPFDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            XWPFParagraph titlePara = doc.createParagraph();
            titlePara.setAlignment(ParagraphAlignment.LEFT);
            XWPFRun titleRun = titlePara.createRun();
            titleRun.setText("BriefReady Project Brief — " + nonBlank(project.getTitle(), "Project"));
            titleRun.setBold(true);
            titleRun.setFontSize(18);
            titleRun.setColor("111111");

            XWPFParagraph subPara = doc.createParagraph();
            XWPFRun subRun = subPara.createRun();
            subRun.setText(
                "Version v" + version.getVersionNumber()
                    + " | Category: " + nonBlank(version.getResolvedProjectType(), "Uncertain")
                    + (project.getClientName() != null ? " | Client: " + project.getClientName() : "")
                    + " | Saved: " + ISO_UTC.format(version.getCreatedAt())
            );
            subRun.setFontSize(10);
            subRun.setColor("555555");

            addDocxHeading(doc, "1. Executive Summary");
            addDocxBody(doc, nonBlank(payload.executiveSummary(), "To be confirmed."));

            addDocxHeading(doc, "2. Preserved Original Client Request");
            addDocxBody(doc, nonBlank(version.getRawClientRequest(), ""));

            addDocxHeading(doc, "3. Requirements & Source Evidence");
            if (payload.requirements() != null && !payload.requirements().isEmpty()) {
                XWPFTable table = doc.createTable();
                XWPFTableRow header = table.getRow(0);
                setCellText(header.getCell(0), "Classification", true);
                setCellText(header.addNewTableCell(), "Requirement", true);
                setCellText(header.addNewTableCell(), "Source Quote & Status", true);
                for (RequirementStateItem r : payload.requirements()) {
                    XWPFTableRow row = table.createRow();
                    setCellText(row.getCell(0), String.valueOf(r.classification()), false);
                    setCellText(row.getCell(1), nonBlank(r.requirement(), ""), false);
                    String quote = r.sourceEvidence() != null && r.sourceEvidence().sourceQuote() != null
                        ? "\"" + r.sourceEvidence().sourceQuote() + "\" (" + r.sourceEvidence().verificationStatus() + ")"
                        : "(" + (r.sourceEvidence() != null ? r.sourceEvidence().verificationStatus() : "NOT_APPLICABLE") + ")";
                    setCellText(row.getCell(2), quote, false);
                }
            } else {
                addDocxBody(doc, "No extracted requirements.");
            }

            addDocxHeading(doc, "4. Prioritised Clarification Questions");
            if (payload.clarificationQuestions() != null && !payload.clarificationQuestions().isEmpty()) {
                for (PrioritisedQuestion q : payload.clarificationQuestions()) {
                    addDocxBullet(doc, "[" + q.priority() + "] " + q.question() + " — " + nonBlank(q.whyItMatters(), ""));
                }
            } else {
                addDocxBody(doc, "No open clarification questions.");
            }

            addDocxHeading(doc, "5. Missing Information Checklist");
            if (payload.missingInformationChecklist() != null && !payload.missingInformationChecklist().isEmpty()) {
                for (MissingChecklistItem m : payload.missingInformationChecklist()) {
                    addDocxBullet(doc, m.topic() + " [" + nonBlank(m.status(), "To be confirmed.") + "]: " + nonBlank(m.explanation(), ""));
                }
            } else {
                addDocxBody(doc, "None identified.");
            }

            addDocxHeading(doc, "6. Deliverables Checklist");
            if (payload.deliverablesChecklist() != null && !payload.deliverablesChecklist().isEmpty()) {
                for (DeliverableItem d : payload.deliverablesChecklist()) {
                    addDocxBullet(doc, (d.completed() ? "[Done] " : "[Open] ") + d.title() + " — " + nonBlank(d.description(), ""));
                }
            } else {
                addDocxBody(doc, "No deliverables recorded.");
            }

            addDocxHeading(doc, "7. Structured 15-Section Project Brief");
            EditableBrief brief = payload.brief();
            if (brief != null) {
                addBriefDocxSection(doc, "Project Overview", List.of(nonBlank(brief.projectOverview(), "To be confirmed.")));
                addBriefDocxSection(doc, "Project Objective", List.of(nonBlank(brief.projectObjective(), "To be confirmed.")));
                addBriefDocxSection(doc, "Target Users", List.of(nonBlank(brief.targetUsers(), "To be confirmed.")));
                addBriefDocxSection(doc, "Confirmed Requirements", brief.confirmedRequirements());
                addBriefDocxSection(doc, "Unclear Requirements", brief.unclearRequirements());
                addBriefDocxSection(doc, "Missing Information", brief.missingInformation());
                addBriefDocxSection(doc, "Functional Requirements", brief.functionalRequirements());
                addBriefDocxSection(doc, "Non-Functional Requirements", brief.nonFunctionalRequirements());
                addBriefDocxSection(doc, "Technical Constraints", brief.technicalConstraints());
                addBriefDocxSection(doc, "Deliverables", brief.deliverables());
                addBriefDocxSection(doc, "Dependencies", brief.dependencies());
                addBriefDocxSection(doc, "Clarification Questions", brief.clarificationQuestions());
                addBriefDocxSection(doc, "Assumptions Requiring Confirmation", brief.assumptionsRequiringConfirmation());
                addBriefDocxSection(doc, "Acceptance Criteria", List.of(nonBlank(brief.acceptanceCriteria(), "To be confirmed.")));
                addBriefDocxSection(doc, "Open Decisions", brief.openDecisions());
                addBriefDocxSection(doc, "Timeline & Milestones", List.of(nonBlank(brief.timelineAndMilestones(), "To be confirmed.")));
            }

            addDocxHeading(doc, "8. Human Review & Provenance Notice");
            addDocxBody(doc, nonBlank(payload.humanReviewNotice(), "Review all extracted items before external sign-off."));

            doc.write(out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to generate DOCX export.", ex);
        }
    }

    private void addDocxHeading(XWPFDocument doc, String text) {
        XWPFParagraph p = doc.createParagraph();
        p.setSpacingBefore(200);
        p.setSpacingAfter(80);
        XWPFRun run = p.createRun();
        run.setText(text);
        run.setBold(true);
        run.setFontSize(13);
        run.setColor("111111");
    }

    private void addDocxSubheading(XWPFDocument doc, String text) {
        XWPFParagraph p = doc.createParagraph();
        p.setSpacingBefore(120);
        p.setSpacingAfter(40);
        XWPFRun run = p.createRun();
        run.setText(text);
        run.setBold(true);
        run.setFontSize(11);
        run.setColor("222222");
    }

    private void addDocxBody(XWPFDocument doc, String text) {
        XWPFParagraph p = doc.createParagraph();
        p.setSpacingAfter(80);
        XWPFRun run = p.createRun();
        run.setText(text);
        run.setFontSize(10);
    }

    private void addDocxBullet(XWPFDocument doc, String text) {
        XWPFParagraph p = doc.createParagraph();
        p.setIndentationLeft(300);
        p.setSpacingAfter(50);
        XWPFRun run = p.createRun();
        run.setText("• " + text);
        run.setFontSize(10);
    }

    private void addBriefDocxSection(XWPFDocument doc, String label, List<String> lines) {
        addDocxSubheading(doc, label);
        if (lines == null || lines.isEmpty()) {
            addDocxBody(doc, "To be confirmed.");
        } else if (lines.size() == 1) {
            addDocxBody(doc, lines.get(0));
        } else {
            for (String line : lines) {
                addDocxBullet(doc, line);
            }
        }
    }

    private void setCellText(org.apache.poi.xwpf.usermodel.XWPFTableCell cell, String text, boolean bold) {
        XWPFParagraph p = cell.getParagraphs().get(0);
        XWPFRun r = p.createRun();
        r.setText(text);
        r.setBold(bold);
        r.setFontSize(9);
    }

    private static String nonBlank(String val, String fallback) {
        return (val == null || val.isBlank()) ? fallback : val.trim();
    }

    private static String safePdf(String input) {
        if (input == null) {
            return "";
        }
        String normalized = input
            .replace("\u2014", " -- ")
            .replace("\u2013", "-")
            .replace("\u2018", "'")
            .replace("\u2019", "'")
            .replace("\u201C", "\"")
            .replace("\u201D", "\"")
            .replace("\u2022", "-")
            .replace("\u2192", "->")
            .replace("\u2265", ">=")
            .replace("\u2264", "<=")
            .replace("\u20B9", "INR ")
            .replace("\u20AC", "EUR ")
            .replace("\u00A3", "GBP ")
            .replace("\u00A0", " ")
            .replace("\u00AD", "")
            .replace("\r\n", "\n")
            .replace('\r', '\n');
        StringBuilder sb = new StringBuilder(normalized.length());
        for (int i = 0; i < normalized.length(); i++) {
            char c = normalized.charAt(i);
            if (c == '\n' || c == '\t' || (c >= 32 && c <= 126)) {
                sb.append(c == '\t' ? ' ' : c);
            } else if (c >= 161 && c <= 255) {
                sb.append(c);
            } else if (!Character.isLowSurrogate(c)) {
                sb.append(' ');
            }
        }
        return sb.toString();
    }

    private static final class PdfLayout {
        private final PDDocument doc;
        private final String projectTitle;
        private final int versionNumber;
        private final PDType1Font regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
        private final PDType1Font bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
        private PDPageContentStream stream;
        private float y;

        PdfLayout(PDDocument doc, String projectTitle, int versionNumber) {
            this.doc = doc;
            this.projectTitle = safePdf(nonBlank(projectTitle, "BriefReady Project"));
            this.versionNumber = versionNumber;
        }

        void startNewPage() throws IOException {
            if (stream != null) {
                stream.close();
            }
            PDPage page = new PDPage(PDRectangle.A4);
            doc.addPage(page);
            stream = new PDPageContentStream(doc, page);
            y = PAGE_HEIGHT - MARGIN;
        }

        void ensureSpace(float needed) throws IOException {
            if (y - needed < MARGIN + 24f) {
                startNewPage();
            }
        }

        void drawTitleBanner(String title, String subtitle) throws IOException {
            ensureSpace(58f);
            stream.setNonStrokingColor(new Color(17, 17, 17));
            stream.addRect(MARGIN, y - 44f, CONTENT_WIDTH, 44f);
            stream.fill();

            stream.beginText();
            stream.setNonStrokingColor(Color.WHITE);
            stream.setFont(bold, 14f);
            stream.newLineAtOffset(MARGIN + 12f, y - 20f);
            stream.showText(truncateToWidth(title, bold, 14f, CONTENT_WIDTH - 24f));
            stream.endText();

            stream.beginText();
            stream.setNonStrokingColor(new Color(232, 232, 230));
            stream.setFont(regular, 9.5f);
            stream.newLineAtOffset(MARGIN + 12f, y - 35f);
            stream.showText(truncateToWidth(subtitle, regular, 9.5f, CONTENT_WIDTH - 24f));
            stream.endText();

            stream.setNonStrokingColor(new Color(17, 17, 17));
            y -= 60f;
        }

        void heading(String text) throws IOException {
            ensureSpace(26f);
            y -= 8f;
            stream.beginText();
            stream.setNonStrokingColor(new Color(17, 17, 17));
            stream.setFont(bold, 11.5f);
            stream.newLineAtOffset(MARGIN, y);
            stream.showText(safePdf(text));
            stream.endText();
            y -= 6f;
            stream.setStrokingColor(new Color(232, 232, 230));
            stream.moveTo(MARGIN, y);
            stream.lineTo(MARGIN + CONTENT_WIDTH, y);
            stream.stroke();
            stream.setNonStrokingColor(new Color(17, 17, 17));
            y -= 13f;
        }

        void briefSection(String label, List<String> lines) throws IOException {
            boldLine(label + ":");
            if (lines == null || lines.isEmpty()) {
                bodyLine("  To be confirmed.");
            } else {
                for (String line : lines) {
                    bodyLine("  - " + nonBlank(line, "To be confirmed."));
                }
            }
        }

        void boldLine(String text) throws IOException {
            writeWrapped(safePdf(text), bold, 9.5f, 13f);
        }

        void bodyLine(String text) throws IOException {
            writeWrapped(safePdf(text), regular, 9.5f, 13f);
        }

        void paragraph(String text) throws IOException {
            writeWrapped(safePdf(text), regular, 9.5f, 13.5f);
            y -= 4f;
        }

        private void writeWrapped(String text, PDType1Font font, float size, float leading) throws IOException {
            for (String para : text.split("\n")) {
                List<String> wrapped = wrapText(para.trim(), font, size, CONTENT_WIDTH);
                if (wrapped.isEmpty()) {
                    wrapped = List.of("");
                }
                for (String line : wrapped) {
                    ensureSpace(leading + 2f);
                    stream.beginText();
                    stream.setFont(font, size);
                    stream.newLineAtOffset(MARGIN, y);
                    stream.showText(line);
                    stream.endText();
                    y -= leading;
                }
            }
        }

        void closeAndStampFooters() throws IOException {
            if (stream != null) {
                stream.close();
                stream = null;
            }
            int total = doc.getNumberOfPages();
            for (int i = 0; i < total; i++) {
                PDPage page = doc.getPage(i);
                try (PDPageContentStream footer = new PDPageContentStream(
                    doc,
                    page,
                    PDPageContentStream.AppendMode.APPEND,
                    true,
                    true
                )) {
                    footer.beginText();
                    footer.setNonStrokingColor(new Color(102, 102, 102));
                    footer.setFont(regular, 8.5f);
                    footer.newLineAtOffset(MARGIN, 24f);
                    footer.showText(
                        truncateToWidth(
                            "BriefReady Export | " + projectTitle + " v" + versionNumber + " | Page " + (i + 1) + " of " + total,
                            regular,
                            8.5f,
                            CONTENT_WIDTH
                        )
                    );
                    footer.endText();
                }
            }
        }

        private static List<String> wrapText(String text, PDType1Font font, float size, float maxWidth) throws IOException {
            List<String> lines = new ArrayList<>();
            if (text.isEmpty()) {
                return lines;
            }
            String[] words = text.split("\\s+");
            StringBuilder current = new StringBuilder();
            for (String word : words) {
                String candidate = current.isEmpty() ? word : current + " " + word;
                if (font.getStringWidth(candidate) / 1000f * size <= maxWidth) {
                    current = new StringBuilder(candidate);
                } else {
                    if (!current.isEmpty()) {
                        lines.add(current.toString());
                    }
                    if (font.getStringWidth(word) / 1000f * size <= maxWidth) {
                        current = new StringBuilder(word);
                    } else {
                        StringBuilder chunk = new StringBuilder();
                        for (int i = 0; i < word.length(); i++) {
                            char ch = word.charAt(i);
                            String next = chunk.toString() + ch;
                            if (font.getStringWidth(next) / 1000f * size > maxWidth && !chunk.isEmpty()) {
                                lines.add(chunk.toString());
                                chunk = new StringBuilder();
                            }
                            chunk.append(ch);
                        }
                        current = chunk;
                    }
                }
            }
            if (!current.isEmpty()) {
                lines.add(current.toString());
            }
            return lines;
        }

        private static String truncateToWidth(String text, PDType1Font font, float size, float maxWidth) throws IOException {
            String safe = safePdf(text);
            if (font.getStringWidth(safe) / 1000f * size <= maxWidth) {
                return safe;
            }
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < safe.length(); i++) {
                String next = sb.toString() + safe.charAt(i) + "...";
                if (font.getStringWidth(next) / 1000f * size > maxWidth) {
                    break;
                }
                sb.append(safe.charAt(i));
            }
            return sb + "...";
        }
    }
}
