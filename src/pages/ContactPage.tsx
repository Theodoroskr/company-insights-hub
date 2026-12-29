import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import PageLayout from '../components/layout/PageLayout';
import { useTenant } from '../lib/tenant';
import { supabase } from '@/integrations/supabase/client';
import { contactSchema, emptyContact } from '@/lib/contact';
import { Button } from '@/components/ui/button';
import { MapPin, Phone, Printer, RefreshCw } from 'lucide-react';

export default function ContactPage() {
  const { tenant } = useTenant();
  const [form, setForm] = useState(emptyContact);
  const [answer, setAnswer] = useState('');
  const [trap, setTrap] = useState('');
  const [notice, setNotice] = useState('');
  const [success, setSuccess] = useState(false);
  const challenge = useQuery({ queryKey: ['contact-challenge'], queryFn: async () => {
    const { data, error } = await supabase.functions.invoke('contact-message', { body: { action: 'challenge' } });
    if (error || !data?.id) throw new Error('Unable to load the verification image. Please retry.');
    return data as { id: string; image: string };
  }, staleTime: 0, retry: false, refetchOnWindowFocus: false });
  const refresh = () => { setAnswer(''); return challenge.refetch(); };
  const submit = useMutation({ mutationFn: async () => {
    const parsed = contactSchema.safeParse(form);
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);
    if (!/^\d{5}$/.test(answer) || !challenge.data) throw new Error('Enter the five-digit number shown above.');
    const { data, error } = await supabase.functions.invoke('contact-message', { body: { ...parsed.data, tenant_id: tenant?.id ?? null, challenge_id: challenge.data.id, answer, trap } });
    if (error) {
      const details = await error.context?.json?.().catch(() => null);
      throw new Error(details?.error || 'Unable to save your message. Please try again.');
    }
    if (!data?.ok) throw new Error(data?.error || 'Unable to save your message.');
    return data;
  }, onSuccess: () => { setSuccess(true); setNotice('Your message has been received.'); setForm(emptyContact); void refresh(); }, onError: (e: Error) => { setSuccess(false); setNotice(e.message); void refresh(); } });
  const field = (key: 'first_name' | 'last_name' | 'email' | 'company' | 'subject', label: string, maxLength: number, required = true) => <div><label htmlFor={key} className="block text-sm font-medium mb-2">{label}{required && ' *'}</label><input id={key} required={required} maxLength={maxLength} type={key === 'email' ? 'email' : 'text'} autoComplete={{ first_name: 'given-name', last_name: 'family-name', email: 'email', company: 'organization', subject: 'off' }[key]} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} className="w-full rounded-md border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring" /></div>;
  return <PageLayout>
    <Helmet><title>Contact us | Infocredit World</title><meta name="description" content="Contact Infocredit World about company intelligence, reports and orders. Reach our Cyprus and Middle East offices." /></Helmet>
    <section className="px-4 py-12 text-primary-foreground" style={{ background: 'var(--brand-primary)' }}><div className="max-w-6xl mx-auto"><p className="text-xs uppercase tracking-widest mb-3 opacity-80">Infocredit World</p><h1 className="text-3xl md:text-4xl font-bold" style={{ color: 'hsl(var(--primary-foreground))' }}>Contact us</h1><p className="mt-3 opacity-80">Get in touch about company intelligence, reports or your orders.</p></div></section>
    <section className="px-4 py-10"><div className="max-w-6xl mx-auto grid lg:grid-cols-5 gap-10 lg:gap-16">
      <form onSubmit={e => { e.preventDefault(); setNotice(''); submit.mutate(); }} className="lg:col-span-3 space-y-5">
        <h2 className="text-xl font-semibold">Send a message</h2><p className="text-sm text-muted-foreground">Fields marked * are required.</p>
        <div className="grid sm:grid-cols-2 gap-5">{field('first_name', 'First Name', 100)}{field('last_name', 'Last Name', 100)}{field('email', 'E-mail', 255)}{field('company', 'Company', 200, false)}</div>
        {field('subject', 'Subject', 200)}
        <div><label htmlFor="message" className="block text-sm font-medium mb-2">Message *</label><textarea id="message" required maxLength={5000} rows={6} value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} className="w-full rounded-md border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring" /></div>
        <div className="hidden" aria-hidden="true"><label htmlFor="website">Website</label><input id="website" tabIndex={-1} autoComplete="off" value={trap} onChange={e => setTrap(e.target.value)} /></div>
        <div><div className="flex items-center gap-3 mb-3 flex-wrap">{challenge.data && <img src={challenge.data.image} alt="Number verification image" width={180} height={56} className="rounded border" />}<Button type="button" variant="outline" size="sm" disabled={challenge.isFetching || submit.isPending} onClick={() => void refresh()}><RefreshCw className="w-4 h-4 mr-2" />Refresh image</Button></div>{challenge.isError && <p role="alert" className="text-sm text-destructive mb-2">Unable to load the verification image. Please retry.</p>}<label htmlFor="verification" className="block text-sm font-medium mb-2">Type the number above *</label><input id="verification" required inputMode="numeric" pattern="[0-9]{5}" maxLength={5} value={answer} onChange={e => setAnswer(e.target.value)} className="w-48 max-w-full rounded-md border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring" /></div>
        <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" checked={form.news_consent} onChange={e => setForm({ ...form, news_consent: e.target.checked })} className="mt-1.5 shrink-0" />Please tick here if you want to receive updates and news from Infocredit World or Infocredit Group</label>
        <p className="text-xs text-muted-foreground">Your details are used to handle your enquiry. <Link to="/privacy" className="underline">Privacy policy</Link></p>
        {notice && <p role={success ? 'status' : 'alert'} className={`text-sm ${success ? 'text-foreground' : 'text-destructive'}`}>{notice}</p>}
        <Button type="submit" disabled={submit.isPending || !challenge.data || challenge.isFetching}>{submit.isPending ? 'Sending…' : 'Send Message'}</Button>
      </form>
      <aside className="lg:col-span-2 space-y-8">
        <Office title="Cyprus Office" address={<>Philippou Hadjigeorgiou 5A, Acropolis,<br />Nicosia 2006, Cyprus</>} mailing="P.O. Box 28566, Nicosia 2080, Cyprus" phone="+357 22 398000" fax="+357 22 458937" />
        <Office title="Middle East Office" address={<>Unit No: 104, Jumeirah Bay Tower X3<br />JLT-PH2-X3A, Jumeirah Lakes Towers,<br />Dubai, U.A.E.</>} phone="+971 4 333 8188" fax="+971 4 266 5628" />
      </aside>
    </div></section>
  </PageLayout>;
}
function Office({ title, address, mailing, phone, fax }: { title: string; address: React.ReactNode; mailing?: string; phone: string; fax: string }) {
  return <section className="border rounded-lg p-6 bg-card"><h2 className="text-lg font-semibold mb-5">{title}</h2><div className="space-y-4 text-sm leading-6"><div className="flex gap-3"><MapPin className="w-4 h-4 mt-1 shrink-0 text-muted-foreground" /><div><p className="font-medium">Address</p><address className="not-italic text-muted-foreground">{address}</address>{mailing && <><p className="font-medium mt-4">Mailing Address</p><p className="text-muted-foreground">{mailing}</p></>}</div></div><p className="flex items-center gap-3"><Phone className="w-4 h-4 text-muted-foreground" /><span>Telephone: <a href={`tel:${phone.replace(/\s/g, '')}`} className="underline underline-offset-4">{phone}</a></span></p><p className="flex items-center gap-3"><Printer className="w-4 h-4 text-muted-foreground" /><span>Fax: {fax}</span></p></div></section>;
}
