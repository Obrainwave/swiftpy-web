import React, { ReactNode } from 'react';

export function formatBoldText(text: string): ReactNode[] {
    // Split the string by **...**, keeping the delimiters in the resulting array
    const parts = text.split(/(\*\*.*?\*\*)/g);

    return parts.map((part, index) => {
        // Check if the segment starts and ends with ** and has content inside
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            const content = part.slice(2, -2);
            return <b key={index}>{content}</b>;
        }
        return part;
    });
}
