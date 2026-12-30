import { z } from 'zod';

// Only these exact values may cross a verification command boundary. Never
// forward child buffers, assertion details, nested causes or parser messages.
const codes = new Set([
  'API_TIMEOUT',
  'API_SIZE',
  'API_UNAVAILABLE',
  'INVALID_RESPONSE',
  'API_PATH',
  'APPROVED_REPOSITORY',
  'APPROVED_READ_ACCESS',
  'REVIEW_RECORD_SIZE',
  'ADVISORY_READ',
  'COMMENT_LIST',
  'CURRENT_ADVISORY',
  'STALE_ATTEMPT',
  'RUN_PROVENANCE',
  'PR_PROVENANCE',
  'DEMO_FIXTURE',
  'FIRST_CAPTURE_ONLY',
  'ORIGINAL_UPLOAD',
  'ARTIFACT_IDENTITY',
  'ARTIFACT_SIZE',
  'RECEIPT_DIGEST',
  'ARCHIVE_INTEGRITY',
  'ARCHIVE_DIRECTORY',
  'ARCHIVE_ENTRY',
  'ARCHIVE_LOCAL',
  'ARCHIVE_DESCRIPTOR',
  'ARCHIVE_SIZES',
  'ARCHIVE_CONTENT',
  'BLOB_INTEGRITY',
  'DEMO_VERDICT',
  'HOSTED_ASSERTION',
  'ARCHIVED_RECEIPT_DRIFT',
  'PROJECTION_DRIFT',
  'PAGES_DEPLOYMENT',
  'PUBLIC_TYPE',
  'INVENTORY_DIGEST',
  'DEPLOYMENT_RUN',
  'DIST_DRIFT',
  'CORRECTED_EVIDENCE_DRIFT',
  'PUBLIC_BYTES',
  'PUBLIC_LENGTH',
  'PUBLIC_ASSET',
  'PUBLIC_SOURCE_LINK',
  'RELEASE_CHILD_FAILED',
  'RELEASE_TIMEOUT',
  'RELEASE_SIZE',
  'RELEASE_DIRTY',
]);

export function childFailure(error: unknown) {
  if (error instanceof Error && 'code' in error) {
    if (error.code === 'ETIMEDOUT') return 'TIMEOUT';
    if (error.code === 'ENOBUFS') return 'SIZE';
  }
  return 'UNAVAILABLE';
}

// Deliberately discard the original cause, which can carry both child streams.
export function sanitizedError(code: string) {
  return new Error(codes.has(code) ? code : 'VERIFICATION_FAILED');
}

function publicCode(error: unknown) {
  if (error instanceof z.ZodError || error instanceof SyntaxError)
    return 'INVALID_RESPONSE';
  if (error instanceof Error && codes.has(error.message)) return error.message;
  return 'VERIFICATION_FAILED';
}

export async function runVerification(run: () => void | Promise<void>) {
  try {
    await run();
  } catch (error) {
    console.error(publicCode(error));
    process.exitCode = 1;
  }
}
