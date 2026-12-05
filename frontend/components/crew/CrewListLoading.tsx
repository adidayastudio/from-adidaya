import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/context/ThemeContext';

export function CrewListLoading() {
    const { resolvedTheme } = useTheme();

    return (
        <View accessibilityRole="progressbar" accessibilityLabel="Loading crew data" style={styles.container}>
            <ActivityIndicator color="#8B5CF6" />
            <Text style={{ color: resolvedTheme === 'dark' ? '#A1A1A6' : '#6E6E73' }}>
                Loading crew data…
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: 10 },
});
