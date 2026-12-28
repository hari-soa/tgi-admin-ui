import logoImage from "../assets/logo-tgi.jpg";

const FONT_FAMILY = "helvetica";
const REGULAR = "normal";
const BOLD = "bold";
const PAGE_MARGIN = 28;
const LOGO_SIZE = 46;
const CELL_PADDING = 4;
const MAX_ROW_HEIGHT = 20;
const REPORT_CARD_GAP = 30;
const REPORT_CARDS_PER_PAGE = 2;
const DIRECTOR_NAME = "Pr RAMBATOSON Raymond Sj";
const INSTITUTION_NAME_WORDS = ["Technologie", "Générale", "Industrielle"];
const CLASS_TITLES = {
  SECONDE: "SECONDE",
  PREMIERE: "PREMIÈRE",
  TERMINALE: "TERMINALE",
};
const DECISION_TEXTS = {
  PROMOTE: "Admis(e) en classe supérieure",
  PENDING: "",
};

export const formatNumber = (value) => String(value).replace(".", ",");

const formatAverage = (average) => `${formatNumber(average)}/20`;

const loadLogo = async () => {
  const response = await fetch(logoImage);
  return new Uint8Array(await response.arrayBuffer());
};

const writeText = (pdf, text, x, y, { size = 9, style = REGULAR, align = "left" } = {}) => {
  pdf.setFont(FONT_FAMILY, style);
  pdf.setFontSize(size);
  pdf.text(text, x, y, { align, baseline: "top" });
};

const drawInstitutionName = (pdf, textX, textY) => {
  INSTITUTION_NAME_WORDS.reduce((wordX, word) => {
    writeText(pdf, word[0], wordX, textY, { size: 8, style: BOLD });
    const initialWidth = pdf.getTextWidth(word[0]);
    writeText(pdf, word.slice(1), wordX + initialWidth, textY, { size: 8 });
    return wordX + initialWidth + pdf.getTextWidth(`${word.slice(1)} `);
  }, textX);
};

const drawLetterhead = (pdf, logo, originX) => {
  const textX = originX + LOGO_SIZE + 8;
  const style = { size: 8 };
  pdf.addImage(logo, "JPEG", originX, PAGE_MARGIN, LOGO_SIZE, LOGO_SIZE);
  drawInstitutionName(pdf, textX, PAGE_MARGIN + 4);
  writeText(pdf, "Collège Saint Michel AMPARIBE", textX, PAGE_MARGIN + 15, style);
  writeText(pdf, "BP; 3832", textX, PAGE_MARGIN + 26, style);
};

const drawIdentity = (pdf, student, x, y) => {
  writeText(pdf, `Nom: ${student.lastName}`, x, y);
  writeText(pdf, `Prénom: ${student.firstName}`, x, y + 13);
  writeText(pdf, `N°${student.classRollNumber}`, x, y + 26);
};

const drawSignatures = (pdf, originX, areaWidth) => {
  const pageHeight = pdf.internal.pageSize.getHeight();
  const directorCenter = originX + areaWidth - 70;
  writeText(pdf, "Signature du Titulaire", originX + 20, pageHeight - 100, { style: BOLD });
  writeText(pdf, "Le Directeur", directorCenter, pageHeight - 100, { style: BOLD, align: "center" });
  writeText(pdf, DIRECTOR_NAME, directorCenter, pageHeight - 40, { align: "center" });
};

const drawTable = (pdf, rows, originX, originY, bottomLimit) => {
  const rowHeight = Math.min(MAX_ROW_HEIGHT, (bottomLimit - originY) / rows.length);
  const fontSize = Math.max(5, Math.min(9, rowHeight / 2));
  pdf.setLineWidth(0.8);

  rows.forEach((cells, rowIndex) => {
    const cellY = originY + rowIndex * rowHeight;
    cells.reduce((cellX, cell) => {
      const isLeftAligned = cell.align === "left";
      pdf.rect(cellX, cellY, cell.width, rowHeight);
      writeText(
        pdf,
        cell.text,
        isLeftAligned ? cellX + CELL_PADDING : cellX + cell.width / 2,
        cellY + (rowHeight - fontSize) / 2,
        { size: fontSize, style: cell.style, align: isLeftAligned ? "left" : "center" },
      );
      return cellX + cell.width;
    }, originX);
  });

  return originY + rows.length * rowHeight;
};

