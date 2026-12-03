import { useEffect, useState } from 'react';

export default function useDebounce(value: string | null, delay: number): string {
    const normalizedValue = value ?? "";
    const [debouncedValue, setDebouncedValue] = useState(normalizedValue);

    useEffect(() => {
        const handler = setTimeout(() => setDebouncedValue(normalizedValue), delay);
        return () => clearTimeout(handler);
    }, [normalizedValue, delay]);

    return debouncedValue;
}
