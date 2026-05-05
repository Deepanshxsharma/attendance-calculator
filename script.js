/* ============================================================
   Attendance Calculator — JavaScript Logic
   Attendance calculation, validation, dark-mode, and screenshot OCR.
   ============================================================ */

// ──────────────── DOM References ────────────────
const totalClassesInput    = document.getElementById('totalClasses');
const attendedClassesInput = document.getElementById('attendedClasses');
const attendanceError      = document.getElementById('attendanceError');
const attendanceResult     = document.getElementById('attendanceResult');
const attendancePercent    = document.getElementById('attendancePercent');
const attendanceStatus     = document.getElementById('attendanceStatus');
const attendanceBar        = document.getElementById('attendanceBar');
const attendanceAdvisory   = document.getElementById('attendanceAdvisory');
const courseInsights       = document.getElementById('courseInsights');
const insightsSummary      = document.getElementById('insightsSummary');
const insightsNote         = document.getElementById('insightsNote');
const subjectInsights      = document.getElementById('subjectInsights');
const riskPill             = document.getElementById('riskPill');

const darkToggle           = document.getElementById('darkToggle');
const toggleIcon           = document.getElementById('toggleIcon');

// Drop-zone references
const dropZone             = document.getElementById('dropZone');
const fileInput            = document.getElementById('fileInput');
const dropPrompt           = document.getElementById('dropPrompt');
const dropPreview          = document.getElementById('dropPreview');
const previewImg           = document.getElementById('previewImg');
const removeImgBtn         = document.getElementById('removeImgBtn');
const browseBtn            = document.getElementById('browseBtn');

// Drop-zone loading reference
const dropLoading          = document.getElementById('dropLoading');

// OCR result display reference
const ocrResultBox         = document.getElementById('ocrResultBox');
const ocrRawText           = document.getElementById('ocrRawText');
const ocrToggleBtn         = document.getElementById('ocrToggleBtn');

const TARGET_ATTENDANCE = 75;

// ──────────────── Initialisation ────────────────

function init() {
  loadDarkModePreference();
  initDropZone();
}

document.addEventListener('DOMContentLoaded', init);

// ──────────────── Dark Mode ────────────────

darkToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  toggleIcon.textContent = isDark ? '☀️' : '🌙';
  localStorage.setItem('darkMode', isDark ? 'true' : 'false');
});

function loadDarkModePreference() {
  const saved = localStorage.getItem('darkMode');
  if (saved === 'true') {
    document.body.classList.add('dark');
    toggleIcon.textContent = '☀️';
  }
}

// ──────────────── Drag & Drop Screenshot ────────────────

function initDropZone() {
  dropZone.addEventListener('click', (e) => {
    if (e.target.closest('.drop-remove') || e.target.closest('.drop-preview')) return;
    fileInput.click();
  });

  browseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length > 0) {
      handleFile(fileInput.files[0]);
    }
  });

  // Drag events
  let dragCounter = 0;

  dropZone.addEventListener('dragenter', (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter++;
    dropZone.classList.add('drag-over');
  });

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });

  dropZone.addEventListener('dragleave', (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter--;
    if (dragCounter <= 0) {
      dragCounter = 0;
      dropZone.classList.remove('drag-over');
    }
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter = 0;
    dropZone.classList.remove('drag-over');

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.type.startsWith('image/')) {
        handleFile(file);
      } else {
        attendanceError.textContent = '⚠️ Please upload an image file (PNG, JPG, etc.)';
      }
    }
  });

  removeImgBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    clearPreview();
  });

  if (ocrToggleBtn) {
    ocrToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (ocrRawText.classList.contains('hidden')) {
        ocrRawText.classList.remove('hidden');
        ocrToggleBtn.textContent = 'Hide OCR Text ▲';
      } else {
        ocrRawText.classList.add('hidden');
        ocrToggleBtn.textContent = 'Show OCR Text ▼';
      }
    });
  }
}

