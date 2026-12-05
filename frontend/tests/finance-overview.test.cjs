const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

function load(file) {
    const context = { exports: {}, require: name => name.startsWith('./') ? load(`lib/${name.slice(2)}.ts`) : require(name) };
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText, context);
    return context.exports;
}

const { getFinanceOverviewRange, summarizeFinanceOverview, buildFinanceOverviewBars } = load('lib/financeOverview.ts');
const december = new Date(2026, 11, 3);
const requests = [
    { id: 'installments', date: '2026-09-01', statusTag: 'approved', amount: '1000',
        payment_records: [{ amount: 125, date: '2026-10-01' }, { amount: 200, date: '2026-12-03' }] },
    { id: 'june', date: '2026-06-01', statusTag: 'paid', amount: '400.50', payment_date: '2026-06-07' },
    { id: 'legacy', date: '2025-06-01', statusTag: 'paid', amount: '700', payment_date: '2025-06-07' },
    { id: 'outstanding', date: '2026-12-02', statusTag: 'approved', amount: '717599.9997' },
    { id: 'draft', date: '2026-12-02', statusTag: 'draft', amount: '500' },
    { id: 'pending', date: '2026-11-07', statusTag: 'pending', amount: '10.50' },
];

test('Finance Overview totals and chart use the same period and actual installment dates', () => {
    for (const [period, paid, pending] of [['this_month', 200, 0], ['3_months', 325, 10.5], ['1_year', 725.5, 10.5], ['all_time', 1425.5, 10.5]]) {
        const range = getFinanceOverviewRange(december, period);
        const summary = summarizeFinanceOverview(requests, range);
        assert.equal(summary.paidAmount, paid);
        assert.equal(summary.pendingAmount, pending);
        assert.equal(buildFinanceOverviewBars(range, period, summary.paidByDay).reduce((sum, bar) => sum + bar.value, 0), paid);
    }
});

test('decimal strings remain decimal and empty periods do not show another month’s totals', () => {
    const decemberSummary = summarizeFinanceOverview(requests, getFinanceOverviewRange(december, 'this_month'));
    assert.equal(decemberSummary.outstandingAmount, 717599.9997);
    assert.equal(decemberSummary.pendingCount, 0);
    const empty = summarizeFinanceOverview(requests, getFinanceOverviewRange(new Date(2026, 1, 1), 'this_month'));
    assert.equal(empty.paidAmount, 0);
    assert.equal(empty.outstandingAmount, 0);
});
