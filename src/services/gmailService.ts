import {
  encodeMimeEmail,
  parseGmailMessage,
  type GmailApiMessage,
  type ParsedGmailMessage,
} from '../utils/gmailHelpers';

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

export class GmailAuthError extends Error {
  constructor(message = 'Gmail authorization expired or missing') {
    super(message);
    this.name = 'GmailAuthError';
  }
}

export interface GmailLabelInfo {
  id: string;
  name: string;
  type?: string;
}

async function gmailFetch<T>(
  accessToken: string,
  path: string,
  init?: RequestInit
): Promise<T> {
  if (!accessToken) {
    throw new GmailAuthError();
  }
  const res = await fetch(`${GMAIL_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    throw new GmailAuthError('Gmail token expired (401)');
  }

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Gmail API error (${res.status}): ${errBody || res.statusText}`);
  }

  if (res.status === 204) {
    return {} as T;
  }

  return (await res.json()) as T;
}

export async function getGmailProfile(
  accessToken: string
): Promise<{ emailAddress: string; messagesTotal?: number }> {
  return gmailFetch(accessToken, '/profile');
}

export async function listGmailLabels(accessToken: string): Promise<GmailLabelInfo[]> {
  const res = await gmailFetch<{ labels?: GmailLabelInfo[] }>(accessToken, '/labels');
  return res.labels ?? [];
}

export async function listGmailMessages(
  accessToken: string,
  options: {
    labelIds?: string[];
    query?: string;
    maxResults?: number;
  } = {}
): Promise<ParsedGmailMessage[]> {
  const params = new URLSearchParams();
  params.set('maxResults', String(options.maxResults ?? 15));
  if (options.query?.trim()) {
    params.set('q', options.query.trim());
  }
  if (options.labelIds && options.labelIds.length > 0) {
    for (const label of options.labelIds) {
      params.append('labelIds', label);
    }
  }

  const listData = await gmailFetch<{ messages?: { id: string; threadId?: string }[] }>(
    accessToken,
    `/messages?${params.toString()}`
  );

  const refs = listData.messages ?? [];
  if (refs.length === 0) return [];

  const detailed = await Promise.all(
    refs.slice(0, 15).map((item) =>
      gmailFetch<GmailApiMessage>(accessToken, `/messages/${encodeURIComponent(item.id)}?format=full`)
    )
  );

  return detailed.map(parseGmailMessage);
}

export async function sendGmailMessage(
  accessToken: string,
  payload: {
    to: string;
    subject: string;
    body: string;
    threadId?: string;
  }
): Promise<{ id: string; threadId?: string }> {
  const raw = encodeMimeEmail({
    to: payload.to,
    subject: payload.subject,
    body: payload.body,
  });
  return gmailFetch(accessToken, '/messages/send', {
    method: 'POST',
    body: JSON.stringify(payload.threadId ? { raw, threadId: payload.threadId } : { raw }),
  });
}

export async function trashGmailMessage(accessToken: string, messageId: string): Promise<void> {
  await gmailFetch(accessToken, `/messages/${encodeURIComponent(messageId)}/trash`, {
    method: 'POST',
  });
}

export async function setGmailMessageReadStatus(
  accessToken: string,
  messageId: string,
  markAsRead: boolean
): Promise<void> {
  await gmailFetch(accessToken, `/messages/${encodeURIComponent(messageId)}/modify`, {
    method: 'POST',
    body: JSON.stringify(
      markAsRead
        ? { removeLabelIds: ['UNREAD'] }
        : { addLabelIds: ['UNREAD'] }
    ),
  });
}
