import { addMonths, eachDayOfInterval, eachMonthOfInterval, eachYearOfInterval, format, startOfMonth, subDays } from 'date-fns';
import { financePaymentRecords } from './financePayments';

export type FinancePeriodType = 'this_month' | '3_months' | '1_year' | 'all_time';
type FinanceRequest = {
    id: string;
    date?: string;
    created_at?: string;
    amount?: number | string;
    approved_amount?: number | string;
    paid_amount?: number | string;
    _paid_amount?: number | string;
    status?: string;
    statusTag?: string;
};

export function getFinanceOverviewRange(month: Date, period: FinancePeriodType) {
    const end = addMonths(startOfMonth(month), 1);
    const count = period === '1_year' ? 12 : period === '3_months' ? 3 : 1;
    return { start: period === 'all_time' ? null : addMonths(end, -count), end };
}

export function summarizeFinanceOverview(
    requests: FinanceRequest[],
    range: ReturnType<typeof getFinanceOverviewRange>,
) {
    const start = range.start ? format(range.start, 'yyyy-MM-dd') : '';
    const end = format(range.end, 'yyyy-MM-dd');
    const includesDate = (date: string) => date.length === 10 && date >= start && date < end;
    const paidByDay = new Map<string, number>();
    let paidAmount = 0;
    let paidCount = 0;
    let outstandingAmount = 0;
    let outstandingCount = 0;
    let pendingAmount = 0;
    let pendingCount = 0;

    for (const request of requests) {
        const date = (request.date || request.created_at || '').slice(0, 10);
        const status = (request.statusTag || request.status || '').toLowerCase().replace(/[\s-]+/g, '_');
        const requested = Math.max(0, Number(request.amount) || 0);
        const approved = Math.max(0, Number(request.approved_amount ?? requested) || 0);
        const aggregatePaid = status === 'paid'
            ? approved
            : Math.max(0, Number(request.paid_amount) || 0, Number(request._paid_amount) || 0);
        const payments = financePaymentRecords({ ...request, paid_amount: aggregatePaid });
        let requestPaid = 0;
        let paidInPeriod = false;
        for (const payment of payments) {
            if (!Number.isFinite(payment.amount) || payment.amount <= 0) continue;
            requestPaid += payment.amount;
            const paidDate = payment.date?.slice(0, 10) || date;
            if (!includesDate(paidDate)) continue;
            paidAmount += payment.amount;
            paidByDay.set(paidDate, (paidByDay.get(paidDate) ?? 0) + payment.amount);
            paidInPeriod = true;
        }
        if (paidInPeriod) paidCount++;
        if (!includesDate(date)) continue;
        if (['approved', 'paying', 'partially_paid', 'consolidated'].includes(status)) {
            const remaining = Math.max(0, approved - Math.max(requestPaid, aggregatePaid));
            if (remaining > 0.000001) {
                outstandingAmount += remaining;
                outstandingCount++;
            }
        }
        if (status === 'pending' || status === 'submitted') {
            pendingAmount += requested;
            pendingCount++;
        }
    }
    return { paidByDay, paidAmount, paidCount, outstandingAmount, outstandingCount, pendingAmount, pendingCount, includesDate };
}

export function buildFinanceOverviewBars(
    range: ReturnType<typeof getFinanceOverviewRange>,
    period: FinancePeriodType,
    paidByDay: ReadonlyMap<string, number>,
) {
    const earliest = [...paidByDay.keys()].sort()[0];
    const start = range.start ?? (earliest ? new Date(`${earliest}T00:00:00`) : addMonths(range.end, -1));
    const end = subDays(range.end, 1);
    const interval = { start, end };
    const useYears = period === 'all_time' && end.getFullYear() - start.getFullYear() > 1;
    const days = period === 'this_month' || period === '3_months';
    const dates = days ? eachDayOfInterval(interval)
        : useYears ? eachYearOfInterval(interval) : eachMonthOfInterval(interval);
    const stride = period === '3_months' ? 7 : 1;
    const buckets = dates.filter((_, index) => index % stride === 0);
    const payments = [...paidByDay.entries()];
    return buckets.map((date, index) => {
        const next = buckets[index + 1] ?? range.end;
        const first = index === 0;
        const last = index === buckets.length - 1;
        const key = format(date, 'yyyy-MM-dd');
        const upper = format(next, 'yyyy-MM-dd');
        const dateKey = format(date, useYears ? 'yyyy' : days ? 'd MMM' : 'MMM yyyy');
        const showLabel = first || last || index % Math.max(2, Math.ceil(buckets.length / 4)) === 0;
        return {
            value: payments.reduce((sum, [day, amount]) => day >= key && day < upper ? sum + amount : sum, 0),
            label: showLabel ? (last && days ? format(end, 'd MMM') : dateKey) : '',
            dateKey,
            align: first ? 'start' as const : last ? 'end' as const : 'middle' as const,
        };
    });
}