/**
 * Read an image file, show preview, and run OCR.
 */
function handleFile(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const imageData = e.target.result;
    previewImg.src = imageData;
    dropPrompt.classList.add('hidden');
    dropPreview.classList.remove('hidden');
    runOCR(imageData);
  };
  reader.readAsDataURL(file);
}

/**
 * Run Tesseract.js OCR and extract attendance numbers.
 */
async function runOCR(imageData) {
  dropLoading.classList.remove('hidden');
  attendanceError.textContent = '';
  clearCourseInsights();
  if (ocrResultBox) ocrResultBox.classList.add('hidden');

  try {
    const result = await Tesseract.recognize(imageData, 'eng', {
      logger: (info) => {
        if (info.status === 'recognizing text' && info.progress) {
          const loadingText = dropLoading.querySelector('.loading-text');
          if (loadingText) {
            loadingText.textContent = `Reading screenshot… ${Math.round(info.progress * 100)}%`;
          }
        }
      }
    });

    const text = result.data.text;
    console.log('OCR Raw Text:', text);

    // Show OCR raw text for debugging
    if (ocrResultBox && ocrRawText) {
      ocrRawText.textContent = text || '(No text detected)';
      ocrResultBox.classList.remove('hidden');
    }

    const subjects = parseCourseAttendance(text);

    if (subjects.length > 0) {
      const totals = calculateOverallTotals(subjects);

      totalClassesInput.value    = totals.total;
      attendedClassesInput.value = totals.attended;
      attendanceError.textContent = '';

      totalClassesInput.classList.add('input-pulse');
      attendedClassesInput.classList.add('input-pulse');
      setTimeout(() => {
        totalClassesInput.classList.remove('input-pulse');
        attendedClassesInput.classList.remove('input-pulse');
      }, 1500);

      calculateAttendance();
      renderCourseInsights(subjects);
      return;
    }

    const extracted = extractAttendanceNumbers(text);

    if (extracted) {
      totalClassesInput.value    = extracted.total;
      attendedClassesInput.value = extracted.attended;
      attendanceError.textContent = '';
      // Pulse the inputs to show they were auto-filled
      totalClassesInput.classList.add('input-pulse');
      attendedClassesInput.classList.add('input-pulse');
      setTimeout(() => {
        totalClassesInput.classList.remove('input-pulse');
        attendedClassesInput.classList.remove('input-pulse');
      }, 1500);
      calculateAttendance();
    } else {
      attendanceError.textContent = '⚠️ Could not extract attendance numbers. Please enter manually.';
    }
  } catch (err) {
    console.error('OCR Error:', err);
    attendanceError.textContent = '⚠️ OCR failed. Please enter numbers manually.';
  } finally {
    dropLoading.classList.add('hidden');
    const loadingText = dropLoading.querySelector('.loading-text');
    if (loadingText) loadingText.textContent = 'Reading your screenshot…';
  }
}

// ──────────────── Course-wise OCR Parser ────────────────

/**
 * Convert OCR text from a course-wise attendance table into subject objects.
 * The parser is intentionally simple for viva explanation:
 * 1. clean OCR text,
 * 2. collect lines that belong to one course code,
 * 3. read the first two class-count numbers as total and attended.
 */
function parseCourseAttendance(text) {
  const lines = cleanOCRLines(text);
  const rowBlocks = buildCourseRowBlocks(lines);

  return rowBlocks
    .map(parseCourseRow)
    .filter(Boolean)
    .sort((a, b) => a.percentage - b.percentage);
}

/**
 * Basic OCR cleanup: normalize punctuation, spacing, and common line noise.
 */
function cleanOCRLines(text) {
  if (!text) return [];

  return text
    .replace(/[|]/g, ' ')
    .replace(/[–—]/g, '-')
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(line => line.length > 0);
}

/**
 * Join wrapped subject rows. A new row starts when a course code appears.
 */
