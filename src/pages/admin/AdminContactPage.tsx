import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '@/components/layout/AdminLayout';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
export default function AdminContactPage() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(0, Number(params.get('page')) || 0);
  const messages = useQuery({ queryKey: ['admin-contact', page], queryFn: async () => {
    const { data, count, error } = await supabase.from('contact_messages').select('id, first_name, last_name, email, company, subject, message, news_consent, created_at', { count: 'exact' }).order('created_at', { ascending: false }).order('id', { ascending: false }).range(page * 20, page * 20 + 19);
    if (error) throw error;
    return { rows: data, count: count ?? 0 };
  } });
  const move = (next: number) => setParams(previous => { previous.set('page', String(next)); return previous; });
  return <AdminLayout><div className="p-6 max-w-5xl mx-auto space-y-5"><div className="flex justify-between gap-4"><h1 className="text-2xl font-bold">Contact messages</h1><Button variant="outline" onClick={() => void messages.refetch()}>Refresh messages</Button></div>
    {messages.isPending ? <p>Loading messages…</p> : messages.isError ? <p role="alert">Unable to load messages. Please retry.</p> : <><p className="text-sm text-muted-foreground">{messages.data.count} messages · newest first</p>{messages.data.rows.length === 0 && <p>No contact messages.</p>}{messages.data.rows.map(m => <article key={m.id} className="border rounded-lg bg-card p-5 space-y-3"><div className="flex justify-between gap-3 flex-wrap"><h2 className="font-semibold break-words">{m.subject}</h2><time className="text-xs text-muted-foreground">{new Date(m.created_at).toLocaleString()}</time></div><p className="text-sm">{m.first_name} {m.last_name}{m.company && ` · ${m.company}`}</p><a className="text-sm underline break-all" href={`mailto:${encodeURIComponent(m.email)}`}>{m.email}</a><p className="whitespace-pre-wrap break-words text-sm">{m.message}</p><p className="text-xs text-muted-foreground">News consent: {m.news_consent ? 'Opted in' : 'Not opted in'}</p></article>)}<div className="flex items-center gap-3"><Button variant="outline" disabled={page === 0} onClick={() => move(page - 1)}>Previous</Button><span>Page {page + 1}</span><Button variant="outline" disabled={(page + 1) * 20 >= messages.data.count} onClick={() => move(page + 1)}>Next</Button></div></>}
  </div></AdminLayout>;
}
