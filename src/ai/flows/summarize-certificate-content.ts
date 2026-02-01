'use server';

/**
 * @fileOverview Certificate processing AI flow.
 *
 * - processCertificateImage - A function that extracts text from an image and summarizes its content.
 * - ProcessCertificateImageInput - The input type for the processCertificateImage function.
 * - ProcessCertificateImageOutput - The return type for the processCertificateImage function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ProcessCertificateImageInputSchema = z.object({
  imageDataUri: z.string().describe("A photo of a certificate, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."),
});
export type ProcessCertificateImageInput = z.infer<typeof ProcessCertificateImageInputSchema>;

const ProcessCertificateImageOutputSchema = z.object({
  name: z.string().describe('The name of the certificate.').optional(),
  expiry: z.string().optional().nullable().describe("The expiration date of the certificate in YYYY-MM-DD format. If no date is found, this field should be null."),
  extractedText: z.string().describe('The full text extracted from the certificate document.').optional(),
  type: z.enum(['Orientation', 'Certification']).describe('The type of the certificate.').optional(),
  notes: z.string().describe('Any extra relevant information found on the certificate, like a company name, phone number, or URL.').optional(),
  error: z.string().optional(),
});
export type ProcessCertificateImageOutput = z.infer<typeof ProcessCertificateImageOutputSchema>;

export async function processCertificateImage(input: ProcessCertificateImageInput): Promise<ProcessCertificateImageOutput> {
  return processCertificateImageFlow(input);
}

const processImagePrompt = ai.definePrompt({
  name: 'processCertificateImagePrompt',
  input: {schema: ProcessCertificateImageInputSchema},
  output: {schema: z.object({
    name: z.string().describe('The name of the certificate.'),
    expiry: z.string().optional().nullable().describe("The expiration date of the certificate in YYYY-MM-DD format. If no date is found, this field should be null."),
    extractedText: z.string().describe('The full text extracted from the certificate document.'),
    type: z.enum(['Orientation', 'Certification']).describe('The type of the certificate.'),
    notes: z.string().describe('Any extra relevant information found on the certificate, like a company name, phone number, or URL.').optional(),
  })},
  prompt: `You are an expert at processing documents. First, perform OCR on the following document to extract all text.
Then, from the extracted text, find the Certificate Name, the Expiry Date, and any other relevant information like company names, phone numbers, or URLs.
Also, categorize the document as either 'Orientation' or 'Certification'.
- Use 'Orientation' if the text contains keywords like 'Site Access', 'Induction', 'Orientation', 'Safety Awareness', or 'Visitor'.
- Use 'Certification' if the text contains keywords like 'Ticket', 'License', 'Journeyman', 'Trade', 'Competency', or 'Expiry'.
- If the type is unclear, default to 'Certification'.

Return ONLY a JSON object with the structure:
{
  "name": "string",
  "expiry": "string | null",
  "extractedText": "string",
  "type": "'Certification' | 'Orientation'",
  "notes": "string | undefined"
}

The date should be in YYYY-MM-DD format. If no date is found, the expiry field should be null.
The extractedText field should contain all the text you found in the document.
The notes field should contain any extra useful information like a URL, phone number, or company name.

Document: {{media url=imageDataUri}}`,
});

const processCertificateImageFlow = ai.defineFlow(
  {
    name: 'processCertificateImageFlow',
    inputSchema: ProcessCertificateImageInputSchema,
    outputSchema: ProcessCertificateImageOutputSchema,
  },
  async (input): Promise<ProcessCertificateImageOutput> => {
    try {
      const {output} = await processImagePrompt(input);
      if (!output) {
        return { error: "AI processing failed to produce an output." };
      }
      return output;
    } catch (e: any) {
      // The Genkit/Google AI API error contains useful info in the message.
      return { error: e.message || "An unknown AI error occurred." };
    }
  }
);
