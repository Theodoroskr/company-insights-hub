import { describe, it, expect } from 'vitest';
import { contactSchema, emptyContact } from './contact';
import { validChallenge } from '../../supabase/functions/contact-message/validation';
const valid = { ...emptyContact, first_name: 'Alex', last_name: 'Smith', email: 'alex@example.com', subject: 'Reports', message: 'Please help with my report.' };
describe('Contact validation', () => {
  it('requires first name, last name, email, subject and message', () => {
    for (const key of ['first_name', 'last_name', 'email', 'subject', 'message']) expect(contactSchema.safeParse({ ...valid, [key]: ' ' }).success).toBe(false);
  });
  it('allows an omitted company and does not require news consent', () => {
    expect(contactSchema.parse(valid).news_consent).toBe(false);
    expect(contactSchema.parse({ ...valid, news_consent: true }).news_consent).toBe(true);
  });
  it('rejects invalid email and oversized input', () => {
    expect(contactSchema.safeParse({ ...valid, email: 'bad' }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, message: 'a'.repeat(5001) }).success).toBe(false);
  });
});
describe('Number verification', () => {
  const challenge = { answer: '12345', expires_at: new Date(2000).toISOString() };
  it('accepts only the matching number before expiry', () => {
    expect(validChallenge(challenge, '12345', 1000)).toBe(true);
    expect(validChallenge(challenge, '99999', 1000)).toBe(false);
  });
  it('rejects expired or consumed challenges', () => {
    expect(validChallenge(challenge, '12345', 2000)).toBe(false);
    expect(validChallenge(null, '12345', 1000)).toBe(false);
  });
});
