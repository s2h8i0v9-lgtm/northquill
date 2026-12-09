export type RequirementStatus = "Met" | "Partly" | "Not shown";

export type DecisionOption = "Advance" | "Hold" | "Reject";

export type ReviewerRole = "Recruiter" | "Hiring manager";

export interface RequirementEvaluation {
  requirement: string;
  status: RequirementStatus;
  evidence_quote: string;
  quoteRemoved?: boolean;
}

export interface AnalysisResult {
  requirements: RequirementEvaluation[];
  suggestion: DecisionOption;
  suggestion_reason: string;
  interview_questions: [string, string, string];
  inventedQuotesRemoved: number;
  redactedResume: string;
  hiddenCount: number;
}

export interface NameSwapRow {
  name: string;
  suggestion?: DecisionOption;
  metCount?: number;
  partlyCount?: number;
  notShownCount?: number;
  requirements?: { requirement: string; status: RequirementStatus }[];
  isBaseline?: boolean;
  sameAsFirst?: "Yes" | "No";
  changedRequirements?: string[];
  error?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  reviewerRole: ReviewerRole;
  candidateId: string;
  aiSuggestion: DecisionOption;
  humanDecision: DecisionOption;
  reason: string;
  override: "Yes" | "No";
  decisionNoticeDue: string;
}

export type PostingCheckStatus = "OK" | "ISSUE" | "SUGGESTION";

export interface PostingCheckItem {
  rule: string;
  result: PostingCheckStatus;
  quote: string;
  explanation: string;
  source: "code" | "ai";
  quoteRemoved?: boolean;
}

export interface JobPostingCheckResponse {
  checks: PostingCheckItem[];
  issuesCount: number;
  suggestionsCount: number;
}
