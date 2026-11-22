import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DESKTOP_PANEL_ACTION } from '@/constants/desktopLayout';

interface Column<Record> {
    label: string;
    minWidth: number;
    flex?: number;
    value: (record: Record) => string | undefined;
    prefix?: (record: Record) => string | undefined;
    suffix?: (record: Record) => string | undefined;
    sortValue?: (record: Record) => string | number | undefined;
    color?: (record: Record) => string | undefined;
}

interface TableProps<Record> {
    columns: Column<Record>[];
    records: Record[];
    isDark: boolean;
    onSelect: (record: Record) => void;
}

export function tableToolbarSurface(isDark: boolean) {
    return {
        backgroundColor: isDark ? '#2C2C2E' : '#FFFFFF',
        borderWidth: isDark ? 0 : 1,
        borderColor: 'rgba(0,0,0,0.08)',
    };
}

export function TableViewToggle({ table, isDark, onPress }: {
    table: boolean;
    isDark: boolean;
    onPress: () => void;
}) {
    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={table ? 'Switch to Side by Side' : 'Switch to Table View'}
            onPress={onPress}
            style={[DESKTOP_PANEL_ACTION, tableToolbarSurface(isDark)]}
        >
            <MaterialCommunityIcons
                name={table ? 'table' : 'view-split-vertical'}
                size={17}
                color={isDark ? '#FFFFFF' : '#1C1C1E'}
            />
        </TouchableOpacity>
    );
}

export function DesktopRecordTable<Record extends { id: string }>({
    columns, records, isDark, onSelect,
}: TableProps<Record>) {
    const [sort, setSort] = useState<{ index: number; ascending: boolean }>();
    const rows = useMemo(() => {
        if (!sort) return records;
        const { value, sortValue = value } = columns[sort.index];
        return [...records].sort((a, b) => {
            const first = sortValue(a);
            const second = sortValue(b);
            if (first == null || first === '') return second == null || second === '' ? 0 : 1;
            if (second == null || second === '') return -1;
            const difference = typeof first === 'number' && typeof second === 'number'
                ? first - second
                : String(first).localeCompare(String(second), undefined, { numeric: true, sensitivity: 'base' });
            return sort.ascending ? difference : -difference;
        });
    }, [columns, records, sort]);

    const textColor = isDark ? '#FFFFFF' : '#1C1C1E';
    const subtextColor = isDark ? '#A1A1A6' : '#6E6E73';
    const borderBottomColor = isDark ? '#2C2C2E' : '#DCDCE1';
    const minWidth = columns.reduce((width, column) => width + column.minWidth + 12, 12);

    return (
        <ScrollView horizontal style={styles.horizontalScroll} contentContainerStyle={styles.tableScroll}>
            <View role="table" style={[styles.table, { minWidth }]}>
                <View role="row" style={[styles.row, { borderBottomColor }]}>
                    {columns.map((column, index) => {
                        const selected = sort?.index === index;
                        const direction = sort?.ascending ? 'ascending' : 'descending';
                        return (
                            <View key={column.label} role="columnheader" style={{ flex: column.flex ?? 1, minWidth: column.minWidth }}>
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel={selected ? `${column.label}, sorted ${direction}` : `Sort by ${column.label}`}
                                    onPress={() => setSort({ index, ascending: !selected || !sort?.ascending })}
                                    style={styles.heading}
                                >
                                    <Text numberOfLines={1} style={{ color: subtextColor, fontWeight: '600' }}>{column.label}</Text>
                                    <MaterialCommunityIcons
                                        name={selected ? (sort?.ascending ? 'chevron-up' : 'chevron-down') : 'unfold-more-horizontal'}
                                        size={14}
                                        color={selected ? textColor : subtextColor}
                                    />
                                </TouchableOpacity>
                            </View>
                        );
                    })}
                </View>
                {rows.map(record => (
                    <TouchableOpacity
                        key={record.id}
                        accessibilityRole="button"
                        onPress={() => onSelect(record)}
                        activeOpacity={0.7}
                        style={[styles.row, { borderBottomColor }]}
                    >
                        {columns.map((column, index) => {
                            const prefix = column.prefix?.(record);
                            const suffix = column.suffix?.(record);
                            return (
                                <View key={column.label} style={[
                                    styles.cell,
                                    { flex: column.flex ?? 1, minWidth: column.minWidth },
                                ]}>
                                    {!!prefix && (
                                        <View style={[styles.codeBadge, { backgroundColor: isDark ? '#2C2C2E' : '#E5E5EA' }]}>
                                            <Text style={[styles.code, { color: textColor }]}>{prefix}</Text>
                                        </View>
                                    )}
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            flexShrink: 1,
                                            color: column.color?.(record) ?? textColor,
                                            fontWeight: index === 0 ? '600' : '400',
                                        }}
                                    >
                                        {column.value(record) || '—'}
                                    </Text>
                                    {!!suffix && (
                                        <Text style={[styles.progress, {
                                            color: subtextColor,
                                            backgroundColor: isDark ? '#2C2C2E' : '#E5E5EA',
                                        }]}>
                                            {suffix}
                                        </Text>
                                    )}
                                </View>
                            );
                        })}
                    </TouchableOpacity>
                ))}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    horizontalScroll: { flexGrow: 0, flexShrink: 0 },
    tableScroll: { flexGrow: 1 },
    table: { flexGrow: 1 },
    row: {
        minHeight: 44,
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    cell: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    codeBadge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3, flexShrink: 0 },
    code: { fontSize: 11, fontWeight: '700' },
    progress: {
        fontSize: 11,
        fontWeight: '600',
        fontVariant: ['tabular-nums'],
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 8,
        overflow: 'hidden',
        flexShrink: 0,
    },
    heading: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