function buildCourseRowBlocks(lines) {
  const blocks = [];
  const codePattern = /\b(?:\d{2}[A-Z]{2,4}\d{3}[A-Z]?|CL)\b/i;
  let current = null;

  lines.forEach((line) => {
    const normalizedLine = fixLikelyCodeOCR(line);
    const lower = normalizedLine.toLowerCase();

    if (isTableHeaderLine(lower) || isTotalRow(lower)) {
      if (current) {
        blocks.push(current);
        current = null;
      }
      return;
    }

    if (codePattern.test(normalizedLine)) {
      if (current) blocks.push(current);
      current = normalizedLine;
      return;
    }

    if (current) {
      current += ' ' + normalizedLine;
    }
  });

  if (current) blocks.push(current);
  return blocks;
}

/**
 * Tesseract can confuse 1/I and 0/O inside compact course codes.
 */
function fixLikelyCodeOCR(line) {
  return line
    .replace(/\b2I([A-Z]{2,4}\d{3}[A-Z]?)\b/g, '21$1')
    .replace(/\b2L([A-Z]{2,4}\d{3}[A-Z]?)\b/g, '21$1')
    .replace(/\b2l([A-Z]{2,4}\d{3}[A-Z]?)\b/g, '21$1')
    .replace(/\b(\d{2}[A-Z]{2,4})O(\d{2}[A-Z]?)\b/g, '$10$2');
}

function isTableHeaderLine(lower) {
  return /course wise attendance|during the period|description|max\.?\s*hours|att\.?\s*hours|average|percentage|margin/.test(lower);
}

function isTotalRow(lower) {
  return /^total\b/.test(lower);
}

/**
 * Parse one row block into { code, name, total, attended, percentage }.
 */
function parseCourseRow(rowText) {
  const codeMatch = rowText.match(/\b(?:\d{2}[A-Z]{2,4}\d{3}[A-Z]?|CL)\b/i);
  if (!codeMatch) return null;

  const code = codeMatch[0].toUpperCase();
  const afterCode = rowText.slice(codeMatch.index + codeMatch[0].length).trim();
  const numberMatches = [...afterCode.matchAll(/-?\d+(?:\.\d+)?/g)];

  if (numberMatches.length < 2) return null;

  const total = safeInteger(numberMatches[0][0]);
  const attended = safeInteger(numberMatches[1][0]);
  if (!isValidClassPair(total, attended)) return null;

  const nameEndIndex = numberMatches[0].index;
  const name = cleanSubjectName(afterCode.slice(0, nameEndIndex)) || code;
  const percentage = calculatePercentage(attended, total);

  return {
    code,
    name,
    total,
    attended,
    percentage,
    needed: calculateClassesNeeded(attended, total),
    canMiss: calculateSafeMisses(attended, total)
  };
}

function safeInteger(value) {
  const number = Number(String(value).replace(/[^\d.-]/g, ''));
  if (!Number.isFinite(number)) return NaN;
  return Math.round(number);
}

function isValidClassPair(total, attended) {
  return Number.isInteger(total)
    && Number.isInteger(attended)
    && total > 0
    && attended >= 0
    && attended <= total
    && total <= 5000;
}

