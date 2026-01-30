'use client';

export interface ParsedCertificateData {
    title: string;
    expiryDate: string | null; // YYYY-MM-DD
    type: 'Orientation' | 'Certification';
}

function findTitle(text: string): string {
    const lines = text.split('\n').filter(line => line.trim().length > 0);
    const keywordRegex = /(First Aid|H2S|Fall Protection|Confined Space|Trade Ticket|Journeyman)/i;
    
    for (const line of lines) {
        if (keywordRegex.test(line)) {
            return line.trim().replace(/\s+/g, ' ');
        }
    }
    
    return lines.find(line => line.trim().length > 5) || 'New Certificate';
}

function findExpiryDate(text: string): string | null {
    const dateRegex1 = /\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}/g;
    const dateRegex2 = /(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}/gi;

    const allMatches = [...(text.match(dateRegex1) || []), ...(text.match(dateRegex2) || [])];
    if (allMatches.length === 0) return null;

    const expiryKeywords = ['expiry', 'exp', 'valid until', 'expires'];
    
    let candidates: { date: Date; distance: number }[] = [];

    for (let match of allMatches) {
        try {
            let processedMatch = match;
            const parts = match.split(/[\/\-\.]/);
            if (parts.length === 3 && parts[2].length === 2) {
                parts[2] = '20' + parts[2];
                processedMatch = parts.join('/');
            }
            
            const date = new Date(processedMatch);
            if (isNaN(date.getTime())) continue;

            const matchIndex = text.indexOf(match);
            let minDistance = Infinity;
            
            for (const keyword of expiryKeywords) {
                let searchIndex = -1;
                while ((searchIndex = text.toLowerCase().indexOf(keyword, searchIndex + 1)) !== -1) {
                    const distance = Math.abs(matchIndex - searchIndex);
                    if (distance < minDistance) {
                        minDistance = distance;
                    }
                }
            }
            candidates.push({ date, distance: minDistance });
        } catch (e) { /* ignore invalid dates */ }
    }

    if (candidates.length === 0) return null;

    candidates.sort((a, b) => {
        if (a.distance !== b.distance) return a.distance - b.distance;
        return b.date.getTime() - a.date.getTime();
    });

    const bestCandidate = candidates[0];

    if (bestCandidate) {
        const d = bestCandidate.date;
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    return null;
}

function findCertificateType(text: string): 'Orientation' | 'Certification' {
    const lowerText = text.toLowerCase();
    const orientationKeywords = ['site access', 'induction', 'orientation', 'safety awareness', 'visitor'];
    
    if (orientationKeywords.some(kw => lowerText.includes(kw))) {
        return 'Orientation';
    }

    return 'Certification';
}

export function parseCertificateText(text: string): ParsedCertificateData {
    if (!text) {
        return {
            title: 'New Certificate',
            expiryDate: null,
            type: 'Certification',
        };
    }
    const title = findTitle(text);
    const expiryDate = findExpiryDate(text);
    const type = findCertificateType(text);

    return { title, expiryDate, type };
}
