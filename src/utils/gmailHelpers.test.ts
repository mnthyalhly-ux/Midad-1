import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeBase64UrlUtf8,
  encodeMimeEmail,
  encodeUtf8Base64Url,
  extractEmailAddress,
  parseGmailMessage,
  stripHtmlSafely,
} from './gmailHelpers';

test('UTF-8 base64url roundtrip preserves Arabic and French accents', () => {
  const original = 'مرحباً بأولياء الأمور — École En-Nour 2026';
  const encoded = encodeUtf8Base64Url(original);
  assert.equal(encoded.includes('+'), false);
  assert.equal(encoded.includes('/'), false);
  assert.equal(encoded.includes('='), false);
  assert.equal(decodeBase64UrlUtf8(encoded), original);
});

test('encodeMimeEmail creates RFC2047 UTF-8 subject and decodable MIME payload', () => {
  const raw = encodeMimeEmail({
    to: 'parent@example.com\r\nBcc: evil@example.com',
    subject: 'تنبيه غياب الطالب',
    body: 'السلام عليكم، نرجو متابعة حضور التلميذ.',
  });
  const decoded = decodeBase64UrlUtf8(raw);
  assert.ok(decoded.includes('To: parent@example.comBcc: evil@example.com'));
  assert.ok(decoded.includes('Subject: =?UTF-8?B?'));
  assert.ok(decoded.includes('Content-Type: text/plain; charset="UTF-8"'));
  // Ensure body base64 decodes cleanly
  const bodyB64 = decoded.split('\r\n\r\n')[1];
  const decodedBody = new TextDecoder('utf-8').decode(Uint8Array.from(atob(bodyB64), (c) => c.charCodeAt(0)));
  assert.equal(decodedBody, 'السلام عليكم، نرجو متابعة حضور التلميذ.');
});

test('parseGmailMessage extracts nested plain-text payload and UNREAD flag', () => {
  const parsed = parseGmailMessage({
    id: 'msg-101',
    threadId: 'thr-101',
    labelIds: ['INBOX', 'UNREAD'],
    snippet: 'ملخص الرسالة &amp; تنبيه',
    payload: {
      mimeType: 'multipart/alternative',
      headers: [
        { name: 'From', value: 'الإدارة <admin@lycee.edu>' },
        { name: 'To', value: 'teacher@lycee.edu' },
        { name: 'Subject', value: 'جدول الامتحانات' },
        { name: 'Date', value: 'Mon, 08 Dec 2026 09:30:00 +0100' },
      ],
      parts: [
        {
          mimeType: 'text/plain',
          body: {
            data: encodeUtf8Base64Url('يرجى الاطلاع على جدول الامتحانات الرسمي.'),
          },
        },
        {
          mimeType: 'text/html',
          body: {
            data: encodeUtf8Base64Url('<p>يرجى الاطلاع</p>'),
          },
        },
      ],
    },
  });

  assert.equal(parsed.unread, true);
  assert.equal(parsed.subject, 'جدول الامتحانات');
  assert.equal(parsed.bodyText, 'يرجى الاطلاع على جدول الامتحانات الرسمي.');
  assert.equal(parsed.snippet, 'ملخص الرسالة & تنبيه');
  assert.equal(extractEmailAddress(parsed.from), 'admin@lycee.edu');
});

test('stripHtmlSafely strips script tags and converts line breaks', () => {
  const cleaned = stripHtmlSafely('<script>alert(1)</script><p>Hello<br/>World</p>');
  assert.equal(cleaned, 'Hello\nWorld');
});
