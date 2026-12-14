export interface GmailHeader {
  name: string;
  value: string;
}

export interface GmailPayloadPart {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: GmailHeader[];
  body?: {
    size?: number;
    data?: string;
  };
  parts?: GmailPayloadPart[];
}

export interface GmailApiMessage {
  id: string;
  threadId?: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: GmailPayloadPart;
}

export interface ParsedGmailMessage {
  id: string;
  threadId: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  snippet: string;
  bodyText: string;
  unread: boolean;
  labelIds: string[];
}

export function encodeUtf8Base64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function encodeUtf8Base64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeBase64UrlUtf8(data?: string): string {
  if (!data) return '';
  try {
    const padded = data.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (padded.length % 4)) % 4;
    const base64 = padded + '='.repeat(padLength);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

export function stripHtmlSafely(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function extractBodyFromPayload(payload?: GmailPayloadPart): string {
  if (!payload) return '';

  // Direct text/plain payload
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64UrlUtf8(payload.body.data).trim();
  }

  // Recursive search preferring text/plain first
  if (payload.parts && payload.parts.length > 0) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        const text = decodeBase64UrlUtf8(part.body.data).trim();
        if (text) return text;
      }
      if (part.parts?.length) {
        const nested = extractBodyFromPayload(part);
        if (nested) return nested;
      }
    }

    // Fallback to text/html stripped safely to plain text (no raw HTML rendering)
    for (const part of payload.parts) {
      if (part.mimeType === 'text/html' && part.body?.data) {
        const stripped = stripHtmlSafely(decodeBase64UrlUtf8(part.body.data));
        if (stripped) return stripped;
      }
    }
  }

  if (payload.mimeType === 'text/html' && payload.body?.data) {
    return stripHtmlSafely(decodeBase64UrlUtf8(payload.body.data));
  }

  if (payload.body?.data) {
    return decodeBase64UrlUtf8(payload.body.data).trim();
  }

  return '';
}

export function getHeaderValue(headers: GmailHeader[] | undefined, name: string): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  return headers.find((h) => h.name.toLowerCase() === target)?.value ?? '';
}

export function extractEmailAddress(headerValue: string): string {
  const match = headerValue.match(/<([^>]+)>/);
  if (match && match[1]) return match[1].trim();
  return headerValue.trim();
}

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export function parseGmailMessage(msg: GmailApiMessage): ParsedGmailMessage {
  const headers = msg.payload?.headers;
  const from = getHeaderValue(headers, 'From');
  const to = getHeaderValue(headers, 'To');
  const subject = getHeaderValue(headers, 'Subject') || '(No subject)';
  const dateHeader = getHeaderValue(headers, 'Date');
  const date =
    dateHeader ||
    (msg.internalDate ? new Date(Number(msg.internalDate)).toISOString().slice(0, 16).replace('T', ' ') : '');
  const snippet = decodeHtmlEntities(msg.snippet ?? '');
  const bodyText = extractBodyFromPayload(msg.payload) || snippet;
  const labelIds = msg.labelIds ?? [];

  return {
    id: msg.id,
    threadId: msg.threadId ?? msg.id,
    from,
    to,
    subject,
    date,
    snippet,
    bodyText,
    unread: labelIds.includes('UNREAD'),
    labelIds,
  };
}

export function encodeRfc2047Subject(subject: string): string {
  // Encode non-ASCII subjects cleanly for RFC 2822 MIME headers
  if (/^[\x20-\x7E]*$/.test(subject)) {
    return subject.replace(/[\r\n]+/g, ' ').trim();
  }
  const clean = subject.replace(/[\r\n]+/g, ' ').trim();
  return `=?UTF-8?B?${encodeUtf8Base64(clean)}?=`;
}

export function encodeMimeEmail(params: {
  to: string;
  subject: string;
  body: string;
  replyToMessageId?: string;
}): string {
  const sanitizedTo = params.to.replace(/[\r\n]+/g, '').trim();
  const lines = [
    `To: ${sanitizedTo}`,
    `Subject: ${encodeRfc2047Subject(params.subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    encodeUtf8Base64(params.body),
  ];
  return encodeUtf8Base64Url(lines.join('\r\n'));
}
