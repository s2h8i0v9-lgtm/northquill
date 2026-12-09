export interface BiasShieldOutput {
  redactedText: string;
  hiddenCount: number;
}

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

const PHONE_REGEX =
  /(?<!\d)(?:\+\d{1,3}[\s.-]?)?(?:\(\d{3}\)[\s.-]?\d{3}[\s.-]?\d{4}|\d{3}[\s.-]\d{3}[\s.-]\d{4})(?!\d)|(?<!\d)\+\d{1,3}[\s.-]\d{1,4}[\s.-]\d{3,4}[\s.-]\d{3,4}(?!\d)/g;

const EDUCATION_LINE_REGEX = /^\s*Education:/i;

export function applyBiasShield(
  rawResume: string,
  headerReplacement = "[Header hidden by bias shield]"
): BiasShieldOutput {
  const normalized = rawResume.replace(/\r\n/g, "\n");
  if (normalized.trim().length === 0) {
    return { redactedText: "", hiddenCount: 0 };
  }

  const lines = normalized.split("\n");
  let hiddenCount = 0;

  // Replace the first non-empty line (the resume header: name, contact, location, personal details)
  const firstNonEmptyIdx = lines.findIndex((line) => line.trim().length > 0);
  if (firstNonEmptyIdx !== -1) {
    lines[firstNonEmptyIdx] = headerReplacement;
    hiddenCount += 1;
  }

  // Replace any line starting with "Education:" and redact emails/phones on remaining lines
  const processedLines = lines.map((line, index) => {
    if (index === firstNonEmptyIdx) {
      return line;
    }

    if (EDUCATION_LINE_REGEX.test(line)) {
      hiddenCount += 1;
      return "Education: [hidden by bias shield]";
    }

    let updated = line.replace(EMAIL_REGEX, () => {
      hiddenCount += 1;
      return "[email hidden]";
    });

    updated = updated.replace(PHONE_REGEX, () => {
      hiddenCount += 1;
      return "[phone hidden]";
    });

    return updated;
  });

  return {
    redactedText: processedLines.join("\n"),
    hiddenCount,
  };
}
