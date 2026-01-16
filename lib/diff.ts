export type DiffLine = {
  type: "same" | "add" | "remove";
  line: string;
};

const MAX_SUMMARY_LINES = 400;

export function diffLines(before: string, after: string): DiffLine[] {
  const beforeLines = normalizeLines(before);
  const afterLines = normalizeLines(after);
  const dp = buildLcsTable(beforeLines, afterLines);

  const result: DiffLine[] = [];
  let i = beforeLines.length;
  let j = afterLines.length;

  while (i > 0 && j > 0) {
    if (beforeLines[i - 1] === afterLines[j - 1]) {
      result.push({ type: "same", line: beforeLines[i - 1] });
      i -= 1;
      j -= 1;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      result.push({ type: "remove", line: beforeLines[i - 1] });
      i -= 1;
    } else {
      result.push({ type: "add", line: afterLines[j - 1] });
      j -= 1;
    }
  }

  while (i > 0) {
    result.push({ type: "remove", line: beforeLines[i - 1] });
    i -= 1;
  }

  while (j > 0) {
    result.push({ type: "add", line: afterLines[j - 1] });
    j -= 1;
  }

  return result.reverse();
}

export function summarizeDiff(before: string, after: string) {
  const beforeLines = normalizeLines(before);
  const afterLines = normalizeLines(after);

  if (
    beforeLines.length > MAX_SUMMARY_LINES ||
    afterLines.length > MAX_SUMMARY_LINES
  ) {
    return "Auto change detected. Diff summary skipped due to size.";
  }

  const diff = diffLines(before, after);
  const added = diff.filter((line) => line.type === "add").length;
  const removed = diff.filter((line) => line.type === "remove").length;

  return `Auto change detected.\nAdded lines: ${added}\nRemoved lines: ${removed}`;
}

function normalizeLines(text: string) {
  if (!text) return [];
  return text.replace(/\r\n/g, "\n").split("\n");
}

function buildLcsTable(beforeLines: string[], afterLines: string[]) {
  const rows = beforeLines.length;
  const cols = afterLines.length;
  const dp: number[][] = Array.from({ length: rows + 1 }, () =>
    new Array(cols + 1).fill(0)
  );

  for (let i = 1; i <= rows; i += 1) {
    for (let j = 1; j <= cols; j += 1) {
      if (beforeLines[i - 1] === afterLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  return dp;
}
