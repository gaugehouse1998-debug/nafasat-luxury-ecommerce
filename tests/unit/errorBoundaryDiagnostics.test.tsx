import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBoundary } from '../../src/components/common/ErrorBoundary';
import {
  redactSensitiveText,
  createDiagnosticRef,
  isPreviewHost,
} from '../../src/utils/diagnostics';

const ThrowingView: React.FC<{ shouldThrow: boolean }> = ({ shouldThrow }) => {
  if (shouldThrow) {
    throw new Error(
      'Sensitive crash for user@example.com key=AIzaSyDummyKeyValue1234567890abcdef "password":"SecretPassword123!"'
    );
  }
  return <div>Nafasat Storefront Mounted</div>;
};

describe('ErrorBoundary and Safe Diagnostics', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('redacts emails, Firebase API keys, Bearer/JWT tokens, and password fields', () => {
    const sample =
      'email=patron@example.com apiKey=AIzaSyFakeKey12345678901234567890 Authorization=Bearer abcdef12345 jwt=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature "password":"TopSecretPassword!"';
    const redacted = redactSensitiveText(sample);

    expect(redacted).not.toContain('patron@example.com');
    expect(redacted).not.toContain('AIzaSyFakeKey12345678901234567890');
    expect(redacted).not.toContain('abcdef12345');
    expect(redacted).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(redacted).not.toContain('TopSecretPassword!');
    expect(redacted).toContain('[redacted-email]');
    expect(redacted).toContain('[redacted-key]');
    expect(redacted).toContain('[redacted-token]');
  });

  it('creates non-sensitive diagnostic references with expected prefix', () => {
    const refId = createDiagnosticRef();
    expect(refId).toMatch(/^NFS-[A-Z0-9]{1,4}-\d{4}$/);
  });

  it('renders branded fallback without leaking stack traces or PII and supports Retry recovery', async () => {
    const user = userEvent.setup();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    let shouldThrow = true;
    const ControlledChild: React.FC = () => <ThrowingView shouldThrow={shouldThrow} />;

    render(
      <ErrorBoundary>
        <ControlledChild />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Nafasat is temporarily unavailable' })
    ).toBeInTheDocument();
    expect(screen.getByTestId('diagnostic-ref')).toHaveTextContent(/NFS-/);
    expect(screen.queryByText(/user@example\.com/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/SecretPassword123/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/AIzaSyDummyKeyValue/i)).not.toBeInTheDocument();

    // Console received redacted diagnostics only
    expect(errorSpy).toHaveBeenCalled();
    const loggedPayload = JSON.stringify(errorSpy.mock.calls);
    expect(loggedPayload).not.toContain('user@example.com');
    expect(loggedPayload).not.toContain('SecretPassword123!');
    expect(loggedPayload).not.toContain('AIzaSyDummyKeyValue1234567890abcdef');

    // Retry clears fallback once underlying issue resolves
    shouldThrow = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByText('Nafasat Storefront Mounted')).toBeInTheDocument();
  });

  it('identifies GitHub Pages preview mode only via github.io host or VITE_PREVIEW_ONLY', () => {
    expect(isPreviewHost()).toBe(false);
    vi.stubEnv('VITE_PREVIEW_ONLY', 'true');
    expect(isPreviewHost()).toBe(true);
  });
});
