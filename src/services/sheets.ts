import { getAccessToken } from './auth';

export interface ExportPicItem {
  index: number;
  pictureUrl: string;
  thumbnailUrl: string;
  title: string;
  galleryUrl: string;
  gid?: string;
  customName?: string;
  tags?: string[];
  orientation?: string;
  imageType?: string;
  sourceSite?: string;
  sourceSiteName?: string;
}

export interface ExportOptions {
  query: string;
  pics: ExportPicItem[];
  siteAmountOfPics: number;
  maxAmount?: number;
  customTitle?: string;
  existingSpreadsheetId?: string;
}

export interface ExportResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  rowCount: number;
}

export async function exportToGoogleSheets(options: ExportOptions): Promise<ExportResult> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    throw new Error('Google authentication required. Please sign in with Google first.');
  }

  const { query, pics, maxAmount = 100, customTitle, existingSpreadsheetId } = options;
  const sheetTitle = customTitle || `PornPics - ${query} (${pics.length} of ${maxAmount})`;

  let spreadsheetId = existingSpreadsheetId?.trim();
  if (spreadsheetId) {
    const match = spreadsheetId.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (match) {
      spreadsheetId = match[1];
    }
  }

  let spreadsheetUrl = '';
  let targetTabName = 'PornPics Search Results';
  let targetSheetId = 0;

  if (!spreadsheetId) {
    // 1. Create a brand new Google Spreadsheet
    const createResponse = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: {
          title: sheetTitle,
        },
        sheets: [
          {
            properties: {
              title: targetTabName,
              gridProperties: {
                frozenRowCount: 6,
              },
            },
          },
        ],
      }),
    });

    if (!createResponse.ok) {
      const errData = await createResponse.json().catch(() => ({}));
      throw new Error(
        errData.error?.message || `Failed to create Google Sheet (${createResponse.status})`
      );
    }

    const createdData = await createResponse.json();
    spreadsheetId = createdData.spreadsheetId;
    targetSheetId = createdData.sheets?.[0]?.properties?.sheetId ?? 0;
    spreadsheetUrl = createdData.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
  } else {
    spreadsheetUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

    // Check existing sheets in the spreadsheet
    try {
      const metaRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      if (metaRes.ok) {
        const meta = await metaRes.json();
        const existingSheets = meta.sheets || [];
        const found = existingSheets.find(
          (s: any) => s.properties?.title === targetTabName
        );

        if (found) {
          targetSheetId = found.properties.sheetId;
        } else {
          // Add a new tab named 'PornPics Search Results'
          const addTabRes = await fetch(
            `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
            {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                requests: [
                  {
                    addSheet: {
                      properties: {
                        title: targetTabName,
                        gridProperties: {
                          frozenRowCount: 6,
                        },
                      },
                    },
                  },
                ],
              }),
            }
          );

          if (addTabRes.ok) {
            const addData = await addTabRes.json();
            targetSheetId = addData.replies?.[0]?.addSheet?.properties?.sheetId ?? 0;
          } else if (existingSheets[0]?.properties?.title) {
            // Fallback to the first existing tab
            targetTabName = existingSheets[0].properties.title;
            targetSheetId = existingSheets[0].properties.sheetId ?? 0;
          }
        }
      }
    } catch {
      // Non-fatal metadata check
    }
  }

  // 2. Prepare structured data values
  const now = new Date();
  const dateStr = now.toLocaleDateString() + ' ' + now.toLocaleTimeString();

  const values: any[][] = [
    ['Multi-Site Adult Glamour Search Results & Picture URLs Export', '', '', '', '', '', '', '', ''],
    ['Search Keyword:', query, '', 'Export Date & Time:', dateStr, '', '', '', ''],
    [
      'Site Amount of Pics:',
      `${pics.length} out of ${maxAmount}`,
      '',
      'Source Websites:',
      'PornPics.com, BabeSource.com, SexHD.pics',
      '',
      '',
      '',
      '',
    ],
    [
      'Total Pictures Exported:',
      pics.length,
      '',
      'Status:',
      'Success (High-Resolution URLs Extracted)',
      '',
      '',
      '',
      '',
    ],
    [], // Row 5 is blank separator
    [
      '#',
      'Preview (Image Formula)',
      'Direct Picture URL (High-Res)',
      'Thumbnail URL',
      'Picture Title / Description',
      'Source Website',
      'Orientation',
      'Gallery Source Page',
      'Site Amount Info',
    ],
  ];

  pics.forEach((pic, i) => {
    // `=IMAGE("url", 1)` scales the image inside cell keeping aspect ratio
    const previewFormula = pic.thumbnailUrl ? `=IMAGE("${pic.thumbnailUrl}", 1)` : '';
    const siteName =
      pic.sourceSiteName ||
      (pic.sourceSite === 'babesource'
        ? 'BabeSource'
        : pic.sourceSite === 'sexhd'
        ? 'SexHD.pics'
        : pic.sourceSite === 'imported'
        ? 'CDN Import'
        : 'PornPics');

    values.push([
      i + 1,
      previewFormula,
      pic.pictureUrl,
      pic.thumbnailUrl,
      pic.customName || pic.title,
      siteName,
      pic.orientation || 'Portrait',
      pic.galleryUrl || 'Direct CDN Import',
      `${pics.length} / ${maxAmount}`,
    ]);
  });

  const range = `'${targetTabName}'!A1:I${values.length}`;

  // 3. Write rows with USER_ENTERED so formulas like =IMAGE() are evaluated
  const writeResponse = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      range
    )}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values,
      }),
    }
  );

  if (!writeResponse.ok) {
    const errData = await writeResponse.json().catch(() => ({}));
    throw new Error(
      errData.error?.message || `Failed to write values into Google Sheet (${writeResponse.status})`
    );
  }

  // 4. Polish formatting via batchUpdate (header styles, column widths, row heights)
  try {
    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          // Format Banner title (Row 1)
          {
            repeatCell: {
              range: {
                sheetId: targetSheetId,
                startRowIndex: 0,
                endRowIndex: 1,
                startColumnIndex: 0,
                endColumnIndex: 9,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.1, green: 0.1, blue: 0.15 },
                  textFormat: {
                    foregroundColor: { red: 1, green: 0.85, blue: 0.4 },
                    fontSize: 13,
                    bold: true,
                  },
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat)',
            },
          },
          // Format Info labels (Rows 2-4)
          {
            repeatCell: {
              range: {
                sheetId: targetSheetId,
                startRowIndex: 1,
                endRowIndex: 4,
                startColumnIndex: 0,
                endColumnIndex: 9,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.95, green: 0.96, blue: 0.98 },
                  textFormat: {
                    fontSize: 10,
                  },
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat)',
            },
          },
          // Format Table Header (Row 6, index 5)
          {
            repeatCell: {
              range: {
                sheetId: targetSheetId,
                startRowIndex: 5,
                endRowIndex: 6,
                startColumnIndex: 0,
                endColumnIndex: 9,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.2, green: 0.15, blue: 0.3 },
                  textFormat: {
                    foregroundColor: { red: 1, green: 1, blue: 1 },
                    fontSize: 10,
                    bold: true,
                  },
                  horizontalAlignment: 'CENTER',
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)',
            },
          },
          // Set column widths: Col B (Image) width 130px, Col C & D (URLs) 260px
          {
            updateDimensionProperties: {
              range: {
                sheetId: targetSheetId,
                dimension: 'COLUMNS',
                startIndex: 1,
                endIndex: 2,
              },
              properties: {
                pixelSize: 130,
              },
              fields: 'pixelSize',
            },
          },
          {
            updateDimensionProperties: {
              range: {
                sheetId: targetSheetId,
                dimension: 'COLUMNS',
                startIndex: 2,
                endIndex: 4,
              },
              properties: {
                pixelSize: 260,
              },
              fields: 'pixelSize',
            },
          },
          {
            updateDimensionProperties: {
              range: {
                sheetId: targetSheetId,
                dimension: 'COLUMNS',
                startIndex: 4,
                endIndex: 7,
              },
              properties: {
                pixelSize: 220,
              },
              fields: 'pixelSize',
            },
          },
          // Set row heights for picture previews (Rows 7..N to 75px)
          {
            updateDimensionProperties: {
              range: {
                sheetId: targetSheetId,
                dimension: 'ROWS',
                startIndex: 6,
                endIndex: values.length,
              },
              properties: {
                pixelSize: 75,
              },
              fields: 'pixelSize',
            },
          },
        ],
      }),
    });
  } catch (formatErr) {
    console.warn('Batch format update warning:', formatErr);
  }

  return {
    spreadsheetId: spreadsheetId || '',
    spreadsheetUrl,
    title: sheetTitle,
    rowCount: pics.length,
  };
}
