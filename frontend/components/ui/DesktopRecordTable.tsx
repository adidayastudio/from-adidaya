import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DESKTOP_PANEL_ACTION } from '@/constants/desktopLayout';

interface Column<Record> {
    label: string;
    minWidth: number;
    flex?: number;
    align?: 'right';
    value: (record: Record) => string | undefined;
    prefix?: (record: Record) => string | undefined;
    suffix?: (record: Record) => string | undefined;
    sortValue?: (record: Record) => string | number | undefined;
    color?: (record: Record) => string | undefined;
    renderCell?: (record: Record) => ReactNode;
}

interface TableProps<Record> {
    columns: Column<Record>[];
    records: Record[];
    isDark: boolean;
    onSelect?: (record: Record) => void;
    isRowMuted?: (record: Record) => boolean;
}

const desktopTableQuery = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';

function subscribeToDesktopTableDefault(onChange: () => void) {
    const query = window.matchMedia(desktopTableQuery);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
}

function getCardDefault() {
    return false;
}

function getDesktopTableDefault() {
    return window.matchMedia(desktopTableQuery).matches;
}

export function useDesktopTableView(isDesktopWeb: boolean) {
    const [tablePreference, setTablePreference] = useState<boolean>();
    const desktopDefault = useSyncExternalStore(
        isDesktopWeb ? subscribeToDesktopTableDefault : subscribeToCardDefault,
        isDesktopWeb ? getDesktopTableDefault : getCardDefault,
        getCardDefault,
    );
    const showTable = isDesktopWeb && (tablePreference ?? desktopDefault);
    return [showTable, () => setTablePreference(!showTable)] as const;
}

function subscribeToCardDefault() {
    return () => {};
}

export function tableToolbarSurface(isDark: boolean) {
    return {
        backgroundColor: isDark ? '#2C2C2E' : '#FFFFFF',
        borderWidth: isDark ? 0 : 1,
        borderColor: 'rgba(0,0,0,0.08)',
    };
}

export function TableViewToggle({ table, isDark, onPress, alternateView = 'table' }: {
    table: boolean;
    alternateView?: 'table' | 'card';
    isDark: boolean;
    onPress: () => void;
}) {
    const cardToggle = alternateView === 'card';
    const destination = table ? (cardToggle ? 'Card' : 'Side by Side') : 'Table';
    const icon = cardToggle
        ? (table ? 'view-grid-outline' : 'table')
        : (table ? 'table' : 'view-split-vertical');
    const color = isDark ? '#FFFFFF' : '#1C1C1E';

    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Switch to ${destination} View`}
            onPress={onPress}
            style={[DESKTOP_PANEL_ACTION, tableToolbarSurface(isDark), cardToggle && styles.labeledToggle]}
        >
            <MaterialCommunityIcons name={icon} size={17} color={color} />
            {cardToggle && <Text style={[styles.toggleLabel, { color }]}>{destination}</Text>}
        </TouchableOpacity>
    );
}

export function DesktopRecordTable<Record extends { id: string }>({
    columns, records, isDark, onSelect, isRowMuted,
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
                                    style={[styles.heading, column.align === 'right' && styles.alignRight]}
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
                {rows.map(record => {
                    const cells = columns.map((column, index) => {
                        const prefix = column.prefix?.(record);
                        const suffix = column.suffix?.(record);
                        return (
                            <View key={column.label} style={[
                                styles.cell,
                                column.align === 'right' && styles.alignRight,
                                { flex: column.flex ?? 1, minWidth: column.minWidth },
                            ]}>
                                {!!prefix && (
                                    <View style={[styles.codeBadge, { backgroundColor: isDark ? '#2C2C2E' : '#E5E5EA' }]}>
                                        <Text style={[styles.code, { color: textColor }]}>{prefix}</Text>
                                    </View>
                                )}
                                {column.renderCell ? column.renderCell(record) : (
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            flexShrink: 1,
                                            textAlign: column.align,
                                            color: column.color?.(record) ?? (isRowMuted?.(record) ? subtextColor : textColor),
                                            fontWeight: index === 0 ? '600' : '400',
                                        }}
                                    >
                                        {column.value(record) || '—'}
                                    </Text>
                                )}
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
                    });
                    const rowStyle = [styles.row, { borderBottomColor }];

                    if (!onSelect) {
                        return <View key={record.id} role="row" style={rowStyle}>{cells}</View>;
                    }

                    return (
                        <Pressable
                            key={record.id}
                            accessibilityRole="button"
                            onPress={() => onSelect(record)}
                            style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
                                rowStyle,
                                Platform.OS === 'web' && styles.clickableRow,
                                hovered && { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,54,248,0.06)' },
                                pressed && { opacity: 0.7 },
                            ]}
                        >
                            {cells}
                        </Pressable>
                    );
                })}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    labeledToggle: { width: 'auto', paddingHorizontal: 10, flexDirection: 'row', gap: 5 },
    toggleLabel: { fontSize: 12, fontWeight: '600' },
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
    clickableRow: { cursor: 'pointer' },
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
    alignRight: { justifyContent: 'flex-end' },
    heading: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
