import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { adminApi } from '../api';
import { Badge, Button, Empty, ErrorBox, Loading, PageHeader, statusTone } from '../components/ui';
import { dateTime, sum } from '../format';

interface DisputeRow {
  id: string;
  jobId: string;
  status: 'OPEN' | 'RELEASED' | 'REFUNDED' | 'SPLIT';
  category: string;
  customer: string;
  master: string;
  held: number;
  price: number;
  masterAmount: number | null;
  adminNote: string | null;
  createdAt: string;
  decidedAt: string | null;
}

interface BalanceRow {
  masterId: string;
  name: string | null;
  phone: string;
  owed: number;
  updatedAt: string;
}

const DECISION_LABEL: Record<DisputeRow['status'], string> = {
  OPEN: 'Ochiq',
  RELEASED: 'Ustaga berildi',
  REFUNDED: 'Mijozga qaytarildi',
  SPLIT: 'Bo‘lindi',
};

type Decision = 'RELEASED' | 'REFUNDED' | 'SPLIT';

/**
 * Money: disputes (frozen online payments — the admin decides) and masters' commission
 * debts from cash jobs (record a payment when a master pays).
 */
export function MoneyPage() {
  const queryClient = useQueryClient();
  const disputes = useQuery({
    queryKey: ['disputes'],
    queryFn: () => adminApi<DisputeRow[]>('/admin/disputes'),
  });
  const balances = useQuery({
    queryKey: ['balances'],
    queryFn: () => adminApi<BalanceRow[]>('/admin/balances'),
  });

  const [deciding, setDeciding] = useState<DisputeRow | null>(null);
  const [decision, setDecision] = useState<Decision>('RELEASED');
  const [masterAmount, setMasterAmount] = useState('');
  const [note, setNote] = useState('');

  const [settling, setSettling] = useState<BalanceRow | null>(null);
  const [paid, setPaid] = useState('');
  const [settleNote, setSettleNote] = useState('');

  const refresh = () => queryClient.invalidateQueries();

  const resolve = useMutation({
    mutationFn: (d: DisputeRow) =>
      adminApi(`/admin/disputes/${d.id}/resolve`, {
        method: 'POST',
        body: {
          decision,
          masterAmount: decision === 'SPLIT' ? Number(masterAmount) : undefined,
          note,
        },
      }),
    onSuccess: () => {
      setDeciding(null);
      void refresh();
    },
  });

  const settle = useMutation({
    mutationFn: (b: BalanceRow) =>
      adminApi(`/admin/balances/${b.masterId}/settle`, {
        method: 'POST',
        body: { amount: Number(paid), note: settleNote || undefined },
      }),
    onSuccess: () => {
      setSettling(null);
      void refresh();
    },
  });

  function submitDecision(event: FormEvent) {
    event.preventDefault();
    if (deciding) resolve.mutate(deciding);
  }

  function submitSettle(event: FormEvent) {
    event.preventDefault();
    if (settling) settle.mutate(settling);
  }

  return (
    <>
      <PageHeader title="Pul: nizolar va balanslar" />

      <section className="card">
        <h2>Nizolar (muzlatilgan to‘lovlar)</h2>
        <p className="muted">
          Mijoz onlayn to‘langan ish bo‘yicha muammo yozsa, pul muzlatiladi. Chat, rasm va
          qo‘ng‘iroqlar tarixini ko‘rib, qaror qiling: ustaga, mijozga yoki ikkiga bo‘lib.
        </p>
        <ErrorBox error={disputes.error} />
        {disputes.isLoading ? <Loading /> : null}
        {disputes.data?.length === 0 ? <Empty text="Nizolar yo‘q." /> : null}
        {disputes.data && disputes.data.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Ish</th>
                <th>Mijoz</th>
                <th>Usta</th>
                <th>Narx / ushlangan</th>
                <th>Holat</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {disputes.data.map((d) => (
                <tr key={d.id}>
                  <td>
                    {d.category}
                    <div className="muted">{dateTime(d.createdAt)}</div>
                  </td>
                  <td>{d.customer}</td>
                  <td>{d.master}</td>
                  <td>
                    {sum(d.price)}
                    <div className="muted">ushlangan: {sum(d.held)}</div>
                  </td>
                  <td>
                    <Badge tone={statusTone(d.status)}>{DECISION_LABEL[d.status]}</Badge>
                    {d.adminNote ? <div className="muted">{d.adminNote}</div> : null}
                  </td>
                  <td>
                    {d.status === 'OPEN' ? (
                      <Button
                        onClick={() => {
                          setDeciding(d);
                          setDecision('RELEASED');
                          setMasterAmount(String(Math.round(d.held / 2)));
                          setNote('');
                        }}
                      >
                        Qaror
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </section>

      <section className="card">
        <h2>Ustalar qarzi (naqd ishlar komissiyasi)</h2>
        <p className="muted">
          Naqd ishda komissiya ustaning balansiga qarz bo‘lib yoziladi. Usta to‘laganda shu yerda
          qayd eting. Manfiy qarz bo‘lsa, biz ustaga qarzdormiz (promokod yoki bonus chegirmasi).
        </p>
        <ErrorBox error={balances.error} />
        {balances.isLoading ? <Loading /> : null}
        {balances.data?.length === 0 ? <Empty text="Qarzdor ustalar yo‘q." /> : null}
        {balances.data && balances.data.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Usta</th>
                <th>Qarz</th>
                <th>Oxirgi o‘zgarish</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {balances.data.map((b) => (
                <tr key={b.masterId}>
                  <td>
                    {b.name ?? '—'}
                    <div className="muted">{b.phone}</div>
                  </td>
                  <td>
                    <strong>{sum(b.owed)}</strong>
                  </td>
                  <td>{dateTime(b.updatedAt)}</td>
                  <td>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setSettling(b);
                        setPaid(String(b.owed));
                        setSettleNote('');
                      }}
                    >
                      To‘lovni qayd etish
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </section>

      {deciding ? (
        <div className="modal" role="dialog" aria-modal="true">
          <form className="card modal-card" onSubmit={submitDecision}>
            <h2>Nizo bo‘yicha qaror</h2>
            <p className="muted">
              {deciding.category} · ushlangan {sum(deciding.held)}
            </p>
            <label>
              Qaror
              <select value={decision} onChange={(e) => setDecision(e.target.value as Decision)}>
                <option value="RELEASED">Pul ustaga (ish yaxshi bajarilgan)</option>
                <option value="REFUNDED">Pul mijozga qaytarilsin</option>
                <option value="SPLIT">Ikkiga bo‘linsin</option>
              </select>
            </label>
            {decision === 'SPLIT' ? (
              <label>
                Ustaga qancha (so‘m, komissiyadan oldin)
                <input
                  type="number"
                  min={0}
                  max={deciding.held}
                  value={masterAmount}
                  onChange={(e) => setMasterAmount(e.target.value)}
                  required
                />
              </label>
            ) : null}
            <label>
              Izoh (ikkala tomon ko‘radi)
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                minLength={3}
                required
              />
            </label>
            <ErrorBox error={resolve.error} />
            <div className="row">
              <Button type="submit" disabled={resolve.isPending}>
                Qarorni saqlash
              </Button>
              <Button type="button" variant="secondary" onClick={() => setDeciding(null)}>
                Bekor qilish
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {settling ? (
        <div className="modal" role="dialog" aria-modal="true">
          <form className="card modal-card" onSubmit={submitSettle}>
            <h2>To‘lovni qayd etish</h2>
            <p className="muted">
              {settling.name ?? settling.phone} · qarz {sum(settling.owed)}
            </p>
            <label>
              To‘langan summa (so‘m)
              <input
                type="number"
                min={1}
                value={paid}
                onChange={(e) => setPaid(e.target.value)}
                required
              />
            </label>
            <label>
              Izoh (masalan, “Click orqali, 30-noyabr”)
              <input value={settleNote} onChange={(e) => setSettleNote(e.target.value)} />
            </label>
            <ErrorBox error={settle.error} />
            <div className="row">
              <Button type="submit" disabled={settle.isPending}>
                Saqlash
              </Button>
              <Button type="button" variant="secondary" onClick={() => setSettling(null)}>
                Bekor qilish
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
