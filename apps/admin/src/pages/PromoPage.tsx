import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import type { UpsertPromoCodeBody } from '@usta/shared';
import { adminApi } from '../api';
import { Badge, Button, Empty, ErrorBox, Loading, PageHeader } from '../components/ui';
import { dateTime, sum } from '../format';

interface PromoRow extends Omit<UpsertPromoCodeBody, 'startsAt' | 'endsAt'> {
  id: string;
  startsAt: string | null;
  endsAt: string | null;
  used: number;
}

const EMPTY: UpsertPromoCodeBody = {
  code: '',
  titleUzLatn: '',
  titleUzCyrl: '',
  titleRu: '',
  percent: 10,
  amount: null,
  maxDiscount: 50_000,
  firstOrderOnly: false,
  showOnHome: false,
  isActive: true,
  startsAt: null,
  endsAt: null,
  usageLimit: null,
};

/** "2026-12-01T00:00:00.000Z" ↔ "2026-12-01" for <input type="date">. */
const toDateInput = (iso: string | null) => (iso ? iso.slice(0, 10) : '');
const fromDateInput = (value: string) =>
  value ? new Date(`${value}T00:00:00Z`).toISOString() : null;

/**
 * Promo codes and seasonal promotions. A code marked "on home" shows as the banner on the
 * customer home screen. The platform pays the discount; the master earns the full price.
 */
