'use server';

/**
 * @fileOverview Certificate processing AI flows.
 *
 * - summarizeCertificateContent - A function that summarizes the certificate content.
 * - SummarizeCertificateContentInput - The input type for the summarizeCertificateContent function.
 * - SummarizeCertificateContentOutput - The return type for the summarizeCertificateContent function.
 * - extractTextFromImage - A function that extracts text from an image of a certificate.
 * - ExtractTextFromImageInput - The input type for the extractTextFromImage function.
 * - ExtractTextFromImageOutput - The return type for the extractTextFromImage function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

// Summarization Flow
const SummarizeCertificateContentInputSchema = z.object({
  text: z
    .string()
    .describe('The extracted text content from the certificate.'),
});
export type SummarizeCertificateContentInput = z.infer<
  typeof SummarizeCertificateContentInputSchema
>;

const SummarizeCertificateContentOutputSchema = z.object({
  summary: z.string().describe('A concise summary of the certificate content.'),
  organizationName: z.string().describe('The name of the organization that issued the certificate. If not present, use the certificate title.'),
  expiryDate: z.string().optional().nullable().describe("The expiration date of the certificate in YYYY-MM-DD format. If no date is found, this field should be null."),
});
export type SummarizeCertificateContentOutput = z.infer<
  typeof SummarizeCertificateContentOutputSchema
>;

export async function summarizeCertificateContent(
  input: SummarizeCertificateContentInput
): Promise<SummarizeCertificateContentOutput> {
  return summarizeCertificateContentFlow(input);
}

const summarizePrompt = ai.definePrompt({
  name: 'summarizeCertificateContentPrompt',
  input: {schema: SummarizeCertificateContentInputSchema},
  output: {schema: SummarizeCertificateContentOutputSchema},
  prompt: `You are an AI expert in understanding documents and certificates.

  Summarize the following text from the certificate in a concise manner.
  From the text, also identify the name of the organization that issued the certificate. If no organization name is found, use the title of the certificate.
  Also extract the expiration date of the certificate. If an expiration date is found, format it strictly as YYYY-MM-DD. If no expiration date is mentioned, return null for the expiryDate field.

  {{{text}}}`,
});

const summarizeCertificateContentFlow = ai.defineFlow(
  {
    name: 'summarizeCertificateContentFlow',
    inputSchema: SummarizeCertificateContentInputSchema,
    outputSchema: SummarizeCertificateContentOutputSchema,
  },
  async input => {
    const {output} = await summarizePrompt(input);
    return output!;
  }
);


// Text Extraction from Image Flow
const ExtractTextFromImageInputSchema = z.object({
  imageDataUri: z.string().describe("A photo of a certificate, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."),
});
export type ExtractTextFromImageInput = z.infer<typeof ExtractTextFromImageInputSchema>;

const ExtractTextFromImageOutputSchema = z.object({
  text: z.string().describe('The text extracted from the certificate image.'),
});
export type ExtractTextFromImageOutput = z.infer<typeof ExtractTextFromImageOutputSchema>;

export async function extractTextFromImage(input: ExtractTextFromImageInput): Promise<ExtractTextFromImageOutput> {
  return extractTextFromImageFlow(input);
}

const extractTextPrompt = ai.definePrompt({
  name: 'extractTextFromImagePrompt',
  input: {schema: ExtractTextFromImageInputSchema},
  output: {schema: ExtractTextFromImageOutputSchema},
  prompt: `You are an OCR (Optical Character Recognition) expert. Extract all text from the following image of a document.

  Image: {{media url=imageDataUri}}`
});

const extractTextFromImageFlow = ai.defineFlow({
    name: 'extractTextFromImageFlow',
    inputSchema: ExtractTextFromImageInputSchema,
    outputSchema: ExtractTextFromImageOutputSchema,
  },
  async (input) => {
    const {output} = await extractTextPrompt(input);
    return output!;
  }
);
