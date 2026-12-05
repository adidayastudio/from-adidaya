import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

export function CrewMetricsRow({ showTable, children }: { showTable: boolean; children: ReactNode }) {
    if (showTable) {
        return <View style={styles.tableRow}>{children}</View>;
    }

    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
        >
            {children}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    tableRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 12 },
    tableCard: { flexGrow: 1, flexBasis: 132, width: 'auto', minWidth: 0, marginRight: 0 },
    scroll: { marginHorizontal: -20, marginBottom: 12 },
    scrollContent: { paddingHorizontal: 20 },
});

export const crewTableMetricCard = styles.tableCard;
