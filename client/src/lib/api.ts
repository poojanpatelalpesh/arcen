import type { ApiError, EnquiryCreated, EnquiryInput, SiteContent } from '@arcen/shared';
import { STATIC_PREVIEW } from './env';

export async function fetchContent(signal?: AbortSignal): Promise<SiteContent> {
  if (STATIC_PREVIEW) throw new Error('static preview: using bundled content');
  const res = await fetch('/api/content', { signal, headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`content ${res.status}`);
  return res.json() as Promise<SiteContent>;
}

export class ApiFailure extends Error {
  constructor(message: string, public fields: Record<string, string> = {}) { super(message); }
}

export class PreviewOnly extends Error {}

export async function submitEnquiry(input: EnquiryInput): Promise<EnquiryCreated> {
  if (STATIC_PREVIEW) throw new PreviewOnly('preview');
  let res: Response;
  try {
    res = await fetch('/api/enquiries', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) });
  } catch {
    throw new ApiFailure('Network error — please check your connection, or WhatsApp +91 91571 70007.');
  }
  const body = (await res.json().catch(() => ({}))) as EnquiryCreated & ApiError;
  if (!res.ok) throw new ApiFailure(body.error || 'Something went wrong. Please try again.', body.fields);
  return body;
}
