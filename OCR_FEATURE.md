# OCR Receipt Processing Feature

This application includes Optical Character Recognition (OCR) functionality using Tesseract.js to automatically extract expense data from receipt images.

## Features

- **Automatic Data Extraction**: Extracts amount, date, merchant name, and description from receipt images
- **Multiple Receipt Formats**: Supports various receipt formats (restaurant, retail, taxi, etc.)
- **Smart Parsing**: Intelligently identifies expense fields from OCR text
- **Auto-fill Forms**: Automatically populates expense form fields with extracted data
- **User-Friendly**: Simple one-click extraction with visual feedback

## How to Use

### For Users

1. **Upload Receipt Image**:
   - Go to the Expenses page
   - Click "Submit Expense"
   - Select a receipt image (JPEG, PNG)

2. **Extract Data**:
   - After selecting an image, click the "Extract Data from Receipt (OCR)" button
   - Wait for processing (usually 5-15 seconds)
   - Review the extracted data displayed in green

3. **Review and Submit**:
   - Verify the extracted amount, description, and date
   - Make any necessary corrections
   - Select project and mark as billable if needed
   - Submit the expense

### Supported Receipt Formats

The OCR parser recognizes various receipt formats:

- **Restaurant Receipts**: Extracts total amount, date, restaurant name
- **Retail Receipts**: Extracts purchase amount, store name, date
- **Taxi/Transport**: Extracts fare amount, date
- **Hotel Receipts**: Extracts charges, hotel name, date
- **Generic Receipts**: Attempts to extract any recognizable expense data

## Technical Details

### Backend Implementation

**Endpoint**: `POST /api/expenses/ocr`

**Request**:
- Content-Type: `multipart/form-data`
- Field: `receipt` (image file)

**Response**:
```json
{
  "success": true,
  "extractedData": {
    "amountCents": 5000,
    "amount": 50.00,
    "date": "2024-01-15T00:00:00.000Z",
    "merchant": "Restaurant Name",
    "description": "Lunch at Restaurant Name",
    "tax": 5.00,
    "total": 50.00
  },
  "rawText": "Extracted OCR text...",
  "confidence": "medium"
}
```

### OCR Processing Flow

1. **Image Upload**: Receipt image is uploaded via multipart form
2. **Text Extraction**: Tesseract.js extracts text from the image
3. **Text Parsing**: Custom parser identifies expense fields:
   - **Amount**: Looks for currency symbols (₹), "total", "amount", etc.
   - **Date**: Recognizes various date formats (DD/MM/YYYY, MM/DD/YYYY, etc.)
   - **Merchant**: Identifies business name from first few lines
   - **Description**: Combines relevant text lines
4. **Data Validation**: Validates extracted data (reasonable amounts, valid dates)
5. **Response**: Returns structured expense data

### Parsing Patterns

The parser uses multiple regex patterns to identify:

- **Amount Patterns**:
  - `₹[\d,]+\.?\d*`
  - `total[\s:]*[\d,]+\.?\d*`
  - `amount[\s:]*[\d,]+\.?\d*`
  - And more...

- **Date Patterns**:
  - `DD/MM/YYYY` or `MM/DD/YYYY`
  - `DD-MM-YYYY` or `YYYY-MM-DD`
  - Month names: `Jan 15, 2024`
  - And more...

- **Merchant Patterns**:
  - First few lines of receipt
  - Lines after "from", "at", "merchant"
  - Company names with suffixes (LTD, INC, etc.)

## Installation

The OCR feature requires `tesseract.js` package:

```bash
cd backend
npm install tesseract.js
```

## Limitations

1. **Image Quality**: OCR accuracy depends on image quality. Clear, well-lit images work best
2. **Language**: Currently supports English only
3. **File Types**: Only JPEG and PNG images (PDF support may be added later)
4. **Complex Receipts**: Very complex or handwritten receipts may have lower accuracy
5. **Processing Time**: OCR processing takes 5-15 seconds depending on image size

## Best Practices

1. **Image Quality**:
   - Use clear, well-lit photos
   - Ensure text is readable
   - Avoid blurry or dark images

2. **Receipt Orientation**:
   - Ensure receipt is right-side up
   - Avoid extreme angles

3. **Verification**:
   - Always review extracted data before submitting
   - Manually correct any errors
   - Verify amounts match the receipt

4. **File Size**:
   - Keep images under 5MB
   - Compress very large images if needed

## Troubleshooting

### OCR Not Extracting Data

- **Check Image Quality**: Ensure the image is clear and text is readable
- **Try Different Image**: Some receipt formats may not be recognized
- **Manual Entry**: If OCR fails, you can always fill the form manually

### Incorrect Amount Extracted

- **Review Raw Text**: Check if the amount was correctly read from the image
- **Manual Correction**: Adjust the amount field manually
- **Report Issue**: If consistently incorrect, the parsing patterns may need adjustment

### Slow Processing

- **Image Size**: Large images take longer to process
- **Server Load**: High server load may slow processing
- **Network**: Slow network connections can affect upload time

## Future Enhancements

- PDF receipt support
- Multi-language support
- Machine learning for better accuracy
- Batch processing of multiple receipts
- Receipt categorization
- Tax/GST extraction
- Itemized expense extraction

## API Usage Example

```javascript
// Frontend example
const formData = new FormData();
formData.append('receipt', receiptFile);

const response = await fetch('/api/expenses/ocr', {
  method: 'POST',
  body: formData,
  headers: {
    'Authorization': `Bearer ${token}`
  }
});

const data = await response.json();
if (data.success) {
  // Use data.extractedData to populate form
  setAmount(data.extractedData.amount);
  setDescription(data.extractedData.description);
  // etc.
}
```

## Support

For issues or questions about the OCR feature, please contact the development team or create an issue in the project repository.

