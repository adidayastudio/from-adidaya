import { StyleSheet, Text, View } from 'react-native';
import { getCrewProjectLabel, type Project } from './mockData';

export function CrewProjectLabel({ projectCode, projects, isDark }: {
    projectCode?: string;
    projects: Project[];
    isDark: boolean;
}) {
    const { code, name } = getCrewProjectLabel(projectCode, projects);
    const color = isDark ? '#F2F2F7' : '#1C1C1E';

    return (
        <View style={styles.label}>
            {!!code && (
                <Text style={[styles.badge, { color, backgroundColor: isDark ? '#3A3A3C' : '#E5E5EA' }]}>
                    {code}
                </Text>
            )}
            {(name || !code) && <Text style={[styles.name, { color }]}>{name || 'Unassigned'}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    label: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    badge: { fontSize: 12, fontWeight: '700', borderRadius: 6, overflow: 'hidden', paddingHorizontal: 7, paddingVertical: 3 },
    name: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
});
