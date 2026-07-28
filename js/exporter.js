/* ============================================================
   AI Requirements Studio — Exporter Module
   Handles: Copy to Clipboard, DOCX, Markdown, and PDF exports.
   ============================================================ */

class Exporter {

  /* --------------------------------------------------------
     COPY TO CLIPBOARD (Rich HTML for Jira / Confluence / Word)
     -------------------------------------------------------- */
  async copyToClipboard(markdownContent) {
    try {
      const htmlContent = renderMarkdown(markdownContent);

      // Try writing both HTML and plain text to clipboard
      if (navigator.clipboard && window.ClipboardItem) {
        const htmlBlob = new Blob([htmlContent], { type: 'text/html' });
        const textBlob = new Blob([markdownContent], { type: 'text/plain' });
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': htmlBlob,
            'text/plain': textBlob,
          }),
        ]);
      } else {
        // Fallback: copy plain text
        await navigator.clipboard.writeText(markdownContent);
      }

      showToast('Copied to clipboard!', 'success');
    } catch (err) {
      console.error('Clipboard copy failed:', err);
      // Last resort fallback
      this._fallbackCopy(markdownContent);
    }
  }

  _fallbackCopy(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.cssText = 'position:fixed;left:-9999px;';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      showToast('Copied to clipboard!', 'success');
    } catch (e) {
      showToast('Failed to copy. Please copy manually.', 'error');
    }
    document.body.removeChild(textarea);
  }

  /* --------------------------------------------------------
     DOWNLOAD MARKDOWN
     -------------------------------------------------------- */
  downloadMarkdown(markdownContent) {
    const blob = new Blob([markdownContent], { type: 'text/markdown;charset=utf-8' });
    const filename = this._buildFilename('md');
    this._triggerDownload(blob, filename);
    showToast('Markdown downloaded!', 'success');
  }

  /* --------------------------------------------------------
     DOWNLOAD PDF
     -------------------------------------------------------- */
  async downloadPdf(previewElement) {
    if (typeof html2pdf === 'undefined') {
      showToast('PDF library not loaded. Please try again.', 'error');
      return;
    }

    showToast('Generating PDF...', 'info', 2000);

    try {
      const opt = {
        margin:      [15, 15, 15, 15],
        filename:    this._buildFilename('pdf'),
        image:       { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF:       { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak:   { mode: ['avoid-all', 'css', 'legacy'] },
      };

      // Clone the preview and apply print-friendly styles
      const clone = previewElement.cloneNode(true);
      clone.style.cssText = `
        color: #1a1a1a !important;
        background: #ffffff !important;
        font-family: 'Inter', 'Segoe UI', sans-serif;
        font-size: 11pt;
        line-height: 1.6;
        padding: 20px;
      `;
      this._applyPrintStyles(clone);

      const wrapper = document.createElement('div');
      wrapper.appendChild(clone);
      document.body.appendChild(wrapper);
      wrapper.style.position = 'fixed';
      wrapper.style.left = '-9999px';

      await html2pdf().set(opt).from(clone).save();

      document.body.removeChild(wrapper);
      showToast('PDF downloaded!', 'success');
    } catch (err) {
      console.error('PDF generation failed:', err);
      showToast('PDF generation failed. Please try again.', 'error');
    }
  }

  /* --------------------------------------------------------
     DOWNLOAD DOCX (Microsoft Word)
     -------------------------------------------------------- */
  async downloadDocx(markdownContent) {
    if (typeof docx === 'undefined') {
      showToast('DOCX library not loaded. Please try again.', 'error');
      return;
    }

    showToast('Generating Word document...', 'info', 2000);

    try {
      const children = this._markdownToDocxElements(markdownContent);

      const doc = new docx.Document({
        styles: {
          default: {
            document: {
              run: {
                font: 'Calibri',
                size: 22, // 11pt
                color: '1a1a1a',
              },
              paragraph: {
                spacing: { after: 120 },
              },
            },
            heading1: {
              run: { size: 36, bold: true, color: '1a1a2e', font: 'Calibri' },
              paragraph: { spacing: { before: 360, after: 200 } },
            },
            heading2: {
              run: { size: 30, bold: true, color: '2d3748', font: 'Calibri' },
              paragraph: { spacing: { before: 300, after: 160 } },
            },
            heading3: {
              run: { size: 26, bold: true, color: '4a5568', font: 'Calibri' },
              paragraph: { spacing: { before: 240, after: 120 } },
            },
          },
        },
        numbering: {
          config: [
            {
              reference: 'numbered-list',
              levels: [
                {
                  level: 0,
                  format: docx.LevelFormat.DECIMAL,
                  text: '%1.',
                  alignment: docx.AlignmentType.START,
                  style: { paragraph: { indent: { left: 720, hanging: 360 } } },
                },
              ],
            },
          ],
        },
        sections: [
          {
            properties: {
              page: {
                margin: {
                  top: 1440,    // 1 inch
                  right: 1440,
                  bottom: 1440,
                  left: 1440,
                },
              },
            },
            children: children,
          },
        ],
      });

      const blob = await docx.Packer.toBlob(doc);
      this._triggerDownload(blob, this._buildFilename('docx'));
      showToast('Word document downloaded!', 'success');
    } catch (err) {
      console.error('DOCX generation failed:', err);
      showToast('DOCX generation failed: ' + err.message, 'error');
    }
  }

  /* --------------------------------------------------------
     MARKDOWN → DOCX Elements Converter
     -------------------------------------------------------- */
  _markdownToDocxElements(md) {
    const lines = md.split('\n');
    const elements = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Skip empty lines
      if (line.trim() === '') {
        i++;
        continue;
      }

      // Horizontal rule
      if (/^---+\s*$/.test(line.trim()) || /^\*\*\*+\s*$/.test(line.trim())) {
        elements.push(this._docxHorizontalRule());
        i++;
        continue;
      }

      // Headings
      const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const text = headingMatch[2].trim();
        elements.push(this._docxHeading(text, level));
        i++;
        continue;
      }

      // Table detection
      if (line.includes('|') && i + 1 < lines.length && /^\|?[\s\-:|]+\|/.test(lines[i + 1])) {
        const tableResult = this._parseTable(lines, i);
        if (tableResult.table) {
          elements.push(tableResult.table);
        }
        i = tableResult.nextIndex;
        continue;
      }

      // Ordered list
      if (/^\d+\.\s+/.test(line.trim())) {
        const listResult = this._parseOrderedList(lines, i);
        elements.push(...listResult.items);
        i = listResult.nextIndex;
        continue;
      }

      // Unordered list
      if (/^[\-\*\+]\s+/.test(line.trim())) {
        const listResult = this._parseUnorderedList(lines, i);
        elements.push(...listResult.items);
        i = listResult.nextIndex;
        continue;
      }

      // Blockquote
      if (line.trim().startsWith('>')) {
        const text = line.trim().replace(/^>\s*/, '');
        elements.push(new docx.Paragraph({
          children: this._parseInlineFormatting(text),
          indent: { left: 720 },
          border: {
            left: { style: docx.BorderStyle.SINGLE, size: 6, color: '6366f1', space: 10 },
          },
          spacing: { after: 80 },
        }));
        i++;
        continue;
      }

      // Regular paragraph
      elements.push(new docx.Paragraph({
        children: this._parseInlineFormatting(line),
        spacing: { after: 120 },
      }));
      i++;
    }

    return elements;
  }

  /**
   * Create a DOCX heading paragraph.
   */
  _docxHeading(text, level) {
    const headingLevels = {
      1: docx.HeadingLevel.HEADING_1,
      2: docx.HeadingLevel.HEADING_2,
      3: docx.HeadingLevel.HEADING_3,
      4: docx.HeadingLevel.HEADING_4,
      5: docx.HeadingLevel.HEADING_5,
      6: docx.HeadingLevel.HEADING_6,
    };

    return new docx.Paragraph({
      children: this._parseInlineFormatting(text),
      heading: headingLevels[level] || docx.HeadingLevel.HEADING_3,
    });
  }

  /**
   * Create a horizontal rule.
   */
  _docxHorizontalRule() {
    return new docx.Paragraph({
      border: {
        bottom: { style: docx.BorderStyle.SINGLE, size: 1, color: 'cccccc', space: 1 },
      },
      spacing: { before: 200, after: 200 },
    });
  }

  /**
   * Parse inline markdown formatting (**bold**, *italic*, `code`).
   * Returns an array of TextRun objects.
   */
  _parseInlineFormatting(text) {
    const runs = [];
    // Pattern: **bold**, *italic*, `code`, or plain text
    const regex = /(\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`|([^*`]+))/g;
    let match;

    while ((match = regex.exec(text)) !== null) {
      if (match[2]) {
        // Bold
        runs.push(new docx.TextRun({ text: match[2], bold: true }));
      } else if (match[3]) {
        // Italic
        runs.push(new docx.TextRun({ text: match[3], italics: true }));
      } else if (match[4]) {
        // Code
        runs.push(new docx.TextRun({
          text: match[4],
          font: 'Consolas',
          size: 20,
          color: '6366f1',
        }));
      } else if (match[5]) {
        // Plain text
        runs.push(new docx.TextRun({ text: match[5] }));
      }
    }

    if (runs.length === 0) {
      runs.push(new docx.TextRun({ text: text }));
    }

    return runs;
  }

  /**
   * Parse an ordered list starting at index i.
   */
  _parseOrderedList(lines, startIndex) {
    const items = [];
    let i = startIndex;
    let num = 1;

    while (i < lines.length) {
      const match = lines[i].trim().match(/^\d+\.\s+(.+)$/);
      if (!match) break;

      items.push(new docx.Paragraph({
        children: this._parseInlineFormatting(match[1]),
        numbering: { reference: 'numbered-list', level: 0 },
        spacing: { after: 60 },
      }));
      num++;
      i++;
    }

    return { items, nextIndex: i };
  }

  /**
   * Parse an unordered list starting at index i.
   */
  _parseUnorderedList(lines, startIndex) {
    const items = [];
    let i = startIndex;

    while (i < lines.length) {
      const match = lines[i].trim().match(/^[\-\*\+]\s+(.+)$/);
      if (!match) break;

      items.push(new docx.Paragraph({
        children: this._parseInlineFormatting(match[1]),
        bullet: { level: 0 },
        spacing: { after: 60 },
      }));
      i++;
    }

    return { items, nextIndex: i };
  }

  /**
   * Parse a Markdown table starting at index i.
   */
  _parseTable(lines, startIndex) {
    let i = startIndex;
    const rows = [];

    // Read all table lines
    while (i < lines.length && lines[i].includes('|')) {
      const line = lines[i].trim();
      // Skip separator row (---|---)
      if (/^[\|\s\-:]+$/.test(line)) {
        i++;
        continue;
      }
      const cells = line.split('|')
        .map(c => c.trim())
        .filter(c => c !== '');
      rows.push(cells);
      i++;
    }

    if (rows.length === 0) {
      return { table: null, nextIndex: i };
    }

    const tableRows = rows.map((cells, rowIndex) => {
      return new docx.TableRow({
        tableHeader: rowIndex === 0,
        children: cells.map(cell => {
          return new docx.TableCell({
            children: [
              new docx.Paragraph({
                children: this._parseInlineFormatting(cell),
                spacing: { before: 40, after: 40 },
              }),
            ],
            margins: {
              top: 40,
              bottom: 40,
              left: 100,
              right: 100,
            },
            shading: rowIndex === 0
              ? { fill: 'e8e8f0', type: docx.ShadingType.CLEAR, color: 'auto' }
              : undefined,
          });
        }),
      });
    });

    const table = new docx.Table({
      rows: tableRows,
      width: { size: 100, type: docx.WidthType.PERCENTAGE },
    });

    return { table, nextIndex: i };
  }

  /* --------------------------------------------------------
     UTILITY HELPERS
     -------------------------------------------------------- */

  /**
   * Apply print-friendly styles to a cloned element for PDF generation.
   */
  _applyPrintStyles(element) {
    const allElements = element.querySelectorAll('*');
    allElements.forEach(el => {
      el.style.color = '#1a1a1a';
      el.style.backgroundColor = 'transparent';
    });

    element.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(h => {
      h.style.color = '#111827';
      h.style.borderColor = '#e5e7eb';
    });

    element.querySelectorAll('table').forEach(t => {
      t.style.borderCollapse = 'collapse';
      t.style.width = '100%';
    });

    element.querySelectorAll('th, td').forEach(cell => {
      cell.style.border = '1px solid #d1d5db';
      cell.style.padding = '8px 12px';
      cell.style.textAlign = 'left';
    });

    element.querySelectorAll('th').forEach(th => {
      th.style.backgroundColor = '#f3f4f6';
      th.style.fontWeight = '600';
    });

    element.querySelectorAll('code').forEach(code => {
      code.style.color = '#6366f1';
      code.style.backgroundColor = '#f3f4f6';
      code.style.padding = '2px 4px';
      code.style.borderRadius = '3px';
    });
  }

  /**
   * Build a filename from the current date and extension.
   */
  _buildFilename(ext) {
    return `user-story-${formatDate()}.${ext}`;
  }

  /**
   * Trigger a file download from a Blob.
   */
  _triggerDownload(blob, filename) {
    if (typeof saveAs !== 'undefined') {
      saveAs(blob, filename);
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  }
}
