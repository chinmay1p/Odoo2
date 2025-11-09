import fs from 'fs';
import path from 'path';

// Lazy load Tesseract to handle cases where it's not installed
let Tesseract = null;
let tesseractLoaded = false;

async function loadTesseract() {
  if (tesseractLoaded) {
    return Tesseract;
  }

  try {
    const tesseractModule = await import('tesseract.js');
    Tesseract = tesseractModule.default || tesseractModule;
    tesseractLoaded = true;
    return Tesseract;
  } catch (error) {
    console.warn('Tesseract.js not installed. OCR functionality will be disabled.');
    console.warn('Install it with: npm install tesseract.js');
    tesseractLoaded = true; // Mark as loaded to avoid repeated attempts
    return null;
  }
}

/**
 * Extract text from an image using Tesseract OCR
 * @param {string} imagePath - Path to the image file
 * @returns {Promise<string>} Extracted text
 */
export async function extractTextFromImage(imagePath) {
  try {
    // Lazy load Tesseract
    const TesseractLib = await loadTesseract();
    if (!TesseractLib) {
      throw new Error('Tesseract.js is not installed. Please run: npm install tesseract.js');
    }

    // Check if file exists
    if (!fs.existsSync(imagePath)) {
      throw new Error('Image file not found');
    }

    // Perform OCR
    const { data: { text } } = await TesseractLib.recognize(imagePath, 'eng', {
      logger: (m) => {
        // Optional: log progress
        if (m.status === 'recognizing text') {
          console.log(`OCR Progress: ${Math.round(m.progress * 100)}%`);
        }
      },
    });

    return text.trim();
  } catch (error) {
    console.error('OCR Error:', error);
    throw new Error(`Failed to extract text from image: ${error.message}`);
  }
}

/**
 * Parse receipt text to extract expense information
 * Supports various receipt formats (restaurant, retail, taxi, etc.)
 * Extracts itemized items and sums them up (excluding tax)
 * @param {string} text - OCR extracted text
 * @returns {Object} Parsed expense data
 */
