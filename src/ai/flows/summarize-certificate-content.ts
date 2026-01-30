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
  extractedText: z.string().describe('The full text extracted from the certificate image.').optional(),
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
    extractedText: z.string().describe('The full text extracted from the certificate image.'),
  })},
  prompt: `You are an expert at processing documents. First, perform OCR on the following image to extract all text.
Then, from the extracted text, find the Certificate Name and the Expiry Date.

Return ONLY a JSON object with the structure:
{
  "name": "string",
  "expiry": "string | null",
  "extractedText": "string"
}

The date should be in YYYY-MM-DD format. If no date is found, the expiry field should be null.
The extractedText field should contain all the text you found in the image.

Image: {{media url=imageDataUri}}`,
});

const processCertificateImageFlow = ai.defineFlow(
  {
    name: 'processCertificateImageFlow',
    inputSchema: ProcessCertificateImageInputSchema,
    outputSchema: ProcessCertificateImageOutputSchema,
  },
  async input => {
    try {
        const {output} = await processImagePrompt(input);
        return output!;
    } catch (e) {
        return { error: (e as Error).message };
    }
  }
);
