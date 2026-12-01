const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const FIREBASE_KEY_REGEX = /AIza[0-9A-Za-z_-]{20,}/g;
const BEARER_TOKEN_REGEX = /(Bearer\s+)[A-Za-z0-9._-]+/gi;
const JWT_REGEX = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const SENSITIVE_FIELD_REGEX =
  /("(?:password|token|secret|apiKey|accessToken|refreshToken|idToken|email|phone|whatsapp|addressLine)"\s*:\s*)"[^"]*"/gi;

let globalHandlersInstalled = false;

export function redactSensitiveText(raw: string): string {
  return raw
    .replace(FIREBASE_KEY_REGEX, '[redacted-key]')
    .replace(JWT_REGEX, '[redacted-token]')
    .replace(BEARER_TOKEN_REGEX, '$1[redacted-token]')
    .replace(EMAIL_REGEX, '[redacted-email]')
    .replace(SENSITIVE_FIELD_REGEX, '$1"[redacted]"');
}

export function createDiagnosticRef(): string {
  const ts = Date.now().toString(36).toUpperCase().slice(-4);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `NFS-${ts}-${rand}`;
}

export function extractSafeErrorSummary(error: unknown): {
  name: string;
  message: string;
  stack?: string;
} {
  if (error instanceof Error) {
    return {
      name: error.name || 'Error',
      message: redactSensitiveText(error.message || 'Unknown error'),
      stack: error.stack ? redactSensitiveText(error.stack) : undefined,
    };
  }
  return {
    name: 'UnknownError',
    message: redactSensitiveText(String(error ?? 'Unknown error')),
  };
}

export function logSafeDiagnostic(
  context: string,
  error: unknown,
  refId?: string
): string {
  const reference = refId || createDiagnosticRef();
  const summary = extractSafeErrorSummary(error);
  console.error(`[Nafasat Diagnostic ${reference}] ${context}:`, {
    name: summary.name,
    message: summary.message,
    ...(summary.stack ? { stack: summary.stack } : {}),
  });
  return reference;
}

export function installGlobalErrorHandlers(): void {
  if (globalHandlersInstalled || typeof window === 'undefined') {
    return;
  }
  globalHandlersInstalled = true;

  window.addEventListener('error', (event) => {
    const targetError = event.error || event.message || 'Window runtime error';
    logSafeDiagnostic('Uncaught window error', targetError);
  });

  window.addEventListener('unhandledrejection', (event) => {
    logSafeDiagnostic('Unhandled promise rejection', event.reason);
  });
}

export function isPreviewHost(): boolean {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_PREVIEW_ONLY === 'true') {
    return true;
  }
  if (typeof window === 'undefined') {
    return false;
  }
  return window.location.hostname.toLowerCase().endsWith('.github.io');
}
