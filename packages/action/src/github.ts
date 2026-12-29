import { z } from 'zod';
import { limit, requireCheck } from './archive.ts';
import { sha } from '../../core/src/contracts/records.ts';

export const integer = z.int().positive();
export const slug = z
  .string()
  .max(150)
  .regex(/^[a-z\d][a-z\d-]*\/[a-z\d_-][a-z\d._-]*$/i);
export interface Api {
  read(path: string, signal?: AbortSignal): Promise<unknown>;
  archive(id: number): Promise<Buffer>;
  write(path: string, method: 'PATCH' | 'POST', body: string): Promise<void>;
}
async function bounded(response: Response, max: number) {
  requireCheck(response.ok && response.body, 'API_RESPONSE');
  const chunks: Buffer[] = [];
  let total = 0;
  const reader = response.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      requireCheck(total <= max, 'API_SIZE');
      chunks.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel();
  }
  return Buffer.concat(chunks);
}
export function github(repository: string, token: string): Api {
  const root = 'https://api.github.com/repos/' + slug.parse(repository) + '/';
  const headers = {
    Authorization: 'Bearer ' + token,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const request = async (path: string, init?: RequestInit) => {
    // Only internal routes built from validated integers, SHAs and constants.
    requireCheck(
      !path.split('/').includes('..') && /^[A-Za-z0-9_/?=&.-]+$/.test(path),
      'API_PATH',
    );
    for (let attempt = 0; ; attempt++) {
      const response = await fetch(root + path, {
        ...init,
        headers,
        redirect: 'manual',
        signal: init?.signal
          ? AbortSignal.any([init.signal, AbortSignal.timeout(15000)])
          : AbortSignal.timeout(15000),
      });
      if (
        init?.method ||
        ![502, 503, 504].includes(response.status) ||
        attempt === 2
      )
        return response;
      await response.body?.cancel();
    }
  };
  return {
    async read(path, signal) {
      return JSON.parse(
        (
          await bounded(
            await request(path, signal ? { signal } : undefined),
            4 * limit,
          )
        ).toString('utf8'),
      ) as unknown;
    },
    async archive(id) {
      const response = await request(
        'actions/artifacts/' + integer.parse(id) + '/zip',
      );
      requireCheck(response.status === 302, 'ARCHIVE_REDIRECT');
      const url = new URL(response.headers.get('location') ?? '');
      requireCheck(
        url.protocol === 'https:' &&
          !url.username &&
          !url.password &&
          !url.port &&
          (url.hostname.endsWith('.blob.core.windows.net') ||
            url.hostname.endsWith('.actions.githubusercontent.com')),
        'ARCHIVE_HOST',
      );
      return bounded(
        await fetch(url, {
          redirect: 'error',
          signal: AbortSignal.timeout(30000),
        }),
        limit + 1024,
      );
    },
    async write(path, method, body) {
      const result = await request(path, {
        method,
        body: JSON.stringify({ body }),
      });
      requireCheck(result.ok, 'PUBLICATION_FAILED');
      await result.body?.cancel();
    },
  };
}

export const repo = z.object({ id: integer, full_name: slug });
const ref = z.object({ sha, ref: z.string().min(1).max(255), repo });
export const Pr = z.object({
  number: integer,
  state: z.literal('open'),
  title: z.string().max(256),
  body: z.string().max(8192).nullable(),
  base: ref,
  head: ref,
  author_association: z.enum(['OWNER', 'MEMBER', 'COLLABORATOR']),
});
export type Pr = z.infer<typeof Pr>;
export function sameRepo(pr: Pr, id: number, name: string, base: string) {
  return (
    pr.base.repo.id === id &&
    pr.head.repo.id === id &&
    pr.base.repo.full_name === name &&
    pr.head.repo.full_name === name &&
    pr.base.ref === base &&
    pr.head.sha !== pr.base.sha
  );
}
