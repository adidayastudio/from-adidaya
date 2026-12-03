import { PlatformDatePicker } from '@/components/people/member-profile/components/PlatformDatePicker';

export function formatCrewDateInput(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
}

interface CrewWebDateFieldProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    isDark: boolean;
    textColor: string;
}

export function CrewWebDateField({ label, value, onChange, isDark, textColor }: CrewWebDateFieldProps) {
    return (
        <PlatformDatePicker
            pill
            accessibilityLabel={label}
            value={new Date(value ? `${value.slice(0, 10)}T12:00:00` : NaN)}
            onChange={date => onChange(formatCrewDateInput(date))}
            onClear={() => onChange('')}
            isDark={isDark}
            textColor={textColor}
        />
    );
}
