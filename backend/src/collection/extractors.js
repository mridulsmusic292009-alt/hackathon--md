import { detectScriptAndLanguage } from '../understanding/engine.js';

export const SUPPORTED_FORMATS = ['html', 'pdf', 'text', 'json', 'csv', 'xml', 'api', 'dataset'];

const ANTI_BOT_PATTERNS = [
  /captcha/i,
  /cf-turnstile/i,
  /hcaptcha/i,
  /recaptcha/i,
  /verify you are human/i,
  /please enable cookies/i,
  /access denied/i,
];

export function detectFormat({ formatHint = null, contentType = '', url = '', buffer = null }) {
  if (formatHint && SUPPORTED_FORMATS.includes(formatHint)) return formatHint;

  const ct = String(contentType || '').toLowerCase().split(';')[0].trim();
  if (ct.includes('pdf')) return 'pdf';
  if (ct.includes('json')) return 'json';
  if (ct.includes('csv')) return 'csv';
  if (ct.includes('xml')) return 'xml';
  if (ct.includes('html')) return 'html';
  if (ct.startsWith('text/plain')) return 'text';

  if (buffer && Buffer.isBuffer(buffer) && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'pdf';
  }

  const lowerUrl = String(url || '').toLowerCase();
  if (lowerUrl.endsWith('.pdf')) return 'pdf';
  if (lowerUrl.endsWith('.json')) return 'json';
  if (lowerUrl.endsWith('.csv')) return 'csv';
  if (lowerUrl.endsWith('.xml')) return 'xml';
  if (lowerUrl.endsWith('.txt')) return 'text';
  if (lowerUrl.endsWith('.html') || lowerUrl.endsWith('.htm')) return 'html';

  return 'html';
}