function cleanSubjectName(name) {
  return name
    .replace(/[_:;.,]+$/g, '')
    .replace(/\s+-\s+/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ──────────────── Attendance Math Helpers ────────────────

function calculatePercentage(attended, total) {
  if (total <= 0) return 0;
  return (attended / total) * 100;
}

/**
 * Minimum X where (attended + X) / (total + X) >= 75%.
 */
function calculateClassesNeeded(attended, total) {
  const target = TARGET_ATTENDANCE / 100;
  if (calculatePercentage(attended, total) >= TARGET_ATTENDANCE) return 0;
  return Math.ceil(((target * total) - attended) / (1 - target));
}

/**
 * Maximum X where attended / (total + X) >= 75%.
 */
function calculateSafeMisses(attended, total) {
  const target = TARGET_ATTENDANCE / 100;
  const misses = Math.floor((attended / target) - total);
  return Math.max(0, misses);
}

function calculateOverallTotals(subjects) {
  return subjects.reduce((totals, subject) => {
    totals.total += subject.total;
    totals.attended += subject.attended;
    return totals;
  }, { total: 0, attended: 0 });
}

/**
 * Extract total and attended class numbers from OCR text.
 * Uses multiple strategies to handle various screenshot formats,
 * including college portal attendance tables with a "Total" summary row.
 */
function extractAttendanceNumbers(text) {
  if (!text || text.trim().length === 0) return null;

  const subjects = parseCourseAttendance(text);
  if (subjects.length > 0) {
    return calculateOverallTotals(subjects);
  }

  const lower = text.toLowerCase();
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);

  // ─── Strategy 1 (NEW): "Total" summary row — college portal tables ───
  // Matches table rows like:  Total  455  337  118  74.07  7.25  75  13
  // The first two large integers are max_hours (total) and att_hours (attended).
  for (const line of lines) {
    const lineLower = line.toLowerCase().trim();

    // Line must contain the word "total" (but skip pure header labels)
    if (!/\btotal\b/i.test(lineLower)) continue;
    if (/^\s*total\s*percentage\s*$/i.test(lineLower)) continue;

    // Strip decimal numbers (74.07 → blank) so they don't split into 74 and 07
    const cleanLine = line.replace(/\d+\.\d+/g, ' ');
    const integers = cleanLine.match(/\d+/g);

    if (integers && integers.length >= 2) {
      // Keep only reasonable class-count numbers (> 10 to skip margins/codes, ≤ 5000)
      const nums = integers.map(Number).filter(n => n > 10 && n <= 5000);
      if (nums.length >= 2) {
        // First two large ints on the row = max_hours, att_hours
        const bigger  = Math.max(nums[0], nums[1]);
        const smaller = Math.min(nums[0], nums[1]);
        if (bigger > 0 && smaller > 0 && smaller <= bigger) {
          return { total: bigger, attended: smaller };
        }
      }
    }
  }

  // ─── Strategy 2: "total" + "attended/present/att" keyword pairs ───
  const totalMatch    = lower.match(/total\s*(?:classes|periods|lectures|hrs|hours)?[:\s—\-=]*(\d+)/i);
  const attendedMatch = lower.match(/(attended|present|att(?:ended|endance)?)\s*(?:classes|periods|lectures|hrs|hours)?[:\s—\-=]*(\d+)/i);
  if (totalMatch && attendedMatch) {
    const total    = parseInt(totalMatch[1], 10);
    const attended = parseInt(attendedMatch[2], 10);
    if (total > 0 && attended >= 0 && attended <= total) {
      return { total, attended };
    }
  }

  // ─── Strategy 3: "max" + "att" keyword pairs (table column headers) ───
  const maxMatch = lower.match(/max(?:imum)?\.?\s*(?:classes|periods|lectures|hrs|hours)?[:\s—\-=]*(\d+)/i);
  const attMatch = lower.match(/att\.?\s*(?:classes|periods|lectures|hrs|hours)?[:\s—\-=]*(\d+)/i);
  if (maxMatch && attMatch) {
    const total    = parseInt(maxMatch[1], 10);
    const attended = parseInt(attMatch[1], 10);
    if (total > 0 && attended >= 0 && attended <= total) {
      return { total, attended };
    }
  }

  // ─── Strategy 4: percentage + total → compute attended ───
  const percMatch = lower.match(/(percentage|%|attendance\s*%?)[:\s—\-=]*(\d+\.?\d*)\s*%?/i);
  const totalOnlyMatch = lower.match(/total[:\s—\-=]*(\d+)/i);
  if (percMatch && totalOnlyMatch) {
    const perc  = parseFloat(percMatch[2]);
    const total = parseInt(totalOnlyMatch[1], 10);
    if (perc > 0 && perc <= 100 && total > 0) {
      const attended = Math.round((perc / 100) * total);
      return { total, attended };
    }
  }

  // ─── Strategy 5: "X / Y" or "X out of Y" ratio format ───
  const ratioMatch = lower.match(/(\d+)\s*(?:\/|out\s*of)\s*(\d+)/);
  if (ratioMatch) {
    const a = parseInt(ratioMatch[1], 10);
    const b = parseInt(ratioMatch[2], 10);
    if (b > 0 && a <= b) return { total: b, attended: a };
    if (a > 0 && b <= a) return { total: a, attended: b };
  }

  // ─── Strategy 6: Two numbers on the same line ───
  for (const line of lines) {
    const nums = line.match(/\d+/g);
    if (nums && nums.length === 2) {
      const n1 = parseInt(nums[0], 10);
      const n2 = parseInt(nums[1], 10);
      if (n1 > 0 && n2 > 0) {
        const total    = Math.max(n1, n2);
        const attended = Math.min(n1, n2);
        if (attended <= total && total <= 5000) {
          return { total, attended };
        }
      }
    }
  }

  // ─── Strategy 7: Pick the two biggest reasonable numbers across all text ───
  const allNums = text.match(/\d+/g);
  if (allNums && allNums.length >= 2) {
    const nums = [...new Set(allNums.map(Number))]
      .filter(n => n > 0 && n <= 5000)
      .sort((a, b) => b - a);
    if (nums.length >= 2) {
      return { total: nums[0], attended: nums[1] };
    }
  }

  return null;
}

// ──────────────── Course-wise Insight UI ────────────────

function renderCourseInsights(subjects) {
  const totals = calculateOverallTotals(subjects);
  const overallPercentage = calculatePercentage(totals.attended, totals.total);
  const safeBunks = calculateSafeMisses(totals.attended, totals.total);
  const atRiskCount = subjects.filter(subject => subject.percentage < TARGET_ATTENDANCE).length;

  riskPill.textContent = `${atRiskCount} at risk`;
  riskPill.className = 'risk-pill ' + (atRiskCount > 0 ? 'danger' : 'safe');

  insightsSummary.innerHTML = '';
  insightsSummary.appendChild(createSummaryTile(
    'Overall attendance',
    `${formatPercent(overallPercentage)}%`,
    `Your overall attendance is ${formatPercent(overallPercentage)}%`
  ));
  insightsSummary.appendChild(createSummaryTile(
    'Safe bunk count',
    String(safeBunks),
    `You can miss ${safeBunks} more classes overall`
  ));

  insightsNote.textContent = subjects.length > 1
    ? 'Subjects are sorted from lowest attendance to highest attendance.'
    : 'OCR found one subject row in the screenshot.';

  subjectInsights.innerHTML = '';
  subjects.forEach((subject) => {
    subjectInsights.appendChild(createSubjectCard(subject));
  });

  courseInsights.classList.remove('hidden');
  courseInsights.classList.add('show');
}

function createSummaryTile(label, value, text) {
  const tile = document.createElement('div');
  tile.className = 'summary-tile';

  const labelEl = document.createElement('span');
  labelEl.textContent = label;

  const valueEl = document.createElement('strong');
  valueEl.textContent = value;

  const textEl = document.createElement('p');
  textEl.textContent = text;

  tile.append(labelEl, valueEl, textEl);
  return tile;
}

function createSubjectCard(subject) {
  const isSafe = subject.percentage >= TARGET_ATTENDANCE;
  const card = document.createElement('article');
  card.className = 'subject-card ' + (isSafe ? 'safe' : 'danger');

  const header = document.createElement('div');
  header.className = 'subject-card-header';

  const titleWrap = document.createElement('div');
  const code = document.createElement('span');
  code.className = 'subject-code';
  code.textContent = subject.code;

  const title = document.createElement('h4');
  title.textContent = subject.name;

  titleWrap.append(code, title);

  const percentage = document.createElement('strong');
  percentage.className = 'subject-percent';
  percentage.textContent = `${formatPercent(subject.percentage)}%`;

  header.append(titleWrap, percentage);

  const stats = document.createElement('p');
  stats.className = 'subject-stats';
  stats.textContent = `${subject.attended} attended out of ${subject.total} total classes`;

  const message = document.createElement('p');
  message.className = 'subject-message';
  message.textContent = isSafe
    ? `You can miss ${subject.canMiss} classes and still stay above 75%`
    : `You need to attend ${subject.needed} more classes to reach 75%`;

  card.append(header, stats, message);
  return card;
}

function clearCourseInsights() {
  if (!courseInsights) return;

  courseInsights.classList.add('hidden');
  courseInsights.classList.remove('show');
  insightsSummary.innerHTML = '';
  subjectInsights.innerHTML = '';
  insightsNote.textContent = '';
  riskPill.textContent = '0 at risk';
  riskPill.className = 'risk-pill';
}

function formatPercent(value) {
  return value.toFixed(2);
}

/**
 * Clear the screenshot preview.
 */
function clearPreview() {
  previewImg.src = '';
  dropPreview.classList.add('hidden');
  dropLoading.classList.add('hidden');
  dropPrompt.classList.remove('hidden');
  fileInput.value = '';
  if (ocrResultBox) ocrResultBox.classList.add('hidden');
  clearCourseInsights();
}

// ──────────────── Attendance Calculator ────────────────

/**
 * Validate inputs and calculate attendance percentage.
 */
function calculateAttendance() {
  attendanceError.textContent = '';
  attendanceResult.classList.add('hidden');
  attendanceResult.classList.remove('show');

  const total    = parseInt(totalClassesInput.value, 10);
  const attended = parseInt(attendedClassesInput.value, 10);

  if (isNaN(total) || isNaN(attended)) {
    attendanceError.textContent = '⚠️ Please enter valid numbers for both fields.';
    return;
  }
  if (total < 0 || attended < 0) {
    attendanceError.textContent = '⚠️ Values cannot be negative.';
    return;
  }
  if (total === 0) {
    attendanceError.textContent = '⚠️ Total classes must be greater than zero.';
    return;
  }
  if (attended > total) {
    attendanceError.textContent = '⚠️ Attended classes cannot exceed total classes.';
    return;
  }

  const percentage = ((attended / total) * 100).toFixed(2);

  attendancePercent.textContent = percentage + '%';

  const isGood = percentage >= 75;
  attendanceStatus.textContent = isGood ? '✅ Good Attendance' : '⚠️ Low Attendance';
  attendanceStatus.className   = 'result-status ' + (isGood ? 'good' : 'warning');
  attendanceAdvisory.textContent = isGood
    ? `You can miss ${calculateSafeMisses(attended, total)} classes and still stay above 75%`
    : `You need to attend ${calculateClassesNeeded(attended, total)} more classes to reach 75%`;

  attendanceBar.className = 'progress-bar-fill ' + (isGood ? 'bar-good' : 'bar-warning');
  attendanceBar.style.width = '0%';

  attendanceResult.classList.remove('hidden');
  attendanceResult.classList.add('show');

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      attendanceBar.style.width = Math.min(percentage, 100) + '%';
    });
  });
}

/**
 * Reset the attendance calculator.
 */
function resetAttendance() {
  totalClassesInput.value    = '';
  attendedClassesInput.value = '';
  attendanceError.textContent = '';
  attendanceResult.classList.add('hidden');
  attendanceResult.classList.remove('show');
  attendanceBar.style.width = '0%';
  attendanceAdvisory.textContent = '';
  clearPreview();
}