const drawReportCard = (pdf, logo, document, reportCard, originX, width) => {
  const subjectWidth = width * 0.55;
  const coefficientWidth = width * 0.2;
  const gradeWidth = width * 0.25;
  const titleCenter = originX + width - 85;

  drawLetterhead(pdf, logo, originX);
  writeText(pdf, "BULLETIN DE NOTES", titleCenter, PAGE_MARGIN + 4, { size: 10, style: BOLD, align: "center" });
  writeText(pdf, `CLASSE DE ${CLASS_TITLES[document.classGroup]}`, titleCenter, PAGE_MARGIN + 17, { size: 10, style: BOLD, align: "center" });
  writeText(pdf, `RESULTAT DE L’EXAMEN ${document.examTitle}`, originX + width / 2, PAGE_MARGIN + 62, { size: 10, style: BOLD, align: "center" });
  drawIdentity(pdf, reportCard.student, originX, PAGE_MARGIN + 82);

  const rows = [
    [
      { text: "MATIÈRES", width: subjectWidth, style: BOLD },
      { text: "COEFF", width: coefficientWidth, style: BOLD },
      { text: "NOTES", width: gradeWidth, style: BOLD },
    ],
    ...reportCard.rows.map((row) => [
      { text: row.subjectName, width: subjectWidth, align: "left" },
      { text: formatNumber(row.coefficient), width: coefficientWidth },
      { text: formatNumber(row.grade), width: gradeWidth },
    ]),
    [
      { text: "TOTAL", width: subjectWidth, style: BOLD },
      { text: formatNumber(reportCard.totalCoefficients), width: coefficientWidth },
      { text: formatNumber(reportCard.totalGrade), width: gradeWidth },
    ],
    [
      { text: `MOYENNE: ${formatAverage(reportCard.average)}`, width: width * 0.65 },
      { text: `RANG: ${reportCard.rank === 1 ? "1er" : `${reportCard.rank}e`}`, width: width * 0.35 },
    ],
  ];
  const pageHeight = pdf.internal.pageSize.getHeight();
  drawTable(pdf, rows, originX, PAGE_MARGIN + 128, pageHeight - 112);
  drawSignatures(pdf, originX, width);
};

const drawTranscript = (pdf, logo, transcript) => {
  const width = pdf.internal.pageSize.getWidth() - 2 * PAGE_MARGIN;
  const pageHeight = pdf.internal.pageSize.getHeight();
  const subjectWidth = width * 0.26;
  const coefficientWidth = width * 0.07;
  const examWidth = (width - subjectWidth - coefficientWidth) / transcript.columns.length;
  const titleCenter = PAGE_MARGIN + 280 + (width - 280) / 2;
  const titleStyle = { size: 11, style: BOLD, align: "center" };
  const examCells = (buildText, style) =>
    transcript.columns.map((column, index) => ({ text: buildText(column, index), width: examWidth, style }));

  drawLetterhead(pdf, logo, PAGE_MARGIN);
  writeText(pdf, `BULLETIN DE NOTES CLASSE DE ${CLASS_TITLES[transcript.classGroup]}`, titleCenter, PAGE_MARGIN + 14, titleStyle);
  writeText(pdf, `RESULTAT DES EXAMENS DE L’ANNEE ACADEMIQUE ${transcript.academicYear.replace("-", "–")}`, titleCenter, PAGE_MARGIN + 30, titleStyle);
  drawIdentity(pdf, transcript.student, PAGE_MARGIN, PAGE_MARGIN + 74);

  const rows = [
    [
      { text: "MATIÈRES", width: subjectWidth, style: BOLD },
      { text: "COEFF", width: coefficientWidth, style: BOLD },
      ...examCells((column) => column.title, BOLD),
    ],
    ...transcript.rows.map((row) => [
      { text: row.subjectName, width: subjectWidth, align: "left" },
      { text: formatNumber(row.coefficient), width: coefficientWidth },
      ...examCells((_column, index) => row.grades[index]),
    ]),
    [
      { text: "TOTAL", width: subjectWidth, style: BOLD },
      { text: formatNumber(transcript.totalCoefficients), width: coefficientWidth },
      ...examCells((column) => column.total),
    ],
    [
      { text: "MOYENNE", width: subjectWidth + coefficientWidth, style: BOLD },
      ...examCells((column) => column.average),
    ],
  ];
  const tableBottom = drawTable(pdf, rows, PAGE_MARGIN, PAGE_MARGIN + 124, pageHeight - 152);

  writeText(pdf, `Moyenne générale: ${transcript.overallAverage}`, PAGE_MARGIN, tableBottom + 12);
  writeText(pdf, `Décision : ${DECISION_TEXTS[transcript.decision]}`, PAGE_MARGIN, tableBottom + 25);
  drawSignatures(pdf, PAGE_MARGIN, width);
};

const createPdf = async () => {
  const [{ jsPDF }, logo] = await Promise.all([import("jspdf"), loadLogo()]);
  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  return { pdf, logo };
};

const toBase64 = (pdf) => pdf.output("datauristring").split(",")[1];

export const buildReportCardsPdfBase64 = async (document) => {
  const { pdf, logo } = await createPdf();
  const width = (pdf.internal.pageSize.getWidth() - 2 * PAGE_MARGIN - REPORT_CARD_GAP) / REPORT_CARDS_PER_PAGE;

  document.reportCards.forEach((reportCard, index) => {
    const position = index % REPORT_CARDS_PER_PAGE;
    if (index > 0 && position === 0) pdf.addPage();
    const originX = PAGE_MARGIN + position * (width + REPORT_CARD_GAP);
    drawReportCard(pdf, logo, document, reportCard, originX, width);
  });

  return toBase64(pdf);
};

export const buildTranscriptsPdfBase64 = async (transcripts) => {
  const { pdf, logo } = await createPdf();

  transcripts.forEach((transcript, index) => {
    if (index > 0) pdf.addPage();
    drawTranscript(pdf, logo, transcript);
  });

  return toBase64(pdf);
};
