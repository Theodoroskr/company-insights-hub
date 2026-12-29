import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { notifyOwner } from 'npm:@lovable.dev/email-js@0.12.0';
import { validChallenge } from './validation.ts';
const fields = z.object({
  first_name: z.string().trim().min(1).max(100), last_name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255), company: z.string().trim().max(200),
  subject: z.string().trim().min(1).max(200), message: z.string().trim().min(1).max(5000),
  news_consent: z.boolean(), tenant_id: z.string().uuid().nullable(),
  challenge_id: z.string().uuid(), answer: z.string().regex(/^\d{5}$/), trap: z.string().max(200).default(''),
});
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  try {
    const body = await req.json();
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    if (body.action === 'challenge') {
      const number = String(10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000);
      await db.from('contact_challenges').delete().lt('expires_at', new Date().toISOString());
      const { data, error } = await db.from('contact_challenges').insert({ answer: number, expires_at: new Date(Date.now() + 600000).toISOString() }).select('id').single();
      if (error) throw error;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="56" viewBox="0 0 180 56"><rect width="180" height="56" fill="white"/><path d="M0 40L180 15M0 15L180 45" stroke="silver"/><text x="20" y="38" font-family="monospace" font-size="30" letter-spacing="7">${number}</text></svg>`;
      return reply({ id: data.id, image: `data:image/svg+xml;base64,${btoa(svg)}` });
    }
    const parsed = fields.safeParse(body);
    if (!parsed.success) return reply({ error: 'Check your contact details and enter the five-digit number.' }, 400);
    const { challenge_id, answer, trap, ...message } = parsed.data;
    // Delete before comparison: each challenge allows only one attempt, including an incorrect attempt.
    const { data: challenge, error: challengeError } = await db.from('contact_challenges').delete().eq('id', challenge_id).select('answer, expires_at').maybeSingle();
    if (challengeError) throw challengeError;
    if (!validChallenge(challenge, answer)) return reply({ error: 'The number is incorrect or expired. Refresh the image and try again.' }, 400);
    if (message.tenant_id) {
      const { data: tenant } = await db.from('tenants').select('id').eq('id', message.tenant_id).eq('is_active', true).maybeSingle();
      if (!tenant) return reply({ error: 'Please reload the page and try again.' }, 400);
    }
    const id = crypto.randomUUID();
    const { error } = await db.from('contact_messages').insert({ id, ...message });
    if (error) throw error;
    if (!trap) {
      const result = await notifyOwner({ subject: 'New Infocredit World contact message', text: `Name: ${message.first_name} ${message.last_name}\nEmail: ${message.email}\nCompany: ${message.company || 'Not provided'}\nSubject: ${message.subject}\nNews consent: ${message.news_consent ? 'Yes' : 'No'}\n\n${message.message}`, replyTo: message.email }, { apiKey: Deno.env.get('LOVABLE_API_KEY'), idempotencyKey: `contact-${id}` });
      console.log('owner notification', JSON.stringify(result));
    }
    return reply({ ok: true, id });
  } catch {
    console.error('contact-message request failed');
    return reply({ error: 'Unable to save your message. Please refresh the image and try again.' }, 500);
  }
});