export function PromoPage() {
  const queryClient = useQueryClient();
  const promos = useQuery({
    queryKey: ['promo-codes'],
    queryFn: () => adminApi<PromoRow[]>('/admin/promo-codes'),
  });
  const [editing, setEditing] = useState<{ id: string | null; body: UpsertPromoCodeBody } | null>(
    null,
  );

  const save = useMutation({
    mutationFn: (e: { id: string | null; body: UpsertPromoCodeBody }) =>
      adminApi(e.id ? `/admin/promo-codes/${e.id}` : '/admin/promo-codes', {
        method: e.id ? 'PUT' : 'POST',
        body: e.body,
      }),
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ['promo-codes'] });
    },
  });

  function update<K extends keyof UpsertPromoCodeBody>(key: K, value: UpsertPromoCodeBody[K]) {
    setEditing((prev) => (prev ? { ...prev, body: { ...prev.body, [key]: value } } : prev));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (editing) save.mutate(editing);
  }

  const kind = editing ? (editing.body.percent !== null ? 'percent' : 'amount') : 'percent';

  return (
    <>
      <PageHeader title="Promokodlar va aksiyalar">
        <Button onClick={() => setEditing({ id: null, body: EMPTY })}>+ Yangi promokod</Button>
      </PageHeader>
      <p className="muted">
        Chegirmani platforma to‘laydi: usta to‘liq narxni oladi, chegirma summasi uning balansiga
        yoziladi. “Bosh sahifada” belgilangan aksiya mijozlarga banner bo‘lib ko‘rinadi.
      </p>
      <ErrorBox error={promos.error} />
      {promos.isLoading ? <Loading /> : null}
      {promos.data?.length === 0 ? <Empty text="Promokodlar yo‘q." /> : null}
      {promos.data && promos.data.length > 0 ? (
        <section className="card">
          <table>
            <thead>
              <tr>
                <th>Kod</th>
                <th>Chegirma</th>
                <th>Shartlar</th>
                <th>Ishlatilgan</th>
                <th>Holat</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {promos.data.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.code}</strong>
                    <div className="muted">{p.titleUzLatn}</div>
                  </td>
                  <td>
                    {p.percent !== null ? `${p.percent}%` : sum(p.amount ?? 0)}
                    {p.maxDiscount ? (
                      <div className="muted">ko‘pi bilan {sum(p.maxDiscount)}</div>
                    ) : null}
                  </td>
                  <td>
                    {p.firstOrderOnly ? <div>Faqat birinchi buyurtma</div> : null}
                    {p.startsAt || p.endsAt ? (
                      <div className="muted">
                        {p.startsAt ? dateTime(p.startsAt) : '…'} —{' '}
                        {p.endsAt ? dateTime(p.endsAt) : '…'}
                      </div>
                    ) : null}
                  </td>
                  <td>
                    {p.used}
                    {p.usageLimit ? ` / ${p.usageLimit}` : ''}
                  </td>
                  <td>
                    <Badge tone={p.isActive ? 'good' : 'bad'}>
                      {p.isActive ? 'Faol' : 'O‘chiq'}
                    </Badge>{' '}
                    {p.showOnHome ? <Badge tone="warn">Bosh sahifada</Badge> : null}
                  </td>
                  <td>
                    <Button
                      variant="secondary"
                      onClick={() =>
                        setEditing({
                          id: p.id,
                          body: {
                            code: p.code,
                            titleUzLatn: p.titleUzLatn,
                            titleUzCyrl: p.titleUzCyrl,
                            titleRu: p.titleRu,
                            percent: p.percent,
                            amount: p.amount,
                            maxDiscount: p.maxDiscount,
                            firstOrderOnly: p.firstOrderOnly,
                            showOnHome: p.showOnHome,
                            isActive: p.isActive,
                            startsAt: p.startsAt,
                            endsAt: p.endsAt,
                            usageLimit: p.usageLimit,
                          },
                        })
                      }
                    >
                      Tahrirlash
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {editing ? (
        <div className="modal" role="dialog" aria-modal="true">
          <form className="card modal-card" onSubmit={submit}>
            <h2>{editing.id ? 'Promokodni tahrirlash' : 'Yangi promokod'}</h2>
            <label>
              Kod (lotin harflari va raqamlar, masalan QISH2026)
              <input
                value={editing.body.code}
                onChange={(e) => update('code', e.target.value.toUpperCase())}
                pattern="[A-Za-z0-9]{3,20}"
                required
              />
            </label>
            <label>
              Banner matni (o‘zbekcha lotin)
              <input
                value={editing.body.titleUzLatn}
                onChange={(e) => update('titleUzLatn', e.target.value)}
                required
              />
            </label>
            <label>
              Banner matni (ўзбекча кирилл)
              <input
                value={editing.body.titleUzCyrl}
                onChange={(e) => update('titleUzCyrl', e.target.value)}
                required
              />
            </label>
            <label>
              Banner matni (русский)
              <input
                value={editing.body.titleRu}
                onChange={(e) => update('titleRu', e.target.value)}
                required
              />
            </label>
            <div className="row">
              <label>
                Chegirma turi
                <select
                  value={kind}
                  onChange={(e) =>
                    e.target.value === 'percent'
                      ? setEditing({
                          ...editing,
                          body: { ...editing.body, percent: 10, amount: null },
                        })
                      : setEditing({
                          ...editing,
                          body: { ...editing.body, percent: null, amount: 20_000 },
                        })
                  }
                >
                  <option value="percent">Foiz</option>
                  <option value="amount">Summa (so‘m)</option>
                </select>
              </label>
              {kind === 'percent' ? (
                <label>
                  Foiz
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={editing.body.percent ?? ''}
                    onChange={(e) => update('percent', Number(e.target.value))}
                    required
                  />
                </label>
              ) : (
                <label>
                  Summa (so‘m)
                  <input
                    type="number"
                    min={1000}
                    value={editing.body.amount ?? ''}
                    onChange={(e) => update('amount', Number(e.target.value))}
                    required
                  />
                </label>
              )}
              <label>
                Ko‘pi bilan (so‘m, ixtiyoriy)
                <input
                  type="number"
                  min={1000}
                  value={editing.body.maxDiscount ?? ''}
                  onChange={(e) =>
                    update('maxDiscount', e.target.value ? Number(e.target.value) : null)
                  }
                />
              </label>
            </div>
            <div className="row">
              <label>
                Boshlanishi
                <input
                  type="date"
                  value={toDateInput(editing.body.startsAt)}
                  onChange={(e) => update('startsAt', fromDateInput(e.target.value))}
                />
              </label>
              <label>
                Tugashi
                <input
                  type="date"
                  value={toDateInput(editing.body.endsAt)}
                  onChange={(e) => update('endsAt', fromDateInput(e.target.value))}
                />
              </label>
              <label>
                Jami ishlatish soni (ixtiyoriy)
                <input
                  type="number"
                  min={1}
                  value={editing.body.usageLimit ?? ''}
                  onChange={(e) =>
                    update('usageLimit', e.target.value ? Number(e.target.value) : null)
                  }
                />
              </label>
            </div>
            <label className="check">
              <input
                type="checkbox"
                checked={editing.body.firstOrderOnly}
                onChange={(e) => update('firstOrderOnly', e.target.checked)}
              />{' '}
              Faqat birinchi buyurtma uchun
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={editing.body.showOnHome}
                onChange={(e) => update('showOnHome', e.target.checked)}
              />{' '}
              Bosh sahifada banner qilib ko‘rsatish
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={editing.body.isActive}
                onChange={(e) => update('isActive', e.target.checked)}
              />{' '}
              Faol
            </label>
            <ErrorBox error={save.error} />
            <div className="row">
              <Button type="submit" disabled={save.isPending}>
                Saqlash
              </Button>
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                Bekor qilish
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