function extractDatesFromText(text) {
  const iso = text.match(/\b(20\d{2}|19\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  if (iso) return iso[0];
  const dmy = text.match(/\b(0?[1-9]|[12]\d|3[01])[/-](0?[1-9]|1[0-2])[/-](20\d{2}|19\d{2})\b/);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    return `${dmy[3]}-${mm}-${dd}`;
  }
  return null;
}

function extractHtml(rawText) {
  if (ANTI_BOT_PATTERNS.some((re) => re.test(rawText))) {
    return {
      ok: false,
      extraction_status: 'access_restricted',
      error: 'Detected anti-bot, CAPTCHA, or access gate; refused bypass.',
      text: '',
      title: '',
    };
  }
  const titleMatch = rawText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1Match = rawText.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const title = (titleMatch?.[1] || h1Match?.[1] || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const body = rawText
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();

  return { ok: true, extraction_status: 'extracted', text: body, title };
}

function extractTextFromPdfBuffer(buffer) {
  const header = buffer.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    return { validPdf: false, text: '', isScanned: false };
  }

  const rawLatin = buffer.toString('latin1');
  const pieces = [];

  // Extract parenthesized literal strings inside PDF text objects (BT ... ET) or streams
  const textRuns = rawLatin.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|'|")/g) || [];
  for (const run of textRuns) {
    const inner = run.replace(/\)\s*(?:Tj|'|")$/, '').slice(1);
    const cleaned = inner
      .replace(/\\n/g, ' ')
      .replace(/\\r/g, ' ')
      .replace(/\\t/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\')
      .replace(/[^\x20-\x7E\u0900-\u097F]/g, ' ')
      .trim();
    if (cleaned.length > 0) pieces.push(cleaned);
  }

  // Also check TJ arrays: [(Hello) -20 (World)] TJ
  const tjArrays = rawLatin.match(/\[(.*?)\]\s*TJ/gs) || [];
  for (const arr of tjArrays) {
    const parts = arr.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g) || [];
    for (const p of parts) {
      const cleaned = p.slice(1, -1).replace(/[^\x20-\x7E\u0900-\u097F]/g, ' ').trim();
      if (cleaned) pieces.push(cleaned);
    }
  }

  const combined = pieces.join(' ').replace(/\s+/g, ' ').trim();
  const hasImageMarkers = /\/Subtype\s*\/Image/i.test(rawLatin) || /\/XObject/i.test(rawLatin);
  const isScanned = combined.length < 25 && (hasImageMarkers || rawLatin.includes('endobj'));
  return { validPdf: true, text: combined, isScanned };
}

function extractJsonLike(rawText) {
  const parsed = JSON.parse(rawText);
  const items = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.records)
      ? parsed.records
      : Array.isArray(parsed?.documents)
        ? parsed.documents
        : Array.isArray(parsed?.items)
          ? parsed.items
          : [parsed];

  const textParts = [];
  let title = '';
  let publicationDate = null;
  let effectiveDate = null;
  let docType = null;

  for (const item of items) {
    if (!item || typeof item !== 'object') {
      textParts.push(String(item || ''));
      continue;
    }
    if (!title) title = String(item.title || item.source_name || item.name || item.scheme_name || '').trim();
    if (!publicationDate && item.publication_date) publicationDate = String(item.publication_date);
    if (!effectiveDate && item.effective_date) effectiveDate = String(item.effective_date);
    if (!docType && item.doc_type) docType = String(item.doc_type);

    const fields = [
      item.title,
      item.name,
      item.section_ref,
      item.summary,
      item.description,
      item.content_en,
      item.content,
      item.body,
      item.eligibility,
      item.procedure,
    ]
      .filter(Boolean)
      .map((v) => String(v).trim());

    if (fields.length > 0) {
      textParts.push(fields.join(' — '));
    } else {
      textParts.push(JSON.stringify(item));
    }
  }

  return {
    ok: true,
    extraction_status: 'extracted',
    text: textParts.join('\n').trim(),
    title,
    publication_date: publicationDate,
    effective_date: effectiveDate,
    doc_type: docType,
    records_count: items.length,
  };
}

function extractCsv(rawText) {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return { ok: true, extraction_status: 'extracted', text: '', title: '', records_count: 0 };
  const headers = lines[0].split(',').map((h) => h.trim());
  const rows = lines.slice(1).map((line) => {
    const cols = line.split(',').map((c) => c.trim());
    return headers.map((h, i) => `${h}: ${cols[i] || ''}`).join(' | ');
  });
  return {
    ok: true,
    extraction_status: 'extracted',
    text: rows.join('\n'),
    title: headers.join(' / '),
    records_count: rows.length,
  };
}

function extractXml(rawText) {
  const titleMatch = rawText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : '';
  const body = rawText
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { ok: true, extraction_status: 'extracted', text: body, title };
}

export async function extractContent({
  format = null,
  buffer = null,
  text = null,
  contentType = '',
  url = '',
  ocrAdapter = null,
} = {}) {
  const resolvedFormat = detectFormat({ formatHint: format, contentType, url, buffer });
  if (!SUPPORTED_FORMATS.includes(resolvedFormat)) {
    return {
      ok: false,
      format: resolvedFormat,
      extraction_status: 'unsupported_format',
      error: `Unsupported format: ${resolvedFormat}`,
      text: '',
      metadata: {},
    };
  }

  const rawBuffer = buffer || (typeof text === 'string' ? Buffer.from(text, 'utf-8') : Buffer.alloc(0));
  if (rawBuffer.byteLength === 0) {
    return {
      ok: false,
      format: resolvedFormat,
      extraction_status: 'empty_payload',
      error: 'Downloaded payload is empty',
      text: '',
      metadata: {},
    };
  }

  if (resolvedFormat === 'pdf') {
    const pdfRes = extractTextFromPdfBuffer(rawBuffer);
    if (!pdfRes.validPdf) {
      return {
        ok: false,
        format: 'pdf',
        extraction_status: 'invalid_pdf',
        error: 'File does not carry a valid %PDF- header',
        text: '',
        metadata: {},
      };
    }

    if (pdfRes.isScanned) {
      if (!ocrAdapter || typeof ocrAdapter.extractText !== 'function') {
        return {
          ok: false,
          format: 'pdf',
          extraction_status: 'ocr_failed',
          error: 'Scanned PDF detected and no OCR adapter is configured',
          text: '',
          metadata: { is_scanned_pdf: true },
        };
      }
      try {
        const ocrOut = await ocrAdapter.extractText(rawBuffer, { url });
        const ocrText = String(ocrOut?.text || '').trim();
        if (!ocrOut?.ok || ocrText.length < 10) {
          return {
            ok: false,
            format: 'pdf',
            extraction_status: 'ocr_failed',
            error: ocrOut?.error || 'OCR returned insufficient text',
            text: '',
            metadata: { is_scanned_pdf: true },
          };
        }
        return {
          ok: true,
          format: 'pdf',
          extraction_status: 'ocr_extracted',
          text: ocrText,
          metadata: {
            is_scanned_pdf: true,
            language: detectScriptAndLanguage(ocrText),
            publication_date: extractDatesFromText(ocrText),
          },
        };
      } catch (err) {
        return {
          ok: false,
          format: 'pdf',
          extraction_status: 'ocr_failed',
          error: err?.message || 'OCR adapter threw an error',
          text: '',
          metadata: { is_scanned_pdf: true },
        };
      }
    }

    return {
      ok: true,
      format: 'pdf',
      extraction_status: 'extracted',
      text: pdfRes.text,
      metadata: {
        is_scanned_pdf: false,
        language: detectScriptAndLanguage(pdfRes.text),
        publication_date: extractDatesFromText(pdfRes.text),
      },
    };
  }

  const rawString = rawBuffer.toString('utf-8');

  if (resolvedFormat === 'html') {
    const res = extractHtml(rawString);
    return {
      ...res,
      format: 'html',
      metadata: {
        title: res.title,
        language: detectScriptAndLanguage(res.text),
        publication_date: extractDatesFromText(res.text),
      },
    };
  }

  if (resolvedFormat === 'json' || resolvedFormat === 'api' || resolvedFormat === 'dataset') {
    try {
      const res = extractJsonLike(rawString);
      return {
        ...res,
        format: resolvedFormat,
        metadata: {
          title: res.title,
          publication_date: res.publication_date || extractDatesFromText(res.text),
          effective_date: res.effective_date || null,
          doc_type: res.doc_type || null,
          records_count: res.records_count,
          language: detectScriptAndLanguage(res.text),
        },
      };
    } catch (err) {
      return {
        ok: false,
        format: resolvedFormat,
        extraction_status: 'invalid_json',
        error: err?.message || 'Invalid JSON payload',
        text: '',
        metadata: {},
      };
    }
  }

  if (resolvedFormat === 'csv') {
    const res = extractCsv(rawString);
    return {
      ...res,
      format: 'csv',
      metadata: {
        title: res.title,
        records_count: res.records_count,
        language: detectScriptAndLanguage(res.text),
      },
    };
  }

  if (resolvedFormat === 'xml') {
    const res = extractXml(rawString);
    return {
      ...res,
      format: 'xml',
      metadata: {
        title: res.title,
        language: detectScriptAndLanguage(res.text),
        publication_date: extractDatesFromText(res.text),
      },
    };
  }

  // text
  const cleanText = rawString.replace(/\s+/g, ' ').trim();
  return {
    ok: true,
    format: 'text',
    extraction_status: 'extracted',
    text: cleanText,
    metadata: {
      language: detectScriptAndLanguage(cleanText),
      publication_date: extractDatesFromText(cleanText),
    },
  };
}