export function parseReceiptText(text) {
  const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);

  const result = {
    amount: null,
    date: null,
    merchant: null,
    description: null,
    items: [],
    itemizedTotal: null, // Sum of individual items
    subtotal: null,
    tax: null,
    total: null,
  };

  // Extract itemized items first (before looking for totals)
  // Pattern: quantity, description, amount (various formats)
  const itemPatterns = [
    // Format: "1 Office Chair $50.00" or "1 Office Chair 50.00"
    /^(\d+)\s+([^$0-9]+?)\s*\$?([\d,]+\.?\d*)$/i,
    // Format: "QTY DESC AMT" columns
    /^(\d+)\s+([^\d$]+?)\s+([\d,]+\.?\d*)$/i,
    // Format: "Description $50.00" or "Description 50.00"
    /^([^$0-9]+?)\s*\$?([\d,]+\.?\d*)$/i,
  ];

  // Extract items
  for (const line of lines) {
    for (const pattern of itemPatterns) {
      const match = line.match(pattern);
      if (match) {
        const qty = match[1] ? parseInt(match[1]) : 1;
        const desc = match[2] ? match[2].trim() : '';
        const amt = parseFloat(match[3] ? match[3].replace(/,/g, '') : match[2]?.replace(/,/g, '') || '0');

        // Skip if it looks like a total/subtotal/tax line
        if (desc.toLowerCase().match(/(?:total|subtotal|tax|gst|vat|balance|due|paid|amount|sum)/i)) {
          continue;
        }

        // Skip if amount is too large (likely a total, not an item)
        if (amt > 10000) {
          continue;
        }

        if (amt > 0 && desc.length > 2) {
          result.items.push({
            quantity: qty,
            description: desc,
            amount: amt,
            lineTotal: qty * amt,
          });
        }
        break;
      }
    }
  }

  // Sum up itemized items
  if (result.items.length > 0) {
    result.itemizedTotal = result.items.reduce((sum, item) => sum + item.lineTotal, 0);
    result.amount = result.itemizedTotal; // Use itemized total as the expense amount
  }

  // Common patterns for amounts (currency symbols, decimal points)
  // Look for subtotal specifically (preferred over total)
  const subtotalPatterns = [
    /(?:subtotal|sub\s*total|items\s*total)[\s:]*\$?([\d,]+\.?\d*)/i,
  ];

  const amountPatterns = [
    /(?:total|amount|sum|balance|due|paid|₹|rs|rs\.|inr)[\s:]*([\d,]+\.?\d*)/i,
    /([\d,]+\.?\d*)[\s]*(?:total|amount|sum|balance|due|paid)/i,
    /₹[\s]*([\d,]+\.?\d*)/i,
    /([\d,]+\.?\d*)[\s]*₹/i,
    /(?:grand\s*)?total[\s:]*([\d,]+\.?\d*)/i,
  ];

  // Look for subtotal first (preferred)
  for (const pattern of subtotalPatterns) {
    for (const line of lines) {
      const match = line.match(pattern);
      if (match) {
        const amountStr = match[1].replace(/,/g, '');
        const amount = parseFloat(amountStr);
        if (amount > 0 && amount < 1000000) {
          result.subtotal = amount;
          // Use subtotal if no items were found
          if (!result.amount) {
            result.amount = amount;
          }
          break;
        }
      }
    }
    if (result.subtotal) break;
  }

  // Date patterns
  const datePatterns = [
    /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/,
    /(\d{2,4})[\/\-](\d{1,2})[\/\-](\d{1,2})/,
    /(?:date|dated|on)[\s:]*(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/i,
    /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[\s,]+(\d{1,2})[\s,]+(\d{2,4})/i,
  ];

  // Merchant name patterns (usually first few lines or after "from", "at", etc.)
  const merchantPatterns = [
    /^(?:from|at|merchant|store|restaurant|shop)[\s:]*([^\n]+)/i,
    /^([A-Z][A-Z\s&]+(?:LTD|INC|LLC|PVT|CORP|CO|RESTAURANT|HOTEL|CAFE|SHOP)?)/,
  ];

  // Extract total (only if we don't have itemized total or subtotal)
  if (!result.amount) {
    for (const pattern of amountPatterns) {
      for (const line of lines) {
        // Skip if line contains "subtotal" (we want final total)
        if (line.toLowerCase().includes('subtotal')) continue;

        const match = line.match(pattern);
        if (match) {
          const amountStr = match[1].replace(/,/g, '');
          const amount = parseFloat(amountStr);
          if (amount > 0 && amount < 1000000) { // Reasonable expense range
            result.total = amount;
            // Only use total if we don't have itemized items or subtotal
            if (!result.amount) {
              result.amount = amount;
            }
            break;
          }
        }
      }
      if (result.total && !result.amount) break;
    }
  }

  // If no amount found yet, look for the largest number that could be an amount
  if (!result.amount) {
    const numbers = [];
    for (const line of lines) {
      // Skip subtotal/tax lines
      if (line.toLowerCase().match(/(?:subtotal|tax|gst|vat)/i)) continue;

      const matches = line.match(/[\d,]+\.?\d*/g);
      if (matches) {
        matches.forEach(match => {
          const num = parseFloat(match.replace(/,/g, ''));
          if (num > 0 && num < 1000000) {
            numbers.push({ value: num, line });
          }
        });
      }
    }
    if (numbers.length > 0) {
      // Get the largest number, likely the total
      numbers.sort((a, b) => b.value - a.value);
      result.total = numbers[0].value;
      if (!result.amount) {
        result.amount = numbers[0].value;
      }
    }
  }

  // Extract date
  for (const pattern of datePatterns) {
    for (const line of lines) {
      const match = line.match(pattern);
      if (match) {
        try {
          let date;
          if (match[0].match(/jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/i)) {
            // Month name format
            const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
            const month = monthNames.findIndex(m => match[1].toLowerCase().startsWith(m));
            const day = parseInt(match[2]);
            const year = parseInt(match[3]);
            date = new Date(year, month, day);
          } else {
            // Numeric format
            const parts = match[0].split(/[\/\-]/);
            if (parts.length === 3) {
              let day, month, year;
              if (parts[2].length === 4) {
                // DD/MM/YYYY or YYYY/MM/DD
                if (parseInt(parts[0]) > 12) {
                  day = parseInt(parts[0]);
                  month = parseInt(parts[1]) - 1;
                  year = parseInt(parts[2]);
                } else {
                  year = parseInt(parts[0]);
                  month = parseInt(parts[1]) - 1;
                  day = parseInt(parts[2]);
                }
              } else {
                // DD/MM/YY
                day = parseInt(parts[0]);
                month = parseInt(parts[1]) - 1;
                year = 2000 + parseInt(parts[2]);
              }
              date = new Date(year, month, day);
            }
          }

          // Validate date (not too far in past/future)
          const now = new Date();
          const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
          const oneYearFromNow = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());

          if (date >= oneYearAgo && date <= oneYearFromNow) {
            result.date = date;
            break;
          }
        } catch (e) {
          // Invalid date, continue
        }
      }
    }
    if (result.date) break;
  }

  // If no date found, use current date
  if (!result.date) {
    result.date = new Date();
  }

  // Extract merchant name (usually in first few lines)
  for (const pattern of merchantPatterns) {
    for (let i = 0; i < Math.min(5, lines.length); i++) {
      const match = lines[i].match(pattern);
      if (match) {
        result.merchant = match[1].trim();
        break;
      }
    }
    if (result.merchant) break;
  }

  // If no merchant found, use first non-empty line
  if (!result.merchant && lines.length > 0) {
    const firstLine = lines[0];
    // Skip if it looks like a number or date
    if (!firstLine.match(/^[\d\s\/\-]+$/) && firstLine.length > 3) {
      result.merchant = firstLine.substring(0, 50); // Limit length
    }
  }

  // Extract description
  // If we have items, create description from items
  if (result.items.length > 0) {
    const itemDescriptions = result.items
      .slice(0, 5) // Limit to first 5 items
      .map(item => `${item.quantity > 1 ? item.quantity + 'x ' : ''}${item.description}`)
      .join(', ');
    result.description = itemDescriptions.substring(0, 200);
  } else {
    // Fallback: combine relevant lines, exclude amounts and dates
    const descriptionLines = [];
    for (const line of lines) {
      // Skip lines that are mostly numbers or look like amounts
      if (!line.match(/^[\d\s,\.₹]+$/) &&
          !line.match(/total|amount|sum|balance|due|paid|tax|subtotal|qty|desc|amt/i) &&
          !line.match(/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/)) {
        descriptionLines.push(line);
      }
    }

    // Limit description to first 5 relevant lines
    result.description = descriptionLines.slice(0, 5).join(' ').substring(0, 200);
  }

  // If no description, use merchant name
  if (!result.description && result.merchant) {
    result.description = result.merchant;
  }

  // Extract tax if present
  const taxPattern = /(?:tax|gst|vat|service\s*charge)[\s:]*([\d,]+\.?\d*)/i;
  for (const line of lines) {
    const match = line.match(taxPattern);
    if (match) {
      result.tax = parseFloat(match[1].replace(/,/g, ''));
      break;
    }
  }

  return result;
}

/**
 * Process receipt image and extract expense data
 * @param {string} imagePath - Path to the receipt image
 * @returns {Promise<Object>} Parsed expense data
 */
export async function processReceipt(imagePath) {
  try {
    // Extract text using OCR
    const text = await extractTextFromImage(imagePath);

    if (!text || text.trim().length === 0) {
      throw new Error('No text could be extracted from the image');
    }

    // Parse the extracted text
    const parsedData = parseReceiptText(text);

    return {
      success: true,
      rawText: text,
      parsedData,
    };
  } catch (error) {
    console.error('Receipt processing error:', error);
    return {
      success: false,
      error: error.message,
      rawText: null,
      parsedData: null,
    };
  }
}
